import { Bot, InlineKeyboard } from "grammy";
import type { BotFullInfo } from "grammy/types";
import { EXAMPLES, parseCommand, runCommand } from "./commands";
import { weekReview } from "./review";
import { transcribe } from "./voice";

interface BotEnv {
  BOT_TOKEN: string;
  AI: Ai;
  DB: D1Database;
}

const MAX_VOICE_SECONDS = 30;

export function createBot(env: BotEnv, appUrl: string, botInfo?: BotFullInfo): Bot {
  const bot = new Bot(env.BOT_TOKEN, { botInfo });
  const timeButton = new InlineKeyboard().webApp("⏱ Учёт времени", appUrl);
  // Кнопки мини-приложений Telegram разрешает только в личных чатах.
  const options = (chatType: string) =>
    chatType === "private" ? { reply_markup: timeButton } : {};

  bot.command(["start", "help"], (ctx) =>
    ctx.reply(
      "Привет! Я считаю, сколько времени вы тратите на задачи.\n\n" +
        "• кнопка ниже или /time — таймер и статистика\n" +
        `• напишите или скажите голосом: ${EXAMPLES}\n` +
        "• /review — разбор недели",
      options(ctx.chat.type),
    ),
  );

  bot.command("time", (ctx) =>
    ctx.reply(
      ctx.chat.type === "private"
        ? "Выберите задачу и запустите таймер."
        : "Учёт времени открывается в личном чате с ботом.",
      options(ctx.chat.type),
    ),
  );

  // Личная статистика и управление таймером — только в личном чате.
  const personal = bot.chatType("private");

  // Ошибки обрабатываем внутри: иначе Telegram будет слать то же сообщение
  // повторно, и каждая попытка тратит дневной лимит.
  personal.command("review", async (ctx) => {
    try {
      await ctx.replyWithChatAction("typing");
      await ctx.reply(await weekReview(env.AI, env.DB, ctx.from.id));
    } catch (error) {
      console.error(error);
      await ctx.reply("Не получилось разобрать неделю. Повторите позже.");
    }
  });

  const execute = async (text: string, userId: number) =>
    runCommand(env.AI, env.DB, userId, await parseCommand(env.AI, text));

  personal.on("message:text", async (ctx) => {
    try {
      await ctx.replyWithChatAction("typing");
      await ctx.reply(await execute(ctx.message.text, ctx.from.id));
    } catch (error) {
      console.error(error);
      await ctx.reply("Не получилось выполнить команду. Повторите позже.");
    }
  });

  personal.on("message:voice", async (ctx) => {
    try {
      if (ctx.msg.voice.duration > MAX_VOICE_SECONDS) {
        await ctx.reply(`Для команды хватит пары слов: запишите голосовое до ${MAX_VOICE_SECONDS} секунд.`);
        return;
      }
      await ctx.replyWithChatAction("typing");

      const { file_path } = await ctx.getFile();
      const file = await fetch(`https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file_path}`);
      if (!file.ok) throw new Error(`Не удалось скачать голосовое: ${file.status}`);

      const heard = await transcribe(env.AI, await file.arrayBuffer());
      if (!heard) {
        await ctx.reply("Не расслышал. Запишите ещё раз.");
        return;
      }
      await ctx.reply(`🎙 «${heard}»\n\n${await execute(heard, ctx.from.id)}`);
    } catch (error) {
      console.error(error);
      await ctx.reply("Не получилось обработать голосовое. Повторите позже.");
    }
  });

  personal.on("message", (ctx) => ctx.reply(`Напишите или скажите команду, например: ${EXAMPLES}.`));

  return bot;
}
