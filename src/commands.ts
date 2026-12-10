// Команды таймеру обычными словами: фраза → команда → действие.
// Фраза может быть напечатана или распознана из голосового.
import { ask } from "./llm";
import { weekReview } from "./review";
import { durationText, getRunning, isTaskId, startTask, stopTask, TASKS, type TaskId } from "./sessions";

const MAX_LENGTH = 200;

const INSTRUCTION = `You classify a command for a time tracker. The user writes or speaks Russian.
Tasks:
- study: учёба, уроки, курсы, домашка
- work: работа
- stretch: растяжка, йога
- sport: спорт, тренировка, бег, зал
- reading: чтение, книга
- writing: письмо, писать текст или статью
Actions:
- start: the user begins or is about to begin a task ("начал учиться", "пошёл на пробежку"),
  or just names a task ("спорт")
- stop: the user finished or pauses ("закончил читать", "стоп", "всё, хватит")
- status: asks what is running or how long ("что сейчас идёт?")
- review: asks for a summary, analysis or advice about their time ("разбор недели")
- unknown: anything else, or start without one of the tasks above
Reply with ONLY JSON: {"action": "...", "task": "..." or null}`;

export const EXAMPLES = "«начал учиться», «стоп», «что сейчас идёт» или «разбор недели»";

export interface Command {
  action: "start" | "stop" | "status" | "review" | "unknown";
  task: TaskId | null;
}

const UNKNOWN: Command = { action: "unknown", task: null };

export async function parseCommand(ai: Ai, text: string): Promise<Command> {
  // Длинный текст — точно не команда, на него лимит нейросети не тратим.
  if (text.length > MAX_LENGTH) return UNKNOWN;

  const reply = await ask(ai, INSTRUCTION, text, 60);
  try {
    const { action, task } = JSON.parse(reply.match(/\{[\s\S]*\}/)?.[0] ?? "");
    const known = isTaskId(task) ? task : null;
    if (action === "start" && known) return { action, task: known };
    if (action === "stop") return { action, task: known };
    if (action === "status" || action === "review") return { action, task: null };
  } catch {
    // Модель ответила не JSON — считаем команду непонятой.
  }
  return UNKNOWN;
}

/** Выполняет команду и возвращает ответ пользователю. */
export async function runCommand(ai: Ai, db: D1Database, userId: number, { action, task }: Command) {
  if (action === "start" && task) {
    const { previous, alreadyRunning, now } = await startTask(db, userId, task);
    if (alreadyRunning) return `Таймер «${TASKS[task]}» уже идёт.`;
    const stopped = previous
      ? `\n«${TASKS[previous.task]}» остановил: ${durationText(now - previous.startedAt)}.`
      : "";
    return `▶️ Запустил «${TASKS[task]}».${stopped}`;
  }

  if (action === "stop") {
    const stopped = await stopTask(db, userId, task);
    if (stopped) {
      return `⏹ Остановил «${TASKS[stopped.task]}»: ${durationText(stopped.endedAt - stopped.startedAt)}.`;
    }
    const running = await getRunning(db, userId);
    return running
      ? `Таймер «${TASKS[task!]}» не запущен. Сейчас идёт «${TASKS[running.task]}».`
      : "Сейчас ни один таймер не идёт.";
  }

  if (action === "status") {
    const running = await getRunning(db, userId);
    return running
      ? `Идёт «${TASKS[running.task]}»: ${durationText(Date.now() - running.startedAt)}.`
      : "Сейчас ни один таймер не идёт.";
  }

  if (action === "review") return weekReview(ai, db, userId);

  return `Не понял команду. Напишите или скажите, например: ${EXAMPLES}.`;
}
