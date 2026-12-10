// Языковая модель Workers AI для коротких заданий.
const TEXT_MODEL = "@cf/google/gemma-4-26b-a4b-it";

export async function ask(ai: Ai, instruction: string, message: string, maxTokens = 300): Promise<string> {
  const result = await ai.run(TEXT_MODEL, {
    messages: [
      { role: "system", content: instruction },
      { role: "user", content: message },
    ],
    max_tokens: maxTokens,
    temperature: 0.2,
    chat_template_kwargs: { enable_thinking: false },
  });
  return result.choices[0]?.message.content?.trim() ?? "";
}
