# Compaction Elite 🗜️ — The Summarization Engine for AI Agents

**Without it, your agent’s summary deletes the decisions that matter.** The built-in OpenClaw summarizer is context-blind: a generic prompt, zero knowledge of your agent, compressing by deletion. It does not know which decision was load-bearing, which evidence you cited, or which parked item is still open — so it drops them. The summary is the only memory the next turn has, which means garbage in, amnesia out. Compaction Elite replaces that provider with one built for resumption: a single continuous narrative, a think-first pass, and a hard rule that no load-bearing fact gets cut to hit a character count. If you run agents longer than a single chat, this is the plugin that keeps them from forgetting why they started.

**Part of the Zoidberg OpenClaw plugin suite:** `master_prompt` + `sergeant` + `smartass` + `compaction_elite` + `tool_call_prompt`.

---

## What OpenClaw does before — and why that is expensive

OpenClaw runs compaction when a conversation outgrows its context budget. It calls `compactEmbeddedAgentSession`, which runs a summarization model call using a fixed system prompt of roughly 500 bytes:

> "You are a context summarization assistant…"

That prompt is ~500 bytes of context-blind generality. Critically, `before_prompt_build` — where MasterPrompt injects your rules — **never fires** during compaction. The summarizer does not know your agent’s operating system, your user’s standing priorities, or what you declared load-bearing in the last turn. It compresses by deletion:

- decisions evaporate,
- evidence dies,
- parked items vanish,
- goal anchors drift.

The summary is the only memory the next turn has. If it drops a decision, the next turn does not just lose detail — it loses the reason the work mattered. You pay twice: once for the original work, once to re-explain it to an amnesiac agent.

## What Zoidberg does after — a summary that keeps what matters

`compaction_elite` registers as the compaction provider under `agents.defaults.compaction.provider`. Instead of the built-in request, it calls `api.runtime.subagent.complete()` with `CompactionPrompt.md` (~5.5 KB) as the system prompt. The provider serializes every message (no content truncation by default), wraps it with the previous summary in `<previous-summary>` tags, and returns one continuous resumption-ready narrative.

The load-bearing set always survives:

- goal anchor + done condition,
- decisions with rationale and verdicts,
- evidence lines (command, key output, verdict),
- state + next step,
- parked items, named one line each,
- corrections-as-rules,
- standing instructions with attribution,
- verbatim identifiers (paths, versions, ids, byte counts, config keys),
- grades (A–F) + confidence labels.

What dies: filler, verbatim tool output, repeated sentences, speculation that never became a decision, effort narration.

| | Before | After |
|---|--------|-------|
| **Summary author** | Generic 500-byte prompt | `CompactionPrompt.md`, MasterPrompt-grade |
| **Rules injected?** | No — `before_prompt_build` never fires | No separate rules needed; the prompt itself is the spec |
| **Decisions survive?** | No — deleted for brevity | Yes — rationale and verdict preserved |
| **Evidence survives?** | No | Yes — command + key output + verdict |
| **Next turn resumes?** | Starts over | Picks up where it left off |

---

## Why everyone needs it — not just power users

Any real agent run is longer than one chat. You are going to hit the context window, and when you do, compaction is the moment your agent either remembers its mission or loses it. Without Compaction Elite, every long session is a sequence of resets: you spend tokens re-deriving what was already settled. With it, the next turn resumes from evidence, not from memory. Anyone who has ever said “wait, what were we doing?” to an agent has already needed this plugin. It turns compaction from a memory hole into a handoff.

---

## Files

| File | Role |
|------|------|
| `index.ts` | Plugin entry. Registers the provider; serializes messages; calls the subagent. |
| `CompactionPrompt.md` | The compaction prompt. **Edit this to change summary style.** |
| `openclaw.plugin.json` | Plugin manifest. |
| `package.json` | Package metadata. |

---

## Configuration

| Key | Type | Default | Meaning |
|-----|------|---------|---------|
| `agentId` | string | first configured agent, else `quant` | Agent whose model policy the background summarization call uses. |

Config lives in `openclaw.json` under `plugins.entries.compaction_elite.config`.

### Environment variables

| Variable | Default | Meaning |
|----------|---------|---------|
| `COMPACTION_ELITE_VERBOSE` | `1` | Per-run log lines to stderr; set `0` to silence. |
| `COMPACTION_ELITE_MAX_BLOCK_CHARS` | `2000000` | Max characters per content block before truncation. |

---

## Installation

```bash
openclaw plugins install --link ~/.openclaw/plugins/compaction_elite --force
openclaw plugins enable compaction_elite
```

Then set the provider in `openclaw.json`:

```json
{
  "agents": { "defaults": { "compaction": { "provider": "compaction_elite" } } },
  "plugins": { "entries": { "compaction_elite": { "enabled": true } } }
}
```

Reload:

```bash
openclaw plugins reload compaction_elite --wait
```

or restart the Gateway.

---

## Where it lives

- **Canonical source:** `~/Code/openclaw_plugins/compaction_elite/`
- **Deployed copy:** `~/.openclaw/plugins/compaction_elite/`
- **Rule:** every edit to canonical gets copied to deployed immediately; `~/.openclaw` copies are disposable.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Built-in still summarizing | `compaction.provider` not set | Add the `agents.defaults.compaction.provider` entry |
| Provider not used | Registration failed | `openclaw plugins enable compaction_elite`; reload gateway |
| Empty summary | Subagent call returned blank | Check logs for `WARN empty summary returned`; verify model availability |
| Too long / too short | Prompt restrictiveness | Adjust `CompactionPrompt.md` load-bearing categories |

---

## Sibling plugins

- `master_prompt` — injects MasterPrompt into every agent prompt (not compaction, which is why this plugin exists).
- `sergeant` — mid-run supervisor with four verdict tiers.
- `smartass` — background cleanup crew. Memory hygiene before compaction can delete it.
- `tool_call_prompt` — tool-call output format for uncensored models.

Compaction Elite is what makes the summary trustworthy enough to be the only memory the next turn has.

---

## Keywords

Compaction Elite, OpenClaw plugin, AI agents, LLM agents, LLM, AI, agent memory, context management, context window, summarization, summarization pipeline, compaction, compaction provider, long context, autonomous agents, agent orchestration, prompt engineering, prompt, LLM workflow, workflow automation, automation, agent toolkit, AI tools, developer tools, TypeScript, Node.js, open source, self-hosted, resumption, amnesia, memory preservation, natural language processing, NLP, documentation, knowledge base, chat history, conversation summarization, tool calls, OpenClaw, plugins, Zoidberg
EOF
git add -A && git -c user.name="Blue_J" -c user.email="noreply@openclaw.dev" commit -q -m "readme: why compaction matters and what openclaw loses without it" && git push origin main 2>&1 | tail -1 && echo "--- compaction_elite updated ---"