import { env } from "../../config/env.js";
import { postJson } from "../http.js";

const MAX_ROUNDS = 4; // model kitni baar tools bula sakta hai

export const claudeReady = () => Boolean(env.ai.anthropicKey);

export async function runClaude({ system, messages, tools, runTool }) {
  const convo = messages.map((m) => ({ role: m.role, content: m.content }));
  const toolDefs = tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters || { type: "object", properties: {} },
  }));

  for (let round = 0; round <= MAX_ROUNDS; round++) {
    const data = await postJson(
      "https://api.anthropic.com/v1/messages",
      {
        model: env.ai.claudeModel,
        max_tokens: 600,
        system,
        messages: convo,
        ...(toolDefs.length && { tools: toolDefs }),
      },
      { "x-api-key": env.ai.anthropicKey, "anthropic-version": "2023-06-01" }
    );

    const content = data.content || [];
    const toolUses = content.filter((b) => b.type === "tool_use");

    if (!toolUses.length) {
      return content
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("")
        .trim();
    }

    convo.push({ role: "assistant", content });
    const results = await Promise.all(
      toolUses.map(async (tu) => ({
        type: "tool_result",
        tool_use_id: tu.id,
        content: JSON.stringify(await runTool(tu.name, tu.input || {})),
      }))
    );
    convo.push({ role: "user", content: results });
  }

  return "";
}
