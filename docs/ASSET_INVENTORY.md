# 全開発資料・資産棚卸し（初回）

更新日：2026-12-04
対象：`main` ブランチのGit tree（recursive、240 entries（ディレクトリを含む。truncated=false））

## 1. リポジトリ全体の構成

| 分野 | 主なパス | 主な内容 |
|---|---|---|
| 全体管理 | ルート、`docs/` | 入口、進捗、ルール、移行・トラブル記録 |
| ゲーム本体 | `index.html`、`game.js`、`images.js`、`style.css` | SRPG本体 |
| タイトル・画面 | `title-preview.html`、`animation-test.html`、`assets/title-screen/` | タイトル表示・演出確認 |
| 地図・地形 | `maps/`、`field-map-masters/` | 地形仕様、マスター、参照素材、領域レイヤー |
| ヘックスマップエディタ | `tools/hex-map-editor/` | エディタ本体・README |
| ステージ | `stages/` | ステージ共通資料、第1ステージの設定・地形・配置・QA |
| キャラクター | `characters/`、`character-settings.txt` | 人物別資料、立ち絵・戦闘・フィールド仕様 |
| MV | `opening-mv/`、`OPENING_MV_PLAN.md` | 9シーンのREADME、進捗、フレーム素材 |
| 音楽・効果音 | `music/`、`se/`、`audio-manager.js` | 音源・管理仕様・再生制御 |
| 世界設定 | `world.md`、国家画像等 | 大陸・国家・世界設定 |
| 保全・移行 | `archive/`、`backups/`、`MIGRATION_HISTORY.md` | 旧資産・バックアップ・移行記録 |

## 2. ルート直下の管理文書・大きな資料

| ファイル | サイズ | 扱い |
|---|---:|---|
| `DEVELOPMENT_PROGRESS.md` | 268,777 bytes | 詳細履歴。全文を毎回読まない |
| `TITLE_SCREEN_TEST_PROGRESS.md` | 50,034 bytes | タイトル演出の履歴。該当作業時のみ |
| `character-settings.txt` | 94,484 bytes | キャラクター設定の原本候補。必要な人物・節のみ読む |
| `world.md` | 49,327 bytes | 世界設定の原本候補。設定作業時のみ |
| `maps/terrain/HEX_DRAWING_WORKFLOW.md` | 28,447 bytes | 地形制作ワークフロー |
| `maps/terrain/HEX_MAP_EDITOR_PLAN.md` | 39,897 bytes | エディタ計画・設計 |
| `maps/terrain/masters/library.json` | 7,537,249 bytes | 大容量マスター。必要時のみ読む |

## 3. 重複・要確認事項

1. ルートに `README.md`、`README (1).md`、`README (2).md` が共存。内容・由来・参照関係を確認して正本を決める。現時点では削除しない。
2. ルートに音源ファイルが複数あり、`music/` にも管理資料がある。実際の参照先と重複を確認するまで移動・削除しない。
3. `archive/` と `backups/` の保全対象を明確にする。内容を見ずに統合・削除しない。
4. MV3は `README.md` と `SCENE_PROGRESS.md` の説明を、実際のフレーム・プレビュー・プレイヤー実装と照合する。
5. 第1ステージの複数ファイルには draft／plan／QA が混在。採用済み設定と検討中の草案を区別する。
6. キャラクター資料には人物別READMEとMira専用ガイドがある。人物共通ルールとMira固有設定を混ぜない。
7. `README (1).md` と `README (2).md` は内容未確認。重複と決めつけず、次の棚卸しで比較する。

## 4. この棚卸しで確認できたこと／未確認のこと

追加確認（2026-12-04）：最新mainのrecursive Git treeは240エントリ（ディレクトリを含む、truncated=false）。初回記録の183ファイルという数値は更新が必要なため、ファイル数（blobのみ）とディレクトリエントリ数を分けて管理する。

確認できたこと：
- GitHub mainのツリーを再帰取得し、183ファイルを確認。API応答はtruncated=false。
- 開発分野ごとのディレクトリと、大容量ファイルの存在・サイズを確認。
- ルートのREADME複数存在、ルート音源とmusicフォルダの併存を確認。

未確認：
- 各ファイルの本文にある仕様の正本・旧版・草案の区分。
- 画像・音源の実体とコードからの参照関係。
- PC／スマホ実機での同期・編集・保存の動作。
- archive／backups内の保全範囲。
- README重複ファイルの由来と参照状況。

## 5. 次の棚卸し順

1. README群とルートの進捗・ルール文書の優先順位を確定。
2. ヘックスマップエディタ／地形マスターの仕様矛盾を整理。
3. 画像庫のデータ構造・PC／スマホの読込／保存仕様を確認。
4. 音源ファイルの重複とコード参照を調査。
5. MV各シーン・キャラクター・ステージの原本と進捗を照合。
6. 全体索引・分野別読込表を確定し、管理方式の完成判定へ進む。

※この文書は初回棚卸し。正式仕様を決める文書ではなく、確認済みの構成と未解決事項を記録する。
