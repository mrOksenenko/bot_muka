// Работа с таймером в базе — общая для мини-приложения и команд в чате.

// Цвета и значки задач — в public/app/index.html.
export const TASKS = {
  study: "Учёба",
  work: "Работа",
  stretch: "Растяжка",
  sport: "Спорт",
  reading: "Чтение",
  writing: "Письмо",
} as const;

export type TaskId = keyof typeof TASKS;

export const isTaskId = (value: unknown): value is TaskId =>
  typeof value === "string" && Object.hasOwn(TASKS, value);

export interface Session {
  task: TaskId;
  startedAt: number;
  endedAt: number | null;
}

type Running = Pick<Session, "task" | "startedAt">;

export function getRunning(db: D1Database, userId: number): Promise<Running | null> {
  return db
    .prepare("SELECT task, started_at AS startedAt FROM sessions WHERE user_id = ? AND ended_at IS NULL")
    .bind(userId)
    .first<Running>();
}

/** Запускает задачу. Другая идущая задача при этом останавливается. */
export async function startTask(db: D1Database, userId: number, task: TaskId) {
  const now = Date.now();
  const [stopped, inserted] = await db.batch<Running>([
    db.prepare(
      `UPDATE sessions SET ended_at = ?1 WHERE user_id = ?2 AND ended_at IS NULL AND task != ?3
       RETURNING task, started_at AS startedAt`,
    ).bind(now, userId, task),
    // Если эта задача уже идёт, уникальный индекс не даст создать дубль.
    db.prepare("INSERT OR IGNORE INTO sessions (user_id, task, started_at) VALUES (?1, ?2, ?3)")
      .bind(userId, task, now),
  ]);
  return {
    previous: stopped.results[0] ?? null,
    alreadyRunning: inserted.meta.changes === 0,
    now,
  };
}

/** Останавливает указанную задачу, а без неё — любую идущую. Возвращает остановленный отрезок. */
export async function stopTask(db: D1Database, userId: number, task: TaskId | null) {
  const now = Date.now();
  const stopped = await db
    .prepare(
      `UPDATE sessions SET ended_at = ?1 WHERE user_id = ?2 AND ended_at IS NULL AND (?3 IS NULL OR task = ?3)
       RETURNING task, started_at AS startedAt`,
    )
    .bind(now, userId, task)
    .first<Running>();
  return stopped ? { ...stopped, endedAt: now } : null;
}

/** Отрезки, которые хотя бы частично попадают в период, от новых к старым. */
export async function listSessions(db: D1Database, userId: number, from: number, to: number) {
  const { results } = await db
    .prepare(
      `SELECT task, started_at AS startedAt, ended_at AS endedAt FROM sessions
       WHERE user_id = ?1 AND started_at < ?3 AND (ended_at IS NULL OR ended_at > ?2)
       ORDER BY started_at DESC`,
    )
    .bind(userId, from, to)
    .all<Session>();
  return results;
}

export function durationText(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds} с`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} мин`;
  return `${Math.floor(minutes / 60)} ч ${String(minutes % 60).padStart(2, "0")} мин`;
}
