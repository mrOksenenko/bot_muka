// Проверка данных, которые Telegram передаёт мини-приложению (initData).
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app

const MAX_AGE_SECONDS = 24 * 60 * 60;
const encoder = new TextEncoder();

function hmacKey(secret: BufferSource, usage: "sign" | "verify") {
  return crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

/** Возвращает id пользователя Telegram или null, если подпись неверна или устарела. */
export async function getUserId(initData: string, botToken: string): Promise<number | null> {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  params.delete("hash");

  const checkString = [...params].map(([key, value]) => `${key}=${value}`).sort().join("\n");
  const secret = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(encoder.encode("WebAppData"), "sign"),
    encoder.encode(botToken),
  );
  const signature = Uint8Array.from(hash.match(/../g)!, (byte) => parseInt(byte, 16));
  const valid = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret, "verify"),
    signature,
    encoder.encode(checkString),
  );
  if (!valid) return null;

  const age = Date.now() / 1000 - Number(params.get("auth_date"));
  if (!(age < MAX_AGE_SECONDS)) return null;

  try {
    const id = JSON.parse(params.get("user") ?? "").id;
    return Number.isSafeInteger(id) ? id : null;
  } catch {
    return null;
  }
}
