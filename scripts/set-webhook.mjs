// Сообщает Telegram, на какой адрес присылать обновления,
// и настраивает меню бота: команды и кнопку мини-приложения.
// Запуск: npm run set-webhook -- https://bot-muka.<поддомен>.workers.dev
const { BOT_TOKEN, WEBHOOK_SECRET } = process.env;
const url = process.argv[2];

if (!BOT_TOKEN || !WEBHOOK_SECRET || !url) {
  console.error("Нужны BOT_TOKEN и WEBHOOK_SECRET в .dev.vars и адрес воркера аргументом.");
  process.exit(1);
}

async function call(method, body) {
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  console.log(method, result);
  if (!result.ok) process.exit(1);
}

await call("setWebhook", { url, secret_token: WEBHOOK_SECRET });
await call("setMyCommands", {
  commands: [
    { command: "start", description: "Что умеет бот" },
    { command: "time", description: "Учёт времени" },
    { command: "review", description: "Разбор недели" },
  ],
});
await call("setChatMenuButton", {
  menu_button: { type: "web_app", text: "Время", web_app: { url: new URL("/app/", url).href } },
});
