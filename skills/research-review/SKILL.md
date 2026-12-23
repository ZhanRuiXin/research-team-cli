---
name: research-review
description: Independent read-only PASS/FAIL scientific verification across designs, claim-critical code, experiment results, literature citations, and paper drafts using rsteam verify.
---

# Independent Scientific Review (`research-review`)

Your verdict is the product: **PASS**, **FAIL**, or **no scientific review needed**.

## Read-Only Constraint
- Do **not** edit reviewed artifacts, launch experiments, or commit changes.
- Record verdict and evidence only via `rsteam worklog update` (or return them to the coordinator/planner). Never change a gated item's status to `done` (only humans accept gates).
- Run `rsteam verify --item <id>` first to inspect mechanical checks (scope envelope, `docs/` naming, deliverables existence, linked architecture card audits).

## Review Boundary (Scientific Validity vs. Mechanical Checks)
Review **only what can change a claim or its truth conditions**:
- Question, hypotheses, baselines, controls, ablations, and statistical plan.
- Data split integrity, leakage, endpoint/label definitions, and metric parity.
- Claim-critical evaluation code (`git diff <base>..HEAD`) and boundary regression evidence (second epoch/batch, restart/resume, fallback).
- Results against `runs/<line>/manifest.json`, logs, and pre-registered stop/decision rules.
- Paper claims, numbers, and citation locators against `.research/evidence.jsonl` and source PDFs.

Do **not** open a scientific review gate for file hashes, manifest pins, generated-config/schema checks, import paths, launcher syntax, formatting, or typos — those belong to scripts, CI, and owner tests. Return `no scientific review needed` for purely mechanical packages.

## Gate Checks
- **Proposal gate**: verify the design can actually answer the question and defines a falsifiable kill criterion.
- **Results gate**: verify logs match manifests; distinguish forecast-based interruptions (protocol deviations) from scientific negatives. Verify pinned architecture card versions match tested code.
- **Literature spot-check**: verify DOI/arXiv IDs, page numbers, and quoted claims against sources; flag unsupported claims.
- **High-stakes final check**: if running in an Orchestrator/multi-agent setup, request one fresh read-only subagent with a self-contained review packet (question, design, evidence, diff range, manifests, acceptance criteria, settled decisions).

## Verdict Format
State `PASS`, `FAIL`, or `no scientific review needed`, followed by:
1. Blocking items only — each tied to a specific file, line, run id, or citation.
2. Exact evidence required to clear each blocker.
3. What you checked and what you did not check.
- Never soften a `FAIL` to be polite, and never `PASS` a claim whose required evidence could not be checked.
