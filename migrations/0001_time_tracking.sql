-- Отрезки времени по задачам. Время хранится в миллисекундах (UTC).
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  task TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER -- NULL, пока таймер идёт
);

-- У пользователя может идти только один таймер.
CREATE UNIQUE INDEX sessions_one_running ON sessions (user_id) WHERE ended_at IS NULL;

CREATE INDEX sessions_by_user_time ON sessions (user_id, started_at);
