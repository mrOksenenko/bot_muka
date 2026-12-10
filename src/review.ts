// Разбор недели: цифры считает код, нейросеть только комментирует их.
import { ask } from "./llm";
import { durationText, listSessions, TASKS, type Session, type TaskId } from "./sessions";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const INSTRUCTION = `Ты помощник по учёту времени. Тебе дают, сколько времени человек потратил
на задачи за последние 7 дней и за 7 дней до этого.
Напиши по-русски три коротких наблюдения или совета, каждый с новой строки и с «• » в начале.
Опирайся только на эти цифры и ничего не выдумывай. Если данных мало, не делай далёких выводов.
Обращайся на «вы». Без вступления, заголовков и разметки. Не больше 70 слов.`;

function totals(sessions: Session[], from: number, to: number): Map<TaskId, number> {
  const result = new Map<TaskId, number>();
  for (const s of sessions) {
    // Берём только ту часть отрезка, которая попадает в период.
    const ms = Math.min(s.endedAt ?? to, to) - Math.max(s.startedAt, from);
    if (ms > 0) result.set(s.task, (result.get(s.task) ?? 0) + ms);
  }
  return result;
}

const sum = (map: Map<TaskId, number>) => [...map.values()].reduce((a, b) => a + b, 0);

export async function weekReview(ai: Ai, db: D1Database, userId: number): Promise<string> {
  const now = Date.now();
  const sessions = await listSessions(db, userId, now - 2 * WEEK_MS, now);
  const current = totals(sessions, now - WEEK_MS, now);
  const previous = totals(sessions, now - 2 * WEEK_MS, now - WEEK_MS);

  if (!current.size) {
    return "За последние 7 дней записей нет. Запустите таймер, и мне будет что разобрать.";
  }

  const lines = (Object.keys(TASKS) as TaskId[])
    .filter((id) => current.has(id) || previous.has(id))
    .sort((a, b) => (current.get(b) ?? 0) - (current.get(a) ?? 0))
    .map((id) => {
      const before = previous.size ? ` (неделей раньше: ${durationText(previous.get(id) ?? 0)})` : "";
      return `${TASKS[id]}: ${durationText(current.get(id) ?? 0)}${before}`;
    });
  const summary = `Всего за 7 дней: ${durationText(sum(current))}\n${lines.join("\n")}`;

  const data = previous.size
    ? summary
    : `${summary}\nЗа предыдущую неделю записей нет, сравнивать не с чем.`;
  const advice = await ask(ai, INSTRUCTION, data, 400);

  return `📊 ${summary}${advice ? `\n\n${advice.replaceAll("**", "")}` : ""}`;
}
