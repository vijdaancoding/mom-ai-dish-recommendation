import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import type { GenerateContentConfig, Part } from "@google/genai";

/**
 * One constant per route so a single call can be moved up a tier without
 * touching the others. Flash-Lite is the right shape for extraction work
 * (parse) and fine for ranking a supplied catalogue (recommend). SURPRISE is
 * the open-ended research call — if its output comes back generic or
 * off-region, this is the line to change.
 */
export const MODEL = {
  parse: "gemini-3.1-flash-lite",
  recommend: "gemini-3.1-flash-lite",
  surprise: "gemini-3.1-flash-lite",
} as const;

let client: GoogleGenAI | null = null;

function ai(): GoogleGenAI {
  if (!client) {
    // Accept either name — AI Studio calls it a Gemini key, the SDK docs call
    // it a Google key, and people copy whichever they saw first.
    const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new Error("Set GEMINI_API_KEY (or GOOGLE_API_KEY) in .env");
    }
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

export { Type, ThinkingLevel };

/**
 * Generate a JSON response against a schema.
 *
 * Gemini returns JSON as text even with responseMimeType set, so parsing can
 * still fail on a truncated or fenced response. We surface that as a clear
 * error rather than letting a JSON.parse throw bubble up unlabelled.
 */
export async function generateJson<T>({
  model,
  system,
  parts,
  schema,
  thinkingLevel,
}: {
  model: string;
  system: string;
  parts: Part[];
  schema: unknown;
  thinkingLevel?: ThinkingLevel;
}): Promise<T> {
  const config: GenerateContentConfig = {
    systemInstruction: system,
    responseMimeType: "application/json",
    responseSchema: schema,
  };
  if (thinkingLevel) config.thinkingConfig = { thinkingLevel };

  const response = await ai().models.generateContent({
    model,
    contents: [{ role: "user", parts }],
    config,
  });

  const text = response.text;
  if (!text) {
    throw new Error(
      `Model returned no text (finishReason: ${
        response.candidates?.[0]?.finishReason ?? "unknown"
      })`,
    );
  }

  try {
    return JSON.parse(stripFence(text)) as T;
  } catch {
    throw new Error(`Model returned unparseable JSON: ${text.slice(0, 400)}`);
  }
}

/**
 * Free-text generation with Google Search grounding. Used only by stage 1 of
 * Surprise Me, where we want the model to reach past its own defaults.
 * Grounding and responseSchema can't be combined, which is exactly why
 * Surprise Me is two calls rather than one.
 */
export async function generateGrounded({
  model,
  system,
  prompt,
}: {
  model: string;
  system: string;
  prompt: string;
}): Promise<{ text: string; grounded: boolean }> {
  try {
    const response = await ai().models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        systemInstruction: system,
        tools: [{ googleSearch: {} }],
      },
    });
    return { text: response.text ?? "", grounded: true };
  } catch (error) {
    // Search grounding has its own quota, separate from and much tighter than
    // ordinary generation — it is the first thing to run out on a free key.
    // Falling back to the model's own knowledge gives a worse-researched but
    // still usable suggestion, which beats failing the whole request.
    if (!isQuotaError(error)) throw error;

    const response = await ai().models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { systemInstruction: system },
    });
    return { text: response.text ?? "", grounded: false };
  }
}

function isQuotaError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : JSON.stringify(error ?? "");
  return /429|RESOURCE_EXHAUSTED|quota/i.test(message);
}

/** Models occasionally wrap JSON in a ```json fence despite the mime type. */
function stripFence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  return trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "")
    .trim();
}
