# Forest Terrain Work Progress

Updated: 2026-11-30

## Current workflow — single tile, exact game hex first (supersedes older 7-hex workflow)
- **The official game hex shape must be established before drawing. Do not let image generation invent the tile outline or proportions.**
- Start from a fixed 560×440 px transparent canvas. Create/use an exact mask for the game hex polygon at 10× scale: (140,0), (420,0), (560,220), (420,440), (140,440), (0,220). Outside the polygon must be fully transparent.
- Draw/design the forest within this pre-established shape. Forest art must not define or distort the hex boundary. Tree canopies, branches, trunks, and objects must not be unintentionally cut off; edge vegetation must support tile connections.
- Work one independent hex at a time. Do not use the former continuous 7-hex canvas as the active workflow. The old 7-hex approach is historical only and superseded.
- After the tile is ready, arrange it using exact game spacing: horizontal pitch 420 px, vertical pitch 440 px, odd-column vertical offset 220 px. Run a 5×5 repeat QA and inspect edge seams/repetition. A gap or broken seam means fail.
- No baked hex outline/border in final terrain master. The polygon is a transparent mask boundary, not a visible stroke.

## Geometry reference (game CSS; use before image creation)
- Hex base: 56×44 px; production canvas at 10× scale: 560×440 px
- Horizontal pitch: 42 px base / 420 px at 10×
- Vertical pitch: 44 px base / 440 px at 10×
- Odd columns offset vertically: 22 px base / 220 px at 10×
- Exact 10× polygon: (140,0), (420,0), (560,220), (420,440), (140,440), (0,220)

## Current status
- 2026-11-30 dense forest interim PNG and 5×5 repeat test were made. QA failed due visible hex edge gaps. Neither file is approved or a master. PNGs are chat deliverables only, not uploaded to GitHub.
- Existing forest-7hex-base.png and the old 7-hex method remain preserved as historical/reference material, not active workflow.
- Prior candidates repeated noticeably and had poor seam continuity; rejected.

## Next task
1. Use the exact polygon mask and canvas before drawing any forest.
2. Rework edge vegetation so each tile's six edges can meet without visible gaps.
3. Inspect the single tile for cut-off trees/branches and exact boundary.
4. Rebuild a 5×5 test with correct game placement and inspect all seams and repeat patterns.
5. Only after user visual approval and QA pass, mark it master and upload the PNG.

## Approval rule
No tile is final until exact game-hex mask, transparency, seam test, and user approval are verified.

## 2026-12-02：正しい test ブランチで浅い森を再開
- 作業対象を `miyabi201938-lang/mira-srpg-test` の `test` ブランチに固定。main/public の仕様を混ぜない。
- `field-map-masters/hex-master.md`、`field-map-masters/forest/README.md`、本 progress、`maps/terrain/HEX_TERRAIN_MASTER.md`、`style.css` を test ブランチで再確認。
- 正式仕様：560×440px、RGBA、ヘックス外側は完全透過。正規flat-top頂点(140,0),(420,0),(560,220),(420,440),(140,440),(0,220)。画像生成に形状・比率を決めさせず、正規マスクを先に固定。ピッチ420×440、奇数列220px下。輪郭線なし。
- 今回、浅い森の新規画像を生成し、保存形式候補を作ったが、生成されたヘックス輪郭と正規マスクの差により外周に不自然な補間／縁の乱れが発生。5×5の境界も正常とは判定できないため、**今回の加工PNGは正式マスターとして採用しない**。
- 以前の別ブランチ main で追加した不透明背景方式は test ブランチの正式ルールではない。test ブランチの透明外側方式を優先する。
- ユーザー確定ルール：サンプルだけで提出せず、各回必ず保存用マスター形式PNGまで作成する。ただし正規形状・透明度・外周品質の検査に不合格なら、未完成／不合格を明記し、正式マスターと偽らない。
- 次の制作は、生成画像の輪郭を変形して合わせるのではなく、正規560×440キャンバスと透明マスクを最初に用意し、そのガイド内で草木・岩を描画・配置する方法に変更する。特に外周の草木が切れないよう内側に余裕を設ける。


## 2026-12-02：浅い森・マスター形式PNG v1（testブランチ、確認待ち）
- 正しい作業先 `miyabi201938-lang/mira-srpg-test` の `test` ブランチで、正規仕様を再確認。hex-master / forest README / progress / HEX_TERRAIN_MASTER / style.css の間で寸法・形状・透明方式に矛盾なし。
- 正規仕様：560×440px RGBA、外側完全透過。頂点(140,0),(420,0),(560,220),(420,440),(140,440),(0,220)。ゲームCSSは56×44pxに同じflat-top polygon、配置ピッチ420×440、奇数列220px下。枠線なし。
- 今回はユーザーが好んだ浅い森の構図（3本の木、草地、土の小道、花、苔岩）を使い、保存用マスター形式PNGを作成。ファイル：`shallow_forest_master_test_branch_560x440.png`。白背景プレビューと5×5配置画像・境界QA画像も作成。
- 保存用PNGは560×440px、RGBA、alpha範囲0–255。正規ポリゴン外は完全透過。確認用プレビューのみ白背景。
- 5×5配置は正規ピッチで作成済み。ただし同一タイルの反復が明確なため、反復感・接続品質のQAは未合格／確認待ち。正式採用ではない。
- PNG本体はチャット納品。現行GitHub接続でバイナリ画像アップロード機能を確認できていないため、GitHubへのPNG本体登録は未実施。進捗記録のみtestブランチに反映。
- 次回は単独タイルのユーザー確認を優先し、承認後に反復を減らす派生タイル／接続バリエーションを検討する。承認済み構図を勝手に変更しない。


## 現行仕様に関する重要な注記（2026-12-04）
この進捗ファイル内のRGBA・ヘックス外完全透過、`mira-srpg-test/test` を作業先とする記述は、旧リポジトリ／旧ブランチでの履歴であり、現行作業指示ではない。2026-12-03にユーザー承認済みの現行地形マスター方式は560×440px・RGB・全画素不透明。四隅も地面テクスチャで満たし、ヘックス表示形状はゲーム／エディタ側でクリップする。最新の正本は `maps/terrain/HEX_DRAWING_WORKFLOW.md`。過去の記録は削除・改変せず保持する。
