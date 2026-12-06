import { tools as allTools, buildSystemPrompt } from "./chat.config.js";
import { getProvider } from "./providers/index.js";

const MAX_MESSAGES = 10;
const MAX_LENGTH = 500;

// Client se aayi messages ko saaf karo: sirf role+content, limit, aur "user" se shuru/khatam
export function sanitizeMessages(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const cleaned = raw
    .slice(-MAX_MESSAGES)
    .map((m) => ({
      role: m?.role === "assistant" ? "assistant" : "user",
      content: String(m?.content ?? "").trim().slice(0, MAX_LENGTH),
    }))
    .filter((m) => m.content);

  while (cleaned.length && cleaned[0].role !== "user") cleaned.shift();

  // Lagataar same role wale messages ko jorh do (AI APIs alternate roles chahti hain)
  const merged = [];
  for (const m of cleaned) {
    const last = merged.at(-1);
    if (last && last.role === m.role) last.content += `\n${m.content}`;
    else merged.push({ ...m });
  }

  return merged.length && merged.at(-1).role === "user" ? merged : null;
}

export const toolsForRole = (role) => allTools.filter((t) => t.access.includes(role));

export async function answer({ messages, user }) {
  const provider = getProvider();
  if (!provider) return { configured: false };

  const role = user?.role || "guest";
  const ctx = { userId: user?.id, role };
  const available = toolsForRole(role);

  // Model ne galat/unauthorised tool maanga to bhi chalega nahi
  const runTool = async (name, args) => {
    const tool = available.find((t) => t.name === name);
    if (!tool) return { error: "This information is not available to this user." };
    try {
      return await tool.handler(args || {}, ctx);
    } catch (err) {
      console.error(`[chat] tool ${name} failed:`, err.message);
      return { error: "Could not load this data right now." };
    }
  };

  const reply = await provider.run({
    system: buildSystemPrompt({ role }),
    messages,
    tools: available,
    runTool,
  });

  return { configured: true, reply };
}
