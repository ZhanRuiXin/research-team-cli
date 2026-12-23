---
name: research-experiment
description: Data acquisition hygiene, deterministic boundary regressions, experiment admission, queue scheduling, run monitoring, and stop checks using rsteam exp.
---

# Research Experiments & Execution (`research-experiment`)

Spend compute only on a decision that can return **stop**.

## Data & Implementation Hygiene
- Acquire datasets/weights from official sources; record version, access date, license status, checksum verification, and a small validated sample in `manifests/`.
- Check split integrity (cohort, entity overlap, time cutoff, preprocessing leakage) before building.
- Before marking code ready for launch, run the smallest deterministic regression crossing **every boundary the run will cross** (second epoch, second batch, checkpoint restart/resume, fallback path). A smoke test that stops before the boundary proves nothing about it.
- Keep entry points reproducible: one command, explicit config path, seed, output dir, and logging.

## Experiment Admission & Queue Lifecycle (`rsteam exp`)
1. **Policy**: Check `rsteam exp policy` for the user's objective, constraints, exclusive `resource` key (e.g., `gpu:0`), and target `queueDepth`. Pass current `--revision` when updating.
2. **Register**: Every non-exempt run requires `rsteam exp register --run <id>` with:
   - `question`, `hypothesis`, `decisionRule` (expected outcome, effect size, refutation, kill criterion)
   - `seeds`, `budget`, `resource`, `priority`, `dependsOn`, `candidate`, `stage` (`fit|score|pretrain|check|other`), `modelKind` (`single|ensemble|control|other`)
   - `architectures` (pins current card versions — drift blocks launch until re-reviewed)
3. **Approval**: Default mode is `required`. Registered runs wait at `awaiting_approval` until a human approves via `rsteam approve exp <id> --decision approved` or `rsteam ui`. Never edit `manifest.json` or `experiment-settings.json` by hand.
4. **Prepare**: Run `rsteam exp prepare --run <id>` to mark `codeReady`, `configReady`, `launcherReady`, `reviewReady`, plus `owner`, `eta`, and `blocker`.
5. **Pre-flight**: Always run `rsteam exp check-start --run <id>` immediately before launching. It validates approval, readiness, dependencies, pinned card versions, and resource queue order.
6. **Start**: Record actual launch time with `rsteam exp start --run <id> [--startedAt <iso>]`.
7. **Stop Gate**: Default `budgetSource` is `estimate` — **never turn an ETA into a hard timeout**. Before any deliberate process stop, run `rsteam exp check-stop --run <id> --stopKind budget|scientific|fault|user --reason "..." --evidence "..."`. If denied (`exit 3`), keep running and escalate.
8. **Finish**: Record actual outcome via `rsteam exp finish --run <id> --state completed|stopped|failed --reason "..." --evidence "<log/table path>"`. Withdraw unstarted runs with `rsteam exp cancel --run <id>`.

## Queue & Negative-Result Discipline
- Pilot the cheapest discriminating configuration first against the pre-registered threshold before scaling.
- Never add extra seeds to dilute a miss or silently rerun a failed run without fixing its cause and registering a new run.
- Report `pipeline.trained` and `pipeline.scored` distinct single-model candidate counts separately from retries/checks/controls.
- Report busy/idle intervals honestly; manifest times do not prove GPU telemetry.
