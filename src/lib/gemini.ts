import { GoogleGenAI } from "@google/genai";

const FALLBACK_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
];

type GenerateContentParams = Parameters<InstanceType<typeof GoogleGenAI>["models"]["generateContent"]>[0];

export async function generateWithFallback(options: {
  contents: GenerateContentParams["contents"];
  config?: GenerateContentParams["config"];
  preferredModel?: string;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set in environment");

  const ai = new GoogleGenAI({ apiKey });
  const models = options.preferredModel
    ? [options.preferredModel, ...FALLBACK_MODELS.filter((m) => m !== options.preferredModel)]
    : FALLBACK_MODELS;

  // Normalize contents to structured format
  const normalizedContents =
    typeof options.contents === "string"
      ? [{ role: "user", parts: [{ text: options.contents }] }]
      : options.contents;

  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: normalizedContents,
        config: options.config,
      });

      if (response && response.text) {
        return response;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : err;
      console.warn("Model %s failed, trying next fallback model:", model, msg);
      lastError = err;
      continue;
    }
  }

  throw lastError || new Error("All Gemini models failed to respond");
}
