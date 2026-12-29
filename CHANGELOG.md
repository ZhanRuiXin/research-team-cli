# Changelog

All notable changes to research-team-cli (`rsteam`) are documented here. The project uses semantic versioning. The package is published on npm as `research-team-cli`; the current release is 0.1.1.

## 0.1.1 — 2026-12-29

- `rsteam ui`: the four readiness pills (Code, Config, Launcher, Review) now lead the expanded experiment detail, above the question and the other fields, instead of trailing at the bottom.
- `rsteam ui`: Work items, Experiments, Literature and Activity now keep a fixed 520 px height whenever they are expanded, at both wide and narrow widths. Their bodies scroll inside the card, and folding a card still returns it to a header-only height.
- `rsteam ui`: long work item titles keep their chips and @ action on the right instead of wrapping into a jagged stack, and the experiment dispatch strip now scrolls inside the experiment card instead of floating over the work items below.
- `rsteam ui`: refreshed the research dashboard around the native DSH research panel layout — objective-first header, quiet section headings, Architecture → Work items + Experiments pairing, native-style rows, chips and canvas nodes — while deliberately keeping Literature and Activity side by side at the bottom.
- `rsteam ui`: the bootstrap link printed at startup can now be opened again while the server is running, so another browser or tab can reuse the same link; the bootstrap token and session cookie still rotate on restart.

## 0.1.0 — 2026-12-26

First public release.

- One agent-native CLI (`rsteam`, alias `research-team`) for team and Research Mode workspaces, compatible with the `.research/` and `runs/` state written by `dsh-research-team-preset`, and usable from Codex, Claude Code, Antigravity, Cursor, Gemini CLI and external ACP schedulers.
- Non-TTY JSON envelopes, progressive `--help`, versioned `schema <resource.action>` introspection, and documented exit codes `0`–`5`. Checks such as `verify`, `scope check` and `migrate verify` report FAIL inside `data.ok` while exiting `0`.
- Worklog, experiment pipeline and policy, reading list, Zotero local-API client, architecture cards with dagre layout, design records, evidence, decisions, migration from the pre-0.4 markdown worklog, and guarded mutations with workspace locks and `--idempotency-key`.
- Human-only gates for accepting or returning gated items, approving or rejecting runs, and changing approval, decision or arch-auto settings; agent sessions get exit `4` unless a human acts through an interactive terminal or `rsteam ui`.
- `rsteam setup` installs a marker-bounded `AGENTS.md` protocol, the six bundled skills and an optional `CLAUDE.md` pointer, plus a one-time `--global --host all|claude|codex|agy` setup that merges global router rules, skills and reminder hooks into existing host configuration without replacing other settings.
- Lightweight host reminders: `rsteam reminder` emits a short read-only project reminder with a SHA-256 state fingerprint, and `rsteam hook claude|codex|agy` delivers it through SessionStart/UserPromptSubmit (Claude Code, Codex) and SessionStart/PreInvocation (Antigravity) hooks with per-session caching and `--since` suppression.
- Standalone local dashboard `rsteam ui`: one-time bootstrap link, HttpOnly session cookie, anti-framing headers, cross-origin rejection, worklog accept/return, experiment approve/reject/cancel, interactive architecture canvas, reading list, timeline, deliverable preview and ZH/EN themes.
- Twelve READMEs (English and eleven translations) kept structurally in sync.
