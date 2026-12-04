# Chat Handoff — 2026-12-04

## Purpose
Continue the repository/data-management inventory without repeatedly loading the full conversation or large project data into each chat. This handoff is the compact entry point for the next chat.

## Current operating mode
- Continue the management/data inventory.
- Do **not** resume normal game development or Hex Map Editor implementation until the inventory is complete.
- Avoid broad repository dumps and repeated full-context retrieval. Inspect only the smallest relevant files/sections.
- At each meaningful checkpoint, update the authoritative project records and this handoff so a new chat can resume from a short summary.

## Confirmed repository constraints
- Active inventory target: `miyabi201938-lang/VALDIA-SRPG-empty`, branch `main`.
- `mira-srpg-test` is the original data repository.
- `mira-srpg-public` must not be changed.
- Keep `VALDIA-SRPG-empty` as-is in name; do not perform further repository renames.

## Last known inventory checkpoint (from 2026-12-04 conversation)
- Repository inventory reported: 240 entries total, including 84 Markdown files.
- Link inspection was completed.
- Main entry areas compared against the register: editor, terrain, stages, characters, opening movies (MV), and music.
- `PROJECT_INDEX.md` legacy listing was demoted to a supplementary index.
- `PROJECT_REGISTRY.md`, `DEVELOPMENT_STATUS.md`, and audit records were reported updated.
- Remaining work: inventory the other domains and classify each item as authoritative source, supplementary reference, history, or asset.
- Hex Map Editor IndexedDB data does not automatically synchronize between devices. JSON export/import is the transfer path; real-device verification has not yet been completed.

## Next actions
1. Resume from the existing inventory/audit records; do not repeat the completed 240-entry/link audit.
2. Identify the remaining unreviewed domains from the current registry/audit notes.
3. For each domain, record: canonical source, dependent/supporting references, historical/obsolete material, assets, duplicates/inconsistencies, and verification status.
4. Do not delete, rename, or reorganize project assets during inventory unless explicitly approved.
5. After each completed domain, update `PROJECT_REGISTRY.md`, `DEVELOPMENT_STATUS.md`, the relevant audit log, and this handoff as appropriate.
6. When the inventory is complete, provide a concise cleanup/standardization plan for approval before making structural changes.
7. Only after approval and inventory completion, return to Hex Map Editor completion work.

## Next-chat instruction
Start by reading this file, then read only the latest `PROJECT_REGISTRY.md`, `DEVELOPMENT_STATUS.md`, and the most recent audit record on `main`. Continue the remaining inventory from the recorded checkpoint. Do not ask the user to repeat already recorded decisions.
