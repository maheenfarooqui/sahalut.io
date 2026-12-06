import { env } from "../../config/env.js";
import { postJson } from "../http.js";

const MAX_ROUNDS = 4;
const ATTEMPT_TIMEOUT_MS = 12000; // ek model ko itna waqt, phir agla model
// 404 = model ka naam galat/band ho gaya, 429 = quota/busy, 5xx = Google side busy
const RETRYABLE = new Set([404, 429, 500, 502, 503, 504]);

export const geminiReady = () => Boolean(env.ai.geminiKey);

export async function runGemini({ system, messages, tools, runTool }) {
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const declarations = tools.map((t) => {
    const hasProps = t.parameters && Object.keys(t.parameters.properties || {}).length > 0;
    // Gemini khali parameters accept nahi karta, isliye hata do
    return { name: t.name, description: t.description, ...(hasProps && { parameters: t.parameters }) };
  });

  // Pehla model busy (503/429) ya slow (timeout) ho to agla model try karo.
  // Jo model pehle round mein chal gaya, baqi rounds usi se (thought signatures model-specific hain).
  const candidates = [...new Set([env.ai.geminiModel, ...env.ai.geminiFallbackModels])];
  let model = null;

  const call = async () => {
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents,
      ...(declarations.length && { tools: [{ functionDeclarations: declarations }] }),
      generationConfig: { maxOutputTokens: 800, temperature: 0.3 },
    };
    const headers = { "x-goog-api-key": env.ai.geminiKey };
    const urlFor = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

    if (model) return postJson(urlFor(model), body, headers, ATTEMPT_TIMEOUT_MS);

    let lastErr;
    for (const m of candidates) {
      try {
        const data = await postJson(urlFor(m), body, headers, ATTEMPT_TIMEOUT_MS);
        model = m;
        return data;
      } catch (err) {
        lastErr = err;
        if (!RETRYABLE.has(err.status)) throw err;
        console.warn(`[chat] gemini model ${m} failed (${err.status}: ${err.message}), trying next`);
      }
    }
    throw lastErr;
  };

  for (let round = 0; round <= MAX_ROUNDS; round++) {
    const data = await call();

    const parts = data.candidates?.[0]?.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall);

    if (!calls.length) {
      return parts
        .filter((p) => typeof p.text === "string" && !p.thought)
        .map((p) => p.text)
        .join("")
        .trim();
    }

    // Model ka poora jawab (thought signatures samet) wapas bhejna zaroori hai
    contents.push({ role: "model", parts });
    const responses = await Promise.all(
      calls.map(async ({ functionCall: fc }) => ({
        functionResponse: {
          ...(fc.id && { id: fc.id }),
          name: fc.name,
          response: { result: await runTool(fc.name, fc.args || {}) },
        },
      }))
    );
    contents.push({ role: "user", parts: responses });
  }

  return "";
}
