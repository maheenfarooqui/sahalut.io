import { env } from "../../config/env.js";
import { runClaude, claudeReady } from "./claude.js";
import { runGemini, geminiReady } from "./gemini.js";

// Konsa provider use ho raha hai, aur key set hai ya nahi
export function getProvider() {
  const name = env.ai.provider;
  if (name === "claude" && claudeReady()) return { name, run: runClaude };
  if (name === "gemini" && geminiReady()) return { name, run: runGemini };
  return null;
}
