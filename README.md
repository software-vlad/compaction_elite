# Compaction Elite 🗜️ — The Summarization Engine for AI Agents

**Stop waking up to amnesia.** Compaction Elite replaces OpenClaw's built-in, context-blind summarizer with a MasterPrompt-grade LLM compaction provider that writes one resumption-ready narrative instead of a deletion-based summary. It preserves the goal anchor, decisions with rationale, evidence lines, corrections-as-rules, parked items, standing instructions, verbatim identifiers, and pending asks — so the next turn resumes the work instead of starting over.

Built for AI engineers running long autonomous agent sessions. Built for teams who need LLM context management that behaves like a good notebook, not a shredder. Built for anyone who has asked an agent to continue and received a blank slate with no memory of why the work mattered.

If you work with prompt engineering, agent memory, summarization pipelines, context windows, autonomous LLM workflows, or long-running tool-call traces, this plugin is for you. It is small, self-contained, and reads its prompt fresh every time.

**Part of the Zoidberg OpenClaw plugin suite:** `master_prompt` + `sergeant` + `smartass` + `compaction_elite` + `tool_call_prompt`.

---


## Why this exists

The built-in OpenClaw compaction step is context-blind. Traced end-to-end:

1. Compaction runs `compactEmbeddedAgentSession` → a summarization model call.
2. That call uses a fixed `SUMMARIZATION_SYSTEM_PROMPT` ("You are a context summarization assistant…") — roughly 500 bytes, zero knowledge of the agent's operating system.
3. It goes through `completeSimple` — a raw model call. `before_prompt_build` (where MasterPrompt injects) **never fires**.
4. The `before_compaction` / `after_compaction` hooks are notification-only — they cannot modify the prompt.

So the summarizer compresses by deletion, not by power words: decisions evaporate, evidence dies, parked items vanish, goal anchors drift. The summary is the only memory the next turn has — garbage in, amnesia out.

---

## The fix

`agents.defaults.compaction.provider` names a registered compaction provider plugin. When set, its `summarize()` method is called **instead of** the built-in summary request (falls back to built-in on provider failure).

Compaction Elite registers that provider:

- **`CompactionPrompt.md`** — concise compaction prompt (~5.5 KB). One continuous narrative covering everything: chat and steps, tool calls and key outputs, changes with verbatim identifiers, decisions with rationale, corrections-as-rules, parked items, pending asks, current state. Think-first plan pass, sender provenance, update-vs-fresh incremental rules, anti-amnesia NEVER list, slim power-word vocabulary. Quality is key; no magic tricks.
- **`index.ts`** — registers the provider. `summarize()` serializes the conversation, wraps it with the previous summary + structure instructions, and calls `api.runtime.subagent.complete()` with `extraSystemPrompt = CompactionPrompt.md`. The provider owns the entire generation.

### How `summarize()` works

1. Serialize all messages into a single text block (no content truncation; optional per-block cap).
2. Include `previousSummary` (if any) inside `<previous-summary>` tags.
3. Include the current conversation inside `<conversation>` tags.
4. Include any custom instructions.
5. Send as one user turn with `CompactionPrompt.md` as the extra system prompt.
6. Return the model's output directly as the summary.

The result is a resumption-ready narrative, not a section-by-section template.

---

## The flowing summary approach

The summary is one continuous flow, not rigid sections. Before writing, the model runs a short think-first pass (goal, phases, changes, decisions, tools, corrections, parked/pending, identifiers). Then it writes a resumption-ready narrative: complete sentences where flow helps, fragments where density helps. Headings allowed, never required.

The load-bearing set always survives:

- Goal anchor + done condition
- Decisions with rationale and verdicts
- Evidence lines (command, key output, verdict)
- State + next step
- Parked items, named one line each
- Corrections-as-rules
- Standing instructions with attribution
- Verbatim identifiers (paths, versions, ids, byte counts, config keys)
- Grades (A–F) + confidence (certain/likely/plausible/speculative)

What dies:

- Filler openers and sign-offs
- Verbatim tool output
- Repeated or re-derived sentences
- Speculation that never became a decision
- Effort narration (record outcomes, not labor)

---

## Files

| File | Role |
|------|------|
| `index.ts` | Plugin entry. Registers the provider; serializes messages; calls the subagent. |
| `CompactionPrompt.md` | The compaction prompt. **Edit this to change summary style.** |
| `openclaw.plugin.json` | Plugin manifest. |
| `package.json` | Package metadata. |
| `README.md` | This file. |

---

## Configuration

| Key | Type | Default | Meaning |
|-----|------|---------|---------|
| `agentId` | string | first configured agent, else `quant` | Agent whose model policy the background summarization call uses. |

Config lives in `openclaw.json` under `plugins.entries.compaction_elite.config`.

### Environment variables

| Variable | Default | Meaning |
|----------|---------|---------|
| `COMPACTION_ELITE_VERBOSE` | `1` (verbose) | Set to `0` or `false` to silence per-run log lines. |
| `COMPACTION_ELITE_MAX_BLOCK_CHARS` | `2000000` | Max characters per content block before truncation. |

Log lines go to stderr (agent log) with timings, input sizes, and truncation applied.

---

## Installation

```bash
openclaw plugins install --link ~/.openclaw/plugins/compaction_elite --force
openclaw plugins enable compaction_elite
```

Then set the provider in `openclaw.json`:

```json
{
  "agents": {
    "defaults": {
      "compaction": {
        "provider": "compaction_elite"
      }
    }
  },
  "plugins": {
    "entries": {
      "compaction_elite": {
        "enabled": true
      }
    }
  }
}
```

Reload:

```bash
openclaw plugins reload compaction_elite --wait
```

or restart the Gateway.

---

## Verify it's working

1. Long conversation (compaction triggers).
2. Check the agent log for `[compaction_elite] START ... DONE ...` lines.
3. Confirm the next turn resumes without asking "what were we doing?".
4. If the summary is empty, check for `WARN empty summary returned` in the log — the provider fell back to built-in.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Provider not used | `compaction.provider` not set | Add the `agents.defaults.compaction.provider` entry |
| Built-in still summarizing | Provider registration failed | Check `openclaw.plugins.enable compaction_elite`; reload gateway |
| Summary too short / loses facts | `CompactionPrompt.md` too restrictive | Add back the missing load-bearing categories |
| Summary too long / wasteful | Prompt allowing verbosity | Tighten `CompactionPrompt.md` |
| Empty summary | Subagent call failed or returned blank | Check logs; verify model availability |
| Truncation warning | Block exceeded `MAX_BLOCK_CHARS` | Raise `COMPACTION_ELITE_MAX_BLOCK_CHARS` or accept truncation |

---

## Sibling plugins

- `master_prompt` — injects MasterPrompt into every agent prompt (not into compaction, which is why this plugin exists).
- `sergeant` — mid-run supervisor with four verdict tiers.
- `smartass` — background cleanup crew. Memory hygiene before compaction can delete it.
- `tool_call_prompt` — tool-call output format for uncensored models.

---

## Keywords

Compaction Elite
OpenClaw plugin
AI agents
LLM agents
LLM
AI
agent memory
context management
context window
summarization
summarization pipeline
compaction
compaction provider
long context
autonomous agents
agent orchestration
prompt engineering
prompt
LLM workflow
workflow automation
automation
agent toolkit
AI tools
developer tools
TypeScript
Node.js
open source
self-hosted
resumption
amnesia
memory preservation
natural language processing
NLP
documentation
knowledge base
chat history
conversation summarization
tool calls
agent memory
OpenClaw
plugins
Zoidberg
