---
name: research-core
description: Universal research workspace protocol for rsteam CLI. Use whenever entering, planning, executing, resuming, verifying, or handing off work in a research repository using .research/ and runs/. Works across Codex, Claude Code, Antigravity (including Orchestrator mode), Cursor, Gemini CLI, and ACP schedulers.
---

# Research Core Protocol (`rsteam`)

`.research/` and `runs/` are the **only authoritative state** of the research workspace. They are 100% compatible with `dsh-research-team-preset` and shared across all agents.

## First Action On Entry / Resume
1. Run `rsteam resume --compact` (read-only, zero side effects).
2. Read only the specific work item (`rsteam worklog get --id <id>`) you are working on — never scan the whole store unnecessarily.
3. For a brand-new project where substantive research begins, run `rsteam init --objective "<one-line goal>"`. Simple one-off questions need no initialization.

## Non-TTY JSON Contract & Escalation Routing
When stdout is not a TTY, `rsteam` always returns a JSON envelope `{ ok, data, error, meta }`. Route failures strictly by exit code and `error.action`:

| Exit | `error.action` | Required Behavior |
| --- | --- | --- |
| `0` | — | Proceed to next step |
| `2` | `fix_input` | Check `rsteam schema <resource.action>`, fix arguments, retry |
| `3` | `pause_and_review` | Stop blind edits. Re-run `rsteam resume`, inspect conflict/drift/stop rule, and replan or escalate to coordinator |
| `4` | `human_approval` | Pause only this branch. Ask the human user to approve in an interactive terminal or `rsteam ui`. Never self-approve or bypass |
| `5` | `external_unavailable` | External tool (e.g., Zotero, git) unreachable in sandbox. Record the gap honestly and use the fallback path |

## Orchestrator / Multi-Agent Handoffs
- **Read-only planning / review**: use `resume`, `state`, `next`, `verify`, `schema`, `list`, `get`, `check`, and `--dry-run`.
- **Dispatch queue**: external schedulers (ACP or Orchestrator) call `rsteam next` to find ready `todo` items, runnable approved experiments, review queues, and pending human gates.
- **Verification packet**: before closing or handing off an item, run `rsteam verify --item <id>` to bundle scope checks, docs naming checks, deliverable existence, and linked architecture audits.
- **Cross-agent provenance**: pass `--actor <name>` or set `RSTEAM_ACTOR=<agent>` so `history` and `PROGRESS.md` record who made each change.
- **Concurrent safety**: `rsteam` uses `.research/.lock` automatically on mutations. Support `--idempotency-key` for safe retries on mutating calls.

## Core Commands
- Worklog: `rsteam worklog plan|list|get|update|claim|gate|note|progress`
- Experiments: `rsteam exp policy|list|get|register|prepare|check-start|start|check-stop|finish|cancel`
- Design & Architecture: `rsteam design list|get|save` and `rsteam arch list|get|save|check|arrange|archive|restore`
- Evidence & Decisions: `rsteam evidence append|list` and `rsteam decision append|list`
- Literature & Zotero: `rsteam lit ...` and `rsteam zotero ...`
- Scope & Migration: `rsteam scope check --role <role> --base <ref>` and `rsteam migrate scan|plan|apply|verify|rollback`
- Human-only gates: `rsteam approve item|exp` and `rsteam config approval|decision-mode|arch-auto` (or `rsteam ui`)

## Research Discipline
- Use only real data, logs, runs, and verified citations. Never fabricate DOIs, numbers, quotes, or metrics.
- Distinguish observed fact, inference, hypothesis, and open question.
- Preserve the user's objective, model class, evaluation split, metric, and selection rule across handoffs. A single-model target excludes ensembles unless explicitly requested.
- Negative results bound the tested method, data, and budget — not necessarily the entire idea. Before dropping a direction, state its strongest tested version, failure mode, and replacement.
- Keep `docs/` strictly for user-facing deliverables (`docs/reports/001-<slug>/report.md` with `INDEX.md`, `docs/design/<design-id>.md`, `docs/paper/main.tex` + `NN-<slug>.tex`, `docs/figures/fig-<slug>.<ext>`). Replace revisions in place; no `-v2` or `final` copies.
- For risky code changes, work on branch `task/<title>+<id>`, record `base..head` on the work item, and merge only after acceptance.
- Use `research-design`, `research-experiment`, `research-literature`, `research-review`, and `research-write` skills on demand for specialized stages.
