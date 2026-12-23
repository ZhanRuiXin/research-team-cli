# research-team-cli (`rsteam`)

Universal **Agent-Native CLI** for managing research workspaces — **100% compatible** with the `.research/` and `runs/` format of `dsh-research-team-preset`, and designed to work seamlessly across **Codex**, **Claude Code**, **Antigravity (Standard & Orchestrator mode)**, **Cursor**, **Gemini CLI**, and external **ACP multi-agent schedulers**.

## Key Features

- **100% `.research/` & `runs/` compatibility** with `dsh-research-team-preset`: worklogs, `PROGRESS.md`, decisions, evidence, designs, architecture cards (dagre layout), experiment manifests, pipeline policy, reading lists, and Zotero logs share the exact same files and JSON schemas.
- **Agent-Native CLI contract**:
  - Automatic TTY detection: JSON envelope (`{ ok, data, error, meta }`) when stdout is non-TTY; compact human-readable text when TTY. Override with `--format json|text`.
  - Progressive `--help` and versioned `rsteam schema <resource.action>` introspection.
  - Deterministic exit codes and routing actions (`0` ok, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`).
  - Zero-side-effect read commands (`resume`, `state`, `next`, `verify`, `list`, `get`, `check`, `schema`, `--dry-run`) safe for read-only sandboxes and planner phases.
  - Cross-process lock (`.research/.lock`) and `--idempotency-key` replay for safe concurrent multi-agent execution.
  - Human-only approval gates (`approve`, `config` mutations, gated `done`) blocked for non-interactive agent sessions (`exit 4`) unless approved in an interactive terminal or `rsteam ui`.
- **Orchestrator & ACP Ready**: `rsteam resume`, `rsteam next`, `rsteam verify`, and `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE` environment injection.
- **Cross-Platform Skills**: `rsteam setup` installs a concise marker-bounded `AGENTS.md` block, 6 standard `.agents/skills/` (`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`), and an optional `CLAUDE.md` pointer.
- **Standalone Local Dashboard (`rsteam ui`)**: zero-build `127.0.0.1` web UI with worklog accept/return, experiment approve/reject/cancel, interactive SVG architecture canvas (pan, zoom, multi-select, quote copy, persistent notes, arrange/archive/restore), reading list, activity timeline, deliverable preview, light/dark themes, and ZH/EN toggle.

## Requirements

- Node.js `>= 22`

## Install (Local)

```bash
cd E:\Repositories\research-team-cli
npm install
npm link
```

Verify:

```bash
rsteam --help
rsteam schema
```

Alias `research-team` is also installed.

## Quick Start

```bash
# 1. Initialize a research workspace (seeds .research/worklog/plan.json + git init)
rsteam init --objective "Evaluate sparse attention on long-context QA"

# 2. Install AGENTS.md rules and universal .agents/skills/
rsteam setup --target all

# 3. Single-call context resume (read-only)
rsteam resume --compact

# 4. Dispatch view for Orchestrator / ACP schedulers (read-only)
rsteam next

# 5. Verify deliverables, scope envelope, naming & linked architectures (read-only)
rsteam verify --item t-01 --base main --head HEAD

# 6. Open standalone local web dashboard (approve items/runs, view architecture canvas)
rsteam ui --port 3847
```

## Command Overview

| Command | Purpose |
| --- | --- |
| `init` | Bootstrap `.research/` and git repo (idempotent, never commits) |
| `resume` | Compact read-only context brief (`--compact`, `--since`, `--item`) |
| `state` | Full workspace state matching DSH `research_state` |
| `next` | Scheduler dispatch view (`--role`, `--resource`) |
| `verify` | Verification packet (scope, docs naming, deliverables, architecture checks) |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode` |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject` |
| `arch` | `list`, `get`, `save`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save` (creates `docs/design/<id>.md`) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | `check` (role write envelopes & `docs/` naming rules) |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `remove` |
| `zotero` | Local Zotero API client (reads & authorized writes, `RSTEAM_ZOTERO_API_KEY` or cached key reuse including `~/.dsh/research-team/zotero-key.json`) |
| `migrate` | Pre-0.4 markdown worklog migration (`scan`, `plan`, `apply`, `verify`, `rollback`) |
| `approve` | **Human-only**: `approve item <id> --decision accept|return`, `approve exp <run> --decision approved|rejected` |
| `config` | `get` (read-only); **human-only**: `approval`, `decision-mode`, `arch-auto` |
| `setup` | Install `AGENTS.md` block, `.agents/skills/`, and optional `CLAUDE.md` |
| `ui` | Start local `127.0.0.1` dashboard |
| `schema` | Versioned JSON Schema introspection |

## Environment Variables

- `RSTEAM_ROOT`: override project root (ideal for git worktrees sharing one `.research/` ledger)
- `RSTEAM_ACTOR`: record who performed mutations in `history` and `PROGRESS.md` (e.g. `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE`: restrict which role an agent session may claim as
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: delegated Zotero auth
- `RSTEAM_ZOTERO_URL`: override Zotero local API URL (default `http://127.0.0.1:23119/api`)

See [docs/adapters.md](docs/adapters.md) for Codex, Claude Code, Antigravity Orchestrator, ACP, and DSH integration guides.

## Checks & Tests

```bash
npm run check
npm test
```

## License

MIT
