# research-team-cli (`rsteam`)

<p align="center"><strong>English</strong> · <a href="docs/README.zh-CN.md">简体中文</a> · <a href="docs/README.zh-TW.md">繁體中文</a> · <a href="docs/README.ja.md">日本語</a> · <a href="docs/README.ko.md">한국어</a> · <a href="docs/README.de.md">Deutsch</a> · <a href="docs/README.fr.md">Français</a> · <a href="docs/README.es.md">Español</a> · <a href="docs/README.pt-BR.md">Português (Brasil)</a> · <a href="docs/README.ru.md">Русский</a> · <a href="docs/README.ar.md">العربية</a> · <a href="docs/README.hi.md">हिन्दी</a></p>

Universal **Agent-Native CLI** for managing research workspaces. It uses the same `.research/` and `runs/` state format as `dsh-research-team-preset` team and Research Mode workspaces and works across **Codex**, **Claude Code**, **Antigravity (Standard & Orchestrator mode)**, **Cursor**, **Gemini CLI**, and external **ACP multi-agent schedulers**.

**Version 0.1.1** · **Updated 2026-12-29**

## Key Features

- **Shared research state**: `.research/` and `runs/` are compatible with `dsh-research-team-preset` protocols for worklogs, `PROGRESS.md`, decisions, evidence, designs, architecture cards (dagre layout), experiment manifests, pipeline policy, reading lists, and Zotero logs.
- **Agent-Native CLI contract**:
  - Automatic TTY detection: non-TTY command results are JSON envelopes — success `{ "ok": true, "data": ..., "meta": ... }`, failure `{ "ok": false, "error": ..., "meta": ... }`; failures normally have no `data`. TTY output is readable text; override with `--format json|text`. `--help`, `<resource> --help`, and no-argument invocations print plain text.
  - Progressive `--help` (destructive actions are marked `[destructive]`) and versioned `rsteam schema <resource.action>` introspection.
  - Exit codes: `0` success (the command executed), `1` runtime error, `2` `fix_input`, `3` `pause_and_review`, `4` `human_approval`, `5` `external_unavailable`.
  - **Checks report FAIL inside `data.ok`**: `verify`, `scope check`, and `migrate verify` still exit `0` when they run and find problems. Always inspect `data.ok`, `data.blockingIssues`, or `data.violations`; do not route on exit 0 alone.
  - Local read commands (`resume`, `state`, `next`, local `list`/`get`/`check`, `schema`) do not write project state. Zotero read commands may contact the network and reuse or update credential cache files.
- **Team and single-researcher (Research Mode) workflows**:
  - Team workspaces use eight role owners (`advisor`, `researcher`, `data`, `designer`, `builder`, `runner`, `reviewer`, `writer`) and role write envelopes.
  - Research Mode uses `owner=self` on every item, `worklog claim --owner self`, and an explicit `scope check --allow` / `verify --allow` path prefix list. Its decision mode is fixed `human`; the bundled skills instruct agents not to switch it to `advisor`.
  - `rsteam` itself is host-agnostic and does not persist a mode; the presets and installed skills define the mode behavior. `RSTEAM_ROLE` restricts only `worklog claim` and is not a sandbox.
- **Human-only gates**: accepting/returning gated items, approving/rejecting runs, changing approval/decision/arch-auto settings, and other human-only actions are refused for non-interactive agent sessions (`exit 4`) unless a human acts through an interactive terminal or `rsteam ui`.
- **Workspace locks and retries**: `.research/.lock` and `--idempotency-key` cover guarded worklog, experiment, architecture, decision, evidence, design, and literature mutations. They do **not** cover `init`, `setup`, `approve`, `exp reject`, `config`, `migrate`, or Zotero writes (which write to the Zotero library and its key cache). Idempotency keys are not bound to a command; never reuse one key for a different operation.
- **Dry runs are scoped**: `--dry-run` writes nothing where implemented (including `migrate apply` and `migrate rollback`, and guarded workspace mutations), but it does not bypass human gates or approval prompts, `ui --dry-run` is not a dry run, and Zotero reads may still access the network.
- **Orchestrator & ACP Ready**: `rsteam resume`, `rsteam next`, `rsteam verify`, `rsteam state`, and `RSTEAM_ROOT` / `RSTEAM_ACTOR` / `RSTEAM_ROLE` environment injection. Local `.research/.lock`, `.research/.idempotency.json`, and `team/` cache are internal files.
- **Lightweight host reminders**: `rsteam reminder` returns a short read-only project reminder with a SHA-256 state fingerprint and `--since` suppression for wrappers and prompt hooks. `rsteam hook claude`, `rsteam hook codex`, and `rsteam hook agy` connect it to Claude Code (SessionStart/UserPromptSubmit), Codex (SessionStart/UserPromptSubmit), and Antigravity (SessionStart/PreInvocation) hooks; see [docs/adapters.md](docs/adapters.md#7-reminder-injection-all-hosts) for the wrapper protocol and hook setup.
- **Cross-Platform Skills**: `rsteam setup` installs a marker-bounded `AGENTS.md` protocol, six standard `.agents/skills/` (`research-core`, `research-design`, `research-experiment`, `research-literature`, `research-review`, `research-write`), and an optional `CLAUDE.md` pointer. The skills include team and Research Mode ownership, delegation, scope, exit-code, safety, and command examples.
- **Standalone Local Dashboard (`rsteam ui`)**: zero-build `127.0.0.1` web UI with worklog accept/return, experiment approve/reject/cancel, interactive SVG architecture canvas (pan, zoom, multi-select, quote copy, persistent notes, arrange/archive/restore), reading list, activity timeline, deliverable preview, light/dark themes, and ZH/EN toggle. The server accepts the reusable bootstrap link printed at startup while it runs, keeps the session in an HttpOnly cookie, sends anti-framing headers, and rejects cross-origin API requests.

## Requirements

- Node.js `>= 22`

## Install

Install the CLI from npm (both `rsteam` and `research-team` become available):

```bash
npm install -g research-team-cli
```

For a local checkout, link it instead:

```bash
cd /path/to/research-team-cli
npm install
npm link
```

Verify:

```bash
rsteam --help
rsteam schema
```

Alias `research-team` is also installed.

### Global setup (once per machine)

Instead of pasting a long prompt into every repository, install the global router rule, the six skills, and the reminder hook in the host's user-level configuration once. Choose the host(s) you use:

```bash
rsteam setup --global --host all
# or a single host: codex, claude, agy
rsteam setup --global --host codex
```

The installer merges its entries into existing configuration without replacing other settings or hooks; rerunning is safe. Use `--dry-run` to preview or `--no-hooks` to skip hook configuration. After installation, reload or restart the host and accept any hook-trust prompt it shows.

In a new project, just tell the agent: "Use rsteam to start a research workflow: <your objective>." In an existing `.research/` workspace, open the session normally: the hook injects the short state reminder and the global skill routes the agent to the workspace. Unrelated projects stay silent. After an upgrade, rerun with `--force` to refresh bundled skills.

### Updating installed prompts and skills

After upgrading the package, refresh a project's installed files with:

```bash
rsteam setup --target all --force
```

`setup` always brings the marker-bounded `AGENTS.md` block up to date. Existing files under `.agents/skills/` (or a custom `--skills-dir`) are left untouched unless `--force` is passed, so use `--force` to install the current bundled skills and their corrections.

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

# 5. Team role scope check, or Research Mode explicit allow-list (both read-only)
rsteam scope check --role reviewer --base origin/main --head HEAD
rsteam scope check --allow src,tests --paths "src/attention.js,tests/attention.test.js"

# 6. Verify deliverables, scope, naming & linked architectures (read-only)
rsteam verify --item t-01 --base main --head HEAD
rsteam verify --item t-02 --allow src,tests --paths "src/model.js,tests/model.test.js"

# 7. Open standalone local web dashboard (human approval of items/runs)
rsteam ui --port 3847
```

In step 6, exit `0` only means verification ran: inspect `data.ok` (false means FAIL). Naming and architecture-layout findings are reported as warnings and do not by themselves make `data.ok` false.

## Command Overview

| Command | Purpose |
| --- | --- |
| `init` | Bootstrap `.research/` and git repo (idempotent, never commits) |
| `resume` | Compact read-only context brief (`--compact`, `--since`, `--item`) |
| `state` | Full workspace state matching DSH `research_state` |
| `next` | Scheduler dispatch view (`--role`, `--resource`) |
| `reminder` | Short read-only project reminder for host injection (`--format text` or `json`, `--since <fingerprint>`, `--max-chars <n>`) |
| `hook` | Host lifecycle adapter for reminder injection (`claude`/`codex`/`agy`; SessionStart/UserPromptSubmit for Claude and Codex, SessionStart/PreInvocation for Antigravity; `--force`, `--heartbeat <0-100>`) |
| `verify` | Verification packet (scope, docs naming, deliverables, architecture checks); `--item <id> [--allow <prefixes>] [--paths <files>]` |
| `worklog` | `init`, `plan`, `list`, `get`, `update`, `claim`, `gate`, `note`, `progress`, `decision-mode`; `--owner` is required on `claim` |
| `exp` | `policy`, `list`, `get`, `register`, `prepare`, `check-start`, `start`, `check-stop`, `finish`, `cancel`, `reject`; `cancel` has aliases `withdraw`/`revoke` |
| `arch` | `list`, `get`, `save --input\|--stdin`, `check`, `arrange`, `archive`, `restore`, `remove` |
| `design` | `list`, `get`, `save` (creates `docs/design/<id>.md`) |
| `decision` | `append`, `list` |
| `evidence` | `append`, `list` |
| `scope` | `check --role <role>` for team envelopes or `check --allow <prefixes>` for Research Mode explicit prefixes; mutually exclusive |
| `lit` | `list`, `get`, `category`, `remove-category`, `add`, `update`, `remove` |
| `zotero` | Local Zotero API client; reads `RSTEAM_ZOTERO_API_KEY`/`RSTEAM_ZOTERO_SERVER_ID` or a cached key file at `~/.config/research-team-cli/zotero-key.json` (legacy DSH cache is read-only fallback) |
| `migrate` | Pre-0.4 markdown worklog migration (`scan`, `plan`, `apply`, `verify`, `rollback`; `apply`/`rollback` support `--dry-run`) |
| `approve` | **Human-only**: `approve item <id> --decision accept\|return`, `approve exp <run> --decision approved\|rejected` |
| `config` | `get` (read-only); **human-only**: `approval`, `decision-mode`, `arch-auto` |
| `setup` | Install `AGENTS.md` block, `.agents/skills/`, and optional `CLAUDE.md` |
| `ui` | Start local `127.0.0.1` dashboard |
| `schema` | Versioned JSON Schema introspection |

## Team Mode vs. Research Mode

| Aspect | Team workspace | Research Mode (single researcher) |
| --- | --- | --- |
| Item owner | One of the eight role owners | `self` |
| Claim | `worklog claim --id <id> --owner <role>` | `worklog claim --id <id> --owner self` |
| Write scope | `scope check --role <role> --base <base> --head <head>` (role envelopes) | `scope check --allow <prefixes> --base <base> --head <head>` or `--paths` |
| Verify scope | Reads the item's role and diff (`--base/--head` or `--paths`) | Pass the same `--allow <prefixes>` and changed paths; without `--allow`, scope is skipped with a warning when paths/diff exist |
| Decision mode | Default `human`; team may use `advisor` where policy allows | Fixed `human`; do not enable `advisor` |
| Subagents | Coordinated by the team protocol | Main agent is the only writer of `.research/`/`runs/`; temporary subagents read and return findings |

The CLI does not try to infer which host preset is running. Follow the mode identified by the host prompt and the workspace's item owners; in doubt, use `owner=self` and explicit `--allow` prefixes for a solo project.

## Environment Variables

- `RSTEAM_ROOT`: override project root (ideal for git worktrees sharing one `.research/` ledger)
- `RSTEAM_ACTOR`: record who performed mutations in `history` and `PROGRESS.md` (e.g. `codex`, `claude`, `antigravity`)
- `RSTEAM_ROLE`: restrict which role an agent session may claim; it affects only `worklog claim`
- `RSTEAM_REMINDER_STATE_DIR`: override the per-session cache directory used by `rsteam hook claude`, `rsteam hook codex`, and `rsteam hook agy` (default `~/.config/research-team-cli/reminders`); keep it outside the project workspace.
- `RSTEAM_ZOTERO_API_KEY` / `RSTEAM_ZOTERO_SERVER_ID` / `RSTEAM_ZOTERO_KEY_FILE`: delegated Zotero auth
- `RSTEAM_ZOTERO_URL`: override Zotero local API URL (default `http://127.0.0.1:23119/api`)
- `RSTEAM_HUMAN_APPROVAL`: **test harness only** (`1` bypasses human-gate checks for contract tests). Agents must never set it; it is not a user-approval mechanism.

See [docs/adapters.md](docs/adapters.md) for Codex, Claude Code, Antigravity Orchestrator, ACP, Research Mode, and DSH integration guidance.

## Checks & Tests

```bash
npm run check
npm test
```

## License

MIT
