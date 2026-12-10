# bot_muka

Телеграм-бот на Cloudflare Workers (TypeScript, grammY, webhook).

Бот ведёт учёт времени по задачам.

Кнопка «Время» в чате (или команда `/time`) открывает мини-приложение: выбор
задачи, таймер со «Старт» и «Стоп», статистика за день, неделю (Пн–Вс) или
выбранную дату. Записи хранятся в базе Cloudflare D1.

Таймером можно управлять текстом или голосом: «начал учиться», «стоп», «что
сейчас идёт», «разбор недели». Команда `/review` присылает итоги за 7 дней и
советы. Фразы разбирает Workers AI (`gemma-4-26b-a4b-it`), бесплатный лимит —
10 000 нейронов в день.

- Страница приложения — `public/app/index.html` (там же список задач).
- API — `src/api.ts`, проверка пользователя — `src/auth.ts`, работа с базой —
  `src/sessions.ts`. Новую задачу нужно добавить в `TASKS` в `src/sessions.ts`,
  в список на странице приложения и в инструкцию в `src/commands.ts`.
- Команды словами — `src/commands.ts`, распознавание голосовых
  (`whisper-large-v3-turbo`) — `src/voice.ts`, разбор недели — `src/review.ts`.
- Структура базы — `migrations/`. После изменений:
  `npx wrangler d1 migrations apply bot-muka --remote`

Код команд и ответов бота — в `src/bot.ts`.

## Первый запуск

1. Установить зависимости: `npm install`
2. Создать бота у [@BotFather](https://t.me/BotFather) и получить токен.
3. Скопировать `.dev.vars.example` в `.dev.vars` и заполнить оба значения.
4. Войти в Cloudflare: `npx wrangler login`
5. Создать базу (`npx wrangler d1 create bot-muka`, вписать её `database_id` в
   `wrangler.jsonc`), создать таблицы
   (`npx wrangler d1 migrations apply bot-muka --remote`) и опубликовать воркер:
   `npm run deploy`
6. Сохранить секреты в Cloudflare (те же значения, что в `.dev.vars`):
   - `npx wrangler secret put BOT_TOKEN`
   - `npx wrangler secret put WEBHOOK_SECRET`
7. Подключить webhook: `npm run set-webhook -- <адрес воркера из шага 5>`

После этого для обновления бота достаточно `npm run deploy`.
