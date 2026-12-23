---
name: research-literature
description: Shared Zotero local-API search/import, reading list management, and verifiable claim-source-locator evidence capture using rsteam zotero, rsteam lit, and rsteam evidence.
---

# Research Literature & Evidence (`research-literature`)

Build every literature claim on verifiable sources with exact locators.

## Source Priority & Zotero Workflow
1. Search the shared Zotero library first: `rsteam zotero search "<query>"`. Check `rsteam zotero status` if unsure whether Zotero is reachable.
2. Inspect existing attachments, indexed full text, and annotations before searching the open web: `rsteam zotero item <key> --children`, `rsteam zotero annotations <key>`, `rsteam zotero fulltext <attachKey>`.
3. If Zotero is unreachable (`exit 5`, `ZOTERO_UNREACHABLE` — common in isolated sandboxes), record the gap explicitly and fall back to metadata search/web tools without crashing or blocking unrelated work.
4. When adding a missing paper, import the formal version of record (not a preprint substitute):
   - Dedupe by DOI and title before calling `rsteam zotero create`.
   - Attach the PDF via `rsteam zotero attach --ref <key> --filePath <absPath>`.
   - Destructive ops (`delete`, `note-delete`, `collection-delete`, `tag-delete`, `delete-saved-search`) require `--confirm true` and explicit user request; `delete` only moves items to the trash.

## Reading List (`rsteam lit`)
- File every paper read, cited, or imported in `.research/literature.json` so the dashboard and writer share one bibliography:
  - Create/rename project categories: `rsteam lit category --label "Methods"`
  - Add entry with 8-char Zotero key and concise markdown note: `rsteam lit add --key <KEY> --category "Methods" --title "..." --year 2025 --note "..."`
- Note: 8-char Zotero keys are lookup keys, **not** LaTeX `\cite{}` keys.

## Evidence Trail (`rsteam evidence`)
- Record every claim used in designs, decisions, or paper prose:
  - `rsteam evidence append --claim "..." --source "<zotero://... | DOI | run-id>" --locator "<page/section/table/path>" --strength strong|moderate|weak`
- Never invent papers, DOIs, quotes, numbers, or page numbers.
- If full text is paywalled or unavailable, mark evidence clearly as metadata-only.
- Distinguish what a source directly reports from what you infer.
- Check closest competing methods and contrary findings, not just supporting papers.
