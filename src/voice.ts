// Распознавание голосовых сообщений.
const SPEECH_MODEL = "@cf/openai/whisper-large-v3-turbo";

export async function transcribe(ai: Ai, audio: ArrayBuffer): Promise<string> {
  let binary = "";
  for (const byte of new Uint8Array(audio)) binary += String.fromCharCode(byte);
  const { text } = await ai.run(SPEECH_MODEL, { audio: btoa(binary), language: "ru" });
  return text.trim();
}
