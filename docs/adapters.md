# Multi-Agent Adapters Guide

`rsteam` keeps all state in `.research/` and `runs/` with zero runtime coupling to any single agent host. The same workspace can be driven by one agent, a planner/executor pair, an external ACP scheduler, or `dsh-research-team-preset`.

## 1. Codex (CLI / App)

1. Install skills globally or in the project:
   ```bash
   rsteam setup --target agents
   # or globally into the shared ~/.agents/skills/ directory:
   rsteam setup --target agents --global
   # or into an isolated per-agent global directory (avoids sharing ~/.agents/skills/ with DSH):
   rsteam setup --target skills --global --global-target agy     # ~/.gemini/config/skills
   rsteam setup --target skills --global --global-target codex   # ~/.codex/skills
   rsteam setup --target skills --global --global-target claude  # ~/.claude/skills
   ```
2. Codex automatically reads `AGENTS.md` and `.agents/skills/`.
3. Sandbox compatibility:
   - Read-only mode: `resume`, `state`, `next`, `verify`, `list`, `get`, `check`, `schema`, and `--dry-run` never write to disk or acquire `.research/.lock`.
   - Workspace-write mode: all mutations write only inside `<root>/.research/` and `<root>/runs/`.
   - Network-isolated mode: `rsteam zotero` returns exit code `5` (`ZOTERO_UNREACHABLE`) instead of hanging.
4. Set `RSTEAM_ACTOR=codex` so provenance is recorded cleanly.

## 2. Claude Code

```bash
rsteam setup --target claude
```

This creates a minimal `CLAUDE.md` pointing to `@AGENTS.md` without duplicating rules. Set `RSTEAM_ACTOR=claude` when invoking `rsteam`.

## 3. Antigravity (Standard & Orchestrator Mode)

- **Planner phase (read-only)**:
  - Run `rsteam resume --compact` to gather full project context in one call.
  - Run `rsteam next` to inspect ready work and resource gaps.
  - Use `rsteam schema <resource.action>` and `--dry-run` to produce exact executor commands.
  - Review completed work with `rsteam verify --item <id>`.
- **Executor phase**:
  - Run commands as planned.
  - On exit `2` (`fix_input`), correct flags locally and retry.
  - On exit `3` (`pause_and_review`), stop immediately and hand back to the planner (e.g., architecture version drift, claim conflict, stop check rejection, policy revision conflict).
  - On exit `4` (`human_approval`), pause that branch and ask the human user to approve in terminal or `rsteam ui`.
  - On exit `5` (`external_unavailable`), record the gap and continue independent work.

## 4. ACP Multi-Agent Scheduling Loop

An outer ACP coordinator can orchestrate Codex, Claude Code, and Antigravity concurrently against one shared `.research/` directory:

```bash
# Main repo holds .research/; isolated worktrees share it via RSTEAM_ROOT
RSTEAM_ROOT=/path/to/main-repo RSTEAM_ACTOR=codex rsteam worklog claim --id s-01 --owner builder
RSTEAM_ROOT=/path/to/main-repo RSTEAM_ACTOR=claude RSTEAM_ROLE=reviewer rsteam verify --item s-01
```

Coordinator loop:
1. Poll `rsteam next` (JSON stdout).
2. For each `dispatch_run`, assign a runner agent to run `exp check-start` -> launch -> `exp start`.
3. For each `dispatch_item`, spawn the appropriate agent with `RSTEAM_ROOT`, `RSTEAM_ACTOR`, and optional `RSTEAM_ROLE`. Pass only the item id — the agent loads context via `rsteam resume --item <id>`.
4. On `human_accept_item` / `human_approve_run`, surface the item to the user (or open `rsteam ui`).
5. Cross-process `.research/.lock` serializes concurrent mutations safely.

## 5. Interoperability with `dsh-research-team-preset`

`.research/` and `runs/` stay 100% compatible:
- Projects initialized or updated by `rsteam` open directly in the DSH Research sidebar.
- Projects started in DSH resume directly in Codex, Claude Code, or Antigravity via `rsteam resume`.
- Existing Zotero grants stored at `~/.dsh/research-team/zotero-key.json` are reused automatically.
- Optional `.research/.lock` and `.research/.idempotency.json` files are internal CLI files ignored by DSH and git.
