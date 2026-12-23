import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";

// Self-contained: CompactionPrompt.md lives next to this plugin, so the
// directory can be copied anywhere (e.g. ~/Code/openclaw_plugins/) and still work.
const dir = path.dirname(fileURLToPath(import.meta.url));
const PROMPT_PATH = path.join(dir, "CompactionPrompt.md");

// Generous bound: local models + a 48k-token system prompt need room.
const SUMMARIZE_TIMEOUT_MS = 900_000;

// Live logging: every compaction run writes one line to stderr (goes to the
// agent log) with timings, input sizes, and the actual truncation applied.
// Set COMPACTION_ELITE_VERBOSE=0 to silence.
const VERBOSE =
  process.env.COMPACTION_ELITE_VERBOSE !== "0" &&
  process.env.COMPACTION_ELITE_VERBOSE !== "false";

function log(...parts: unknown[]) {
  if (!VERBOSE) return;
  const line = `[compaction_elite] ${new Date().toISOString()} ${parts.map(String).join(" ")}`;
  process.stderr.write(line + "\n");
}

// Full serialization: no content truncation. Every message, every tool
// call, every tool result passes through in full.
const MAX_CHARS_PER_BLOCK = Number(process.env.COMPACTION_ELITE_MAX_BLOCK_CHARS ?? 2000000);

function blockText(block: unknown): string {
  if (typeof block === "string") return block;
  if (!block || typeof block !== "object") return "";
  const b = block as Record<string, unknown>;
  if (typeof b.text === "string" && b.text.trim()) return b.text;
  const type = String(b.type ?? "");
  if (type.includes("tool")) {
    const name = String(b.name ?? b.toolName ?? "?");
    let out = `[tool:${name}]`;
    const args = b.arguments ?? b.input ?? b.args;
    if (args != null) {
      const s = typeof args === "string" ? args : JSON.stringify(args);
      out += ` args=${s.length > MAX_CHARS_PER_BLOCK ? `${s.slice(0, MAX_CHARS_PER_BLOCK)}...[args truncated, original ${s.length} chars]` : s}`;
    }
    return out;
  }
  if (type.includes("result")) {
    const inner = b.content ?? b.output ?? b.result;
    if (inner != null) {
      const s =
        typeof inner === "string"
          ? inner
          : Array.isArray(inner)
            ? contentText(inner)
            : JSON.stringify(inner);
      return `[result] ${s.length > MAX_CHARS_PER_BLOCK ? `${s.slice(0, MAX_CHARS_PER_BLOCK)}...[result truncated, original ${s.length} chars]` : s}`;
    }
  }
  return "";
}

function contentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map(blockText).filter(Boolean).join("\n");
  if (content && typeof content === "object") {
    const b = content as Record<string, unknown>;
    if (typeof b.text === "string") return b.text;
  }
  return "";
}

function serializeMessages(messages: unknown[]): string {
  const lines: string[] = [];
  for (const m of messages) {
    if (!m || typeof m !== "object") continue;
    const msg = m as Record<string, unknown>;
    const role = String(msg.role ?? "message");
    const text = contentText(msg.content).trim();
    if (text) lines.push(`${role}: ${text}`);
  }
  return lines.join("\n\n");
}

export default definePluginEntry({
  id: "compaction_elite",
  name: "Compaction Elite",
  description:
    "Elite compaction provider: replaces the built-in summarizer with one flowing, complete summary (think-first, resumption-ready narrative).",
  register(api: any) {
    const prompt = fs.readFileSync(PROMPT_PATH, "utf8").trim();

    // agentId for the background inference call: plugin config override,
    // else the first configured agent, else "quant" (Keith's default agent).
    const configured =
      typeof api.pluginConfig?.agentId === "string" ? api.pluginConfig.agentId : undefined;
    const listAgent = Array.isArray(api.config?.agents?.list)
      ? api.config.agents.list.find((a: any) => typeof a?.id === "string")?.id
      : undefined;
    const agentId = configured ?? listAgent ?? "quant";

    api.registerCompactionProvider({
      id: "compaction_elite",
      label: "Compaction Elite",
      summarize: async (params: any) => {
        const t0 = Date.now();
        const messages = params.messages ?? [];
        const conversation = serializeMessages(messages);
        const prev = typeof params.previousSummary === "string" ? params.previousSummary : "";
        const parts: string[] = [];
        if (prev) parts.push(`<previous-summary>\n${prev}\n</previous-summary>`);
        parts.push(`<conversation>\n${conversation}\n</conversation>`);
        if (typeof params.customInstructions === "string" && params.customInstructions.trim()) {
          parts.push(params.customInstructions.trim());
        }
        const userContent = parts.join("\n\n");
        log(`START msgs=${messages.length} chars_msgs=${conversation.length} prev=${prev.length} total=${userContent.length} agentId=${agentId}`);

        const result = await api.runtime.subagent.complete({
          agentId,
          message: userContent,
          extraSystemPrompt: prompt,
          signal: params.signal,
          timeoutMs: SUMMARIZE_TIMEOUT_MS,
        });
        const out = result?.text ?? "";
        log(`DONE ms=${Date.now() - t0}ms out=${out.length} chars`);
        if (!out.trim()) log("WARN empty summary returned");
        return out;
      },
    });
  },
});
