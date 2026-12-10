// API мини-приложения учёта времени.
import { getUserId } from "./auth";
import { getRunning, isTaskId, listSessions, startTask, stopTask } from "./sessions";

const MAX_RANGE_MS = 32 * 24 * 60 * 60 * 1000;

interface ApiEnv {
  BOT_TOKEN: string;
  DB: D1Database;
}

const error = (message: string, status: number) => Response.json({ error: message }, { status });

async function currentState(db: D1Database, userId: number): Promise<Response> {
  const running = await getRunning(db, userId);
  return Response.json({ now: Date.now(), running });
}

export async function handleApi(request: Request, env: ApiEnv): Promise<Response> {
  const initData = request.headers.get("authorization")?.replace(/^tma /, "") ?? "";
  const userId = await getUserId(initData, env.BOT_TOKEN);
  if (userId === null) return error("Unauthorized", 401);

  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;

  if (route === "GET /api/state") return currentState(env.DB, userId);

  if (route === "POST /api/start" || route === "POST /api/stop") {
    const body = await request.json<{ task?: unknown }>().catch(() => null);
    const task = body?.task;
    if (!isTaskId(task)) return error("Unknown task", 400);

    if (route === "POST /api/start") await startTask(env.DB, userId, task);
    else await stopTask(env.DB, userId, task);

    return currentState(env.DB, userId);
  }

  if (route === "GET /api/stats") {
    // Границы периода считает приложение — в часовом поясе пользователя.
    const from = Number(url.searchParams.get("from"));
    const to = Number(url.searchParams.get("to"));
    if (!(from > 0 && to > from && to - from <= MAX_RANGE_MS)) return error("Bad period", 400);

    const sessions = await listSessions(env.DB, userId, from, to);
    return Response.json({ now: Date.now(), sessions });
  }

  return error("Not found", 404);
}
