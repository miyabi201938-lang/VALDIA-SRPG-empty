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

## 4. ヘックスマップエディタのPC／スマホ運用（README照合済み）

- PC・スマホとも同じGitHub Pagesのエディタを開き、起動時に共通の `maps/terrain/masters/library.json` を取得する。
- 取得したマスターと登録タイルは、それぞれの端末・ブラウザのIndexedDBに保存される。**公開マスターを両端末で読むことはできるが、片方で行った編集がもう片方へ自動同期されるわけではない。**
- 別端末へローカル登録を移す場合は、マスター一覧JSONを書き出して移行先ブラウザで読み込む。マスター一覧JSONには画像データも含まれる。マップJSONはセルごとの地形IDのみで、画像は含まない。
- 正式に共通公開する場合は、PNG本体とマスター定義をリポジトリへ別途保存する。エディタからGitHubへ直接書き込む認証機能は未実装。
- 実機（特にiPhone Safari）の操作・保存・読込は未検証。READMEに記載された仕様と実機確認結果を混同しない。

## 5. 追加棚卸しが必要な項目
- 各分野のREADME・仕様書・進捗ファイルの正本を確定する。
- MV各シーン、キャラクター、地形、ステージの全資料を索引と照合する。
- 旧ルールの重複・矛盾を確認し、履歴を保ったまま現行参照先を明示する。
- 共有画像庫のデータ形式・マスターID・画像格納先・バックアップ手順を確認する。
- PC／スマホ双方の作業手順と確認項目を明文化する。

## 6. 分野別の作業開始時に読む資料（初期版）

作業開始時は共通入口を読んだ後、該当する行の資料だけを追加取得する。以下の一覧はGitツリー上の存在を確認したパスを中心に作成。各資料の記載が食い違う場合は、勝手に統合せず差異を記録して確認する。

### ゲーム本体・画面・音声制御
1. `WORKSPACE_RULES.md` の現行保全ルール
2. `DEVELOPMENT_PROGRESS.md` の該当機能の履歴範囲（必要時のみ）
3. `index.html` または `title-preview.html` の対象画面
4. 関連する `game.js`／`audio-manager.js`／`images.js`／`style.css` の必要範囲
5. 画面が参照する素材だけ

### ヘックスマップエディタ
1. `tools/hex-map-editor/README.md`
2. `maps/terrain/HEX_MAP_EDITOR_PLAN.md`
3. `maps/terrain/HEX_MAP_EDITOR_PHASE0_AUDIT.md`
4. 対象の `tools/hex-map-editor/index.html` または関連ファイル
5. マスター読込・書出し作業時だけ `maps/terrain/masters/library.json` の必要部分

### 地形・オブジェクトマスター
1. `maps/terrain/HEX_DRAWING_WORKFLOW.md`
2. `maps/terrain/HEX_TERRAIN_MASTER.md`
3. `field-map-masters/hex-master.md`
4. 対象カテゴリの `README.md`／`progress.md` と対象画像
5. `maps/terrain/HEX_SIZE_VALIDATION.md` と該当QA画像（寸法・接続検証時）

### ステージマップ
1. `stages/README.md`
2. 対象ステージの `settings.md` と `map.md`
3. 対象ステージの地形分類・配置・フットプリント・QA資料
4. 使用する地形マスターの仕様と実画像

### キャラクター・アニメーション
1. `character-settings.txt`
2. `characters/README.md` と対象キャラクターの `README.md`
3. 対象に応じて `MIRA_ANIMATION_SPEC.md`、`MIRA_FIELD_UNIT_GUIDELINES.md`、人物別ガイド
4. 指定されたマスター画像・編集元画像・該当フレーム

### オープニングMV
1. `OPENING_MV_PLAN.md`
2. `opening-mv/README.md`
3. 対象シーンの `README.md` と存在する場合は `SCENE_PROGRESS.md`
4. 共通シーン定義 `opening-mv/scenes.js`、共通再生制御 `opening-mv-player.js`、対象シーンの実画像・プレビュー・README
5. シーン固有の `player.js`／`SCENE_PROGRESS.md` が存在する場合はそれも読む（例：`opening-mv/03_archer_volley/`）。全シーンに同名ファイルがあるとは限らない
6. BGM／SEを変更する場合だけ対象音源と再生制御コード

### 音楽・効果音
1. `music/README.md` または `se/README.md`
2. `audio-manager.js`
3. 対象画面のBGM／SE呼び出し箇所と対象音源
4. ルート直下と各音楽フォルダの重複は、参照先を調べるまで削除・移動しない

### 世界設定・資料
1. `world.md`
2. 人物関係に関わる場合は `character-settings.txt`
3. 対象テーマに関連する既存の年表・国家・地理等の原本
4. 設定矛盾は勝手に修正せず、差異と未決事項を提示する

## 7. 実ファイル照合メモ（2026-12-04・main）
- 台帳の分野別入口として列挙した主要パスは、最新mainのGit treeで実在を確認した（ゲーム本体、ヘックスマップエディタ、地形マスター、ステージ、キャラクター、MV、音楽・SE、世界設定、トラブルシューティング）。
- `opening-mv/scenes.js` と `opening-mv-player.js` は共通ファイルとして存在。`opening-mv/03_archer_volley/SCENE_PROGRESS.md` と同シーンの `player.js` も存在する。一方、MV4フォルダには `README.md` はあるが `SCENE_PROGRESS.md` は確認できない。シーンごとに資料構成が異なるため、存在を確認してから読む。
- `field-map-masters/forest/progress.md` は `field-map-masters/forest/` 内のファイル。`progress.md` というルート直下ファイルを意味しない。同様に `settings.md`／`map.md` は対象ステージフォルダ内のファイルを指す。
- 台帳は入口候補の一覧であり、分野内の全素材・全進捗ファイルの完全な棚卸しは未完了。

## 8. 棚卸しで見つかった要注意事項（未解決）
- ヘックス画像方式：`maps/terrain/HEX_DRAWING_WORKFLOW.md` はRGB・全画素不透明を現行方式として強く指定。一方、`field-map-masters/hex-master.md`、`maps/terrain/HEX_TERRAIN_MASTER.md` 等にRGBA透過の旧記述が残る。Phase 0監査も文書不一致を記録している。管理整備中に正本・旧記録の区分を明確化し、勝手に仕様を変更しない。
- エディタ保存：READMEではGitHubの公開マスター一覧を起動時に読み込み、各ブラウザのIndexedDBへ反映すると説明。一方、エディタからGitHubへ直接アップロードする機能は未実装。したがってPCとスマホで同じ公開マスターを読み込めることと、両端末の編集内容が自動同期することは別であり、後者は未実装／未確認として扱う。
- MV3：`opening-mv/03_archer_volley/SCENE_PROGRESS.md` にはFrame 1〜4とアニメGIFが未作成と記載される一方、プレビュー演出の調整履歴もある。進捗文章と実ファイルの存在を別々に照合する。
- 音楽：`music/README.md` はルート直下にも同名音源があると記載。参照箇所を調査するまで重複ファイルを削除・移動しない。
- 第1章ステージ：`stages/stage-01-night-forest-ambush/` に設定・マップ・地形分類・配置・QA草案が複数存在。正式確定済みと草案を分けて読む。

## 9. 棚卸しの完了基準
- すべての開発分野について、正本・補助資料・履歴・素材の所在が明確。
- 存在しないリンクや古い参照先が、現行の作業開始案内に残っていない。
- 仕様の矛盾は削除で隠さず、正本・旧記録・未解決の区分を明記。
- 作業開始時に読む資料は、その作業に必要な最小セットになっている。
