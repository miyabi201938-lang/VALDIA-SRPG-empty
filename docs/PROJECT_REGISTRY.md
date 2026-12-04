# プロジェクト／リポジトリ台帳

更新日：2026-12-04

## 1. リポジトリの区分

| リポジトリ | 状態 | 用途・扱い |
|---|---|---|
| `miyabi201938-lang/VALDIA-SRPG-empty` | 現行・唯一の作業先 | 日常開発・資料・素材。原則 `main` |
| `miyabi201938-lang/VALDIA-SRPG-empty` の `baseline/test` | 保全 | 2026-12-02移行時点のスナップショット。通常変更しない |
| `miyabi201938-lang/mira-srpg-test` | archived | 移行元・履歴保全。読み書きしない |
| `miyabi201938-lang/mira-srpg-public` | 現行一覧では未確認 | 過去のルールでは本番公開版。明示許可なしに変更しない |
| `miyabi201938-lang/mira-srpg` | archived / private | 旧開発履歴。変更しない |
| `miyabi201938-lang/mira-srpg-archive` | archived | 旧アーカイブ。変更しない |

この台帳のリポジトリ状態は、2026-12-04に接続済みGitHubリポジトリ一覧と現行リポジトリの情報から確認した範囲。見つからなかったリポジトリを削除済みと断定しない。

## 2. 現行リポジトリ内の開発分野と主要入口

| 分野 | 入口・原本（必要な作業時だけ読む） |
|---|---|
| 全体管理 | `START_HERE.md`、`DEVELOPMENT_STATUS.md`、`docs/DEVELOPMENT_MANAGEMENT.md` |
| ゲーム本体 | `index.html`、`game.js`、`images.js`、`style.css`、`audio-manager.js` |
| ヘックスマップエディタ | `tools/hex-map-editor/README.md`、`tools/hex-map-editor/index.html` |
| 共通地形マスター | `maps/terrain/HEX_TERRAIN_MASTER.md`、`maps/terrain/masters/`、`field-map-masters/hex-master.md` |
| ステージマップ | `stages/README.md`、対象ステージの `map.md` と `settings.md` |
| キャラクター | `character-settings.txt`、`characters/`、`MIRA_ANIMATION_SPEC.md`、`MIRA_FIELD_UNIT_GUIDELINES.md` |
| オープニングMV | `OPENING_MV_PLAN.md`、`opening-mv/README.md`、対象シーンのREADME・フレーム |
| 世界設定 | `world.md` |
| 音楽・効果音 | `music/`、`se/`、`audio-manager.js`、対象画面の再生制御 |
| トラブルシューティング | `docs/troubleshooting.md`、`docs/CHATGPT_CONTINUITY_AND_STORAGE_DIAGNOSIS.md` |

上記は入口候補。作業開始時に対象の実ファイルと最新状態を取得し、索引にない新規資料を見つけたら索引を更新する。

## 3. 共通マスター画像庫について
- 現在確認できた共通マスター一覧：`maps/terrain/masters/library.json`。
- 2026-12-04のGitHub一覧でファイルサイズ約7.5MBを確認。
- エディタREADMEではGitHub公開マスターの読み込みとIndexedDBへのローカル反映を説明している。一方、エディタからGitHubへ直接アップロードする認証機能は未実装と記載されている。
- このファイルを毎回読み込まない。マスター管理作業時に必要な項目・画像だけを調べる。
- PC／スマホでの実機同期やGitHubへの自動保存は、動作確認済みと決めつけず、専用タスクとして検証する。

## 4. 追加棚卸しが必要な項目
- 各分野のREADME・仕様書・進捗ファイルの正本を確定する。
- MV各シーン、キャラクター、地形、ステージの全資料を索引と照合する。
- 旧ルールの重複・矛盾を確認し、履歴を保ったまま現行参照先を明示する。
- 共有画像庫のデータ形式・マスターID・画像格納先・バックアップ手順を確認する。
- PC／スマホ双方の作業手順と確認項目を明文化する。
