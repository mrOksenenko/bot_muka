import { webhookCallback } from "grammy";
import type { BotFullInfo } from "grammy/types";
import { handleApi } from "./api";
import { createBot } from "./bot";

interface Env {
  BOT_TOKEN: string;
  WEBHOOK_SECRET: string;
  AI: Ai;
  DB: D1Database;
}

// Кэш данных о боте, чтобы не вызывать getMe на каждое обновление.
let botInfo: BotFullInfo | undefined;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Страницу мини-приложения (/app/) Cloudflare отдаёт сам из папки public.
    if (url.pathname.startsWith("/api/")) {
      if (!env.BOT_TOKEN) return new Response("Bot is not configured", { status: 500 });
      return handleApi(request, env);
    }

    if (request.method !== "POST") {
      return new Response("OK");
    }

    if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) {
      return new Response("Bot is not configured", { status: 500 });
    }

    // Проверяем секрет до создания бота: grammY сначала вызывает getMe,
    // а уже потом проверяет секрет.
    if (request.headers.get("x-telegram-bot-api-secret-token") !== env.WEBHOOK_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    const bot = createBot(env, `${url.origin}/app/`, botInfo);
    // Ответ нейросети может занять дольше 10 секунд, отведённых по умолчанию.
    const handle = webhookCallback(bot, "cloudflare-mod", { timeoutMilliseconds: 55_000 });
    const response = await handle(request);
    if (bot.isInited()) botInfo = bot.botInfo;

    return response;
  },
} satisfies ExportedHandler<Env>;
