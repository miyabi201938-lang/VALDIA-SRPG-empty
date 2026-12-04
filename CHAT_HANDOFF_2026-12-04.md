# Chat Handoff — 2026-12-04

## Purpose
棚卸しを継続し、新しいチャットで大量の会話・ファイルを再読込せず再開するための短い入口。

## Current operating mode
- 開発管理方式の統一と資産棚卸しを継続する。
- 棚卸し完了・管理方式の確認までは通常のゲーム／ヘックスマップエディタ開発を再開しない。
- 原本・素材の削除、移動、改名、上書きは禁止。参照関係を確認してユーザー承認を得てから判断する。
- 巨大な `DEVELOPMENT_PROGRESS.md` と `maps/terrain/masters/library.json` は毎回全文を読まない。

## Confirmed source of truth
- Repository: `miyabi201938-lang/VALDIA-SRPG-empty`
- Branch: `main`
- Session entry: `START_HERE.md`
- Current state: `DEVELOPMENT_STATUS.md`
- Registry: `docs/PROJECT_REGISTRY.md`（ルート直下ではない）
- Asset inventory: `docs/ASSET_INVENTORY.md`
- Management procedure: `docs/DEVELOPMENT_MANAGEMENT.md`
- Latest additional audit: `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md`

## Completed / verified so far
- 240 tree entries (directories included; truncated=false) were inventoried.
- All 84 Markdown files were reviewed for Markdown relative links; 41 extracted relative links resolved in the tree. This does not validate runtime URLs or JavaScript-generated paths.
- Main entry areas and the first-pass directories for maps, terrain, stages, characters, MV, music/SE were reviewed.
- Old territory-map workflow is not present in current main; README history was marked as unverified legacy. Do not present it as runnable.
- Terrain master image choice was confirmed by user on 2026-12-03: RGB, fully opaque tile image; clipping and outline are handled separately. Old RGBA notes are history, not current direction.
- Hex editor README says public master library can be loaded by each device, but IndexedDB edits are local per browser; no automatic cross-device sync or direct GitHub upload feature is verified.
- Latest extra audit checked `audio-manager.js`, music/SE READMEs, map and flag READMEs. Audio manager provides shared BGM/SE registration and mute controls; actual audio asset call sites and duplicate MP3 usage remain unverified.

## Important unresolved work
1. Inspect HTML/JS references to `audio-manager.js`, BGM files, and pencil SE; determine which same-named root/music MP3 is actually used. Do not delete either.
2. Verify whether `se/pencil-writing.mp3` exists and where it is loaded/played.
3. Trace duplicate master map image references and usage before classifying copies.
4. Continue code-to-asset reference checks for other domains; distinguish present files from adopted/implemented assets.
5. Complete PC and iPhone Safari verification instructions and mark actual tests as unverified until performed.
6. Finish inventory, then present a cleanup/standardization proposal for user approval.

## Next chat startup
Read only:
1. `START_HERE.md`
2. `DEVELOPMENT_STATUS.md`
3. `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md`

Then continue item 1 above. Read `docs/PROJECT_REGISTRY.md` only if additional paths are needed. Do not re-run the completed 240-entry or 84-Markdown audit, and do not ask the user to repeat known decisions.
