---
name: research-write
description: Draft and revise LaTeX/Markdown papers, figures, tables, and BibTeX references strictly grounded in rsteam evidence, literature, and run artifacts.
---

# Research Writing & Paper Assembly (`research-write`)

Write strictly from verified evidence — never invent citations, numbers, or experimental details.

## Layout & Naming Conventions
- Paper lives in `docs/paper/` with entry `main.tex` and numbered section files `01-introduction.tex`, `02-method.tex`, etc. (preserve existing `paper/` layout if already established).
- Shared figures live in `docs/figures/fig-<slug>.<ext>` (`pdf`, `svg`, `png`, `jpg`, `eps`, `webp`).
- Replace files in place; never create `-v2`, `final`, or date-suffixed copies. Same-stem exports (`.tex`/`.pdf`/`.docx`) share folder and stem.
- Keep each LaTeX file under ~1000 lines using `\input{}` splits so reviews can cite file and line.

## Evidence & Citation Grounding
1. Read `rsteam evidence list` and `rsteam lit list` before drafting.
2. Export cited Zotero entries to BibTeX via `rsteam zotero export --format bibtex --add <KEY1,KEY2>` and write them to `docs/paper/refs.bib`.
3. Use **only** citation keys that actually exist in `refs.bib`. Remember that 8-char Zotero item keys are lookup keys, not `\cite{}` keys.
4. Tie every central claim to its comparison, metric, uncertainty, sample size/seeds, split, and evidence locator.
5. Keep numbers, denominators, units, and scope consistent across abstract, body, tables, and figures.
6. Mark missing citations or unverified numbers explicitly as gaps rather than guessing.
7. If a number conflicts with a manifest or evidence log, pause the affected claim and reconcile before rewriting.

## Formatting Standards
- Use `booktabs` rules, `tabularx` where tables must fill the column, and `siunitx` when the template permits.
- Every figure caption states what it shows; every table caption states the comparison.
- Number equations referenced in prose and define every symbol on first use.
- Register final outputs on the work item's `deliverables` and run `rsteam verify --item <id>` before handing off.
