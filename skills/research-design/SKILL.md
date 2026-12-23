---
name: research-design
description: Design experiments, hypotheses, controls, ablations, statistical plans, architecture cards, and advisor-style scientific critiques using rsteam design and rsteam arch.
---

# Research Design & Architecture (`research-design`)

Use this skill when framing a research question, authoring a design document, creating or updating architecture cards, or giving a decision-level scientific critique.

## Design Document Ownership
- Store machine fields with `rsteam design save --id <design-id> --title "..." --question "..." --status draft` (creates `docs/design/<design-id>.md` automatically when missing).
- Open `docs/design/<design-id>.md` with a one-line `## Question` (the dashboard reads it).
- Edit the canonical document in place; log each revision with its reason and what prior plans/runs it invalidates. Never create `-v2` or dated copies.
- Specify before any run registration:
  - Falsifiable hypotheses with expected outcome, refutation result, and inconclusive outcome.
  - Accepted baselines, controls, and ablations (one factor changed at a time).
  - Model class, metric, uncertainty, sample size/seeds, selection rule, and evaluation split (keep held-out test untouched during tuning).
  - Compute cost estimate vs. documented hard limits, cheapest discriminating pilot, and kill criterion.

## Architecture Cards (`rsteam arch`)
- Keep 3–8 nodes in flow order, grouped by project aspect (e.g., `method`, `implementation`, `data`).
- Tag each node `kind`: `input`, `data`, `module`, `output`, `loss`, or `note`.
- Keep card and node descriptions concise (≤ 120 chars); store detailed run findings and caveats in `notes`.
- Always pass `--expectedVersion <n>` when updating an existing card to prevent concurrent overwrites.
- After `save`, run `rsteam arch check --id <id>`. If issues appear, run `rsteam arch arrange --id <id>` and recheck.
- Link active card IDs on designs (`rsteam design save --arch ...`) and work items (`rsteam worklog update --arch ...`).
- Closing, rejecting, or superseding a design triggers auto-archiving for unshared cards when enabled.

## Advisor Critique Format
When reviewing a direction, framing, or candidate plan (advisory, not a PASS/FAIL gate):
1. Judge against the bar the project actually committed to.
2. State what holds and why in 1–2 sentences.
3. Give at most 3 issues ordered by impact, each with a specific step/claim/number and the **smallest repair** or one concrete alternative with its trade-off.
4. Separate "cannot answer the question" from "weaker or costlier".
5. End with **proceed**, **revise**, or **stop** (with replacement direction).
- For ideation requests, return a ranked portfolio of 3 distinct, testable ideas — each with gap, mechanism, closest prior work, minimal falsification experiment, main confound, and rough cost.
- Record chosen decisions with `rsteam decision append`.
