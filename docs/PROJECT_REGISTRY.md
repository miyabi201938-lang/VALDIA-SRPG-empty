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

## 3. 共通マスター画像庫・軽量読み込み

- 現行の起動用一覧は `maps/terrain/masters/library-index.json`（version 3、external-png、メタデータのみ）。
- 画像本体は `maps/terrain/masters/ground/` と `objects/` の個別PNG。indexの `image` 相対パスから参照する。
- 旧 `maps/terrain/masters/library.json`（約7.5MB、画像Base64を含む）は互換・保全用として保持。通常起動時には取得しない。通常の進捗確認で全文を開かない。
- 現行indexは5件（地面1件、オブジェクト4件）。登録済み5件のPNGは旧JSON内Base64と完全一致を確認済み。
- 新規マスターの登録先は `maps/terrain/masters/incoming/ground/` または `incoming/objects/`。PNGと同名のmetadata JSONを一緒に追加する。
- GitHub Actions `.github/workflows/hex-master-pipeline.yml` が登録を検査し、画素を変えないPNG最適化を試し、公開用PNGと `library-index.json` を更新する。incoming内の原本は保持する。
- 自動処理の正本スクリプトは `tools/hex-map-editor/scripts/build_library_index.py`、登録手順は `maps/terrain/masters/incoming/README.md`、設計は `docs/HEX_MASTER_LIGHTWEIGHT_PIPELINE.md`。
- Actions成功後にbotが生成物をmainへコミットする。GitHub Actionsの実行・書込権限、Pages反映、PC／iPhone実機表示はそれぞれ別途確認する。
- エディタからGitHubへ直接アップロードする認証機能はない。登録はGitHubリポジトリへのPNG＋metadata追加を入口とする。

## 4. ヘックスマップエディタのPC／スマホ運用

### 共通マスターの読み込み
- PC・iPhoneとも同じGitHub Pagesのエディタを開く。
- エディタは軽量indexを先に取得し、PNG本体は必要になった時に個別ロードする。
- GitHub取得に失敗した場合は、そのブラウザのIndexedDBに保存済みのマスターをfallbackとして利用する。
- GitHubで新しいマスターが登録されても、Pagesへの反映後にブラウザを再読み込みして取得する。既存IDのローカルリモート登録は同じIDで更新される。
- IndexedDBは端末・ブラウザごとに独立している。PCで追加したローカル素材やマップ編集がiPhoneへ自動同期されるわけではない。

### PC
1. GitHub PagesのエディタをChrome／Edge等で開き、共通マスターの読み込みを待つ。
2. マップ編集後はマップJSONを保存する。
3. ローカル登録マスターを別PC・ブラウザへ移す場合は、マスター一覧JSON（画像データを含む）を書き出し、移行先で読み込む。
4. ブラウザデータの消去・プロファイル変更前に、マスター一覧JSONと必要なマップJSONを別途バックアップする。

### iPhone Safari
1. Safariで同じGitHub Pagesのエディタを開き、初回は通信が安定した状態で共通マスターを読み込む。
2. 地面・オブジェクトのパレット表示を切り替え、画像が必要時に読み込まれることを確認する。
3. マップJSON／マスター一覧JSONを書き出した場合は、ファイルアプリ等へ保存したことを確認する。読み込み時はファイル選択から対象JSONを指定する。
4. SafariのWebサイトデータ消去、プライベートブラウズ、端末変更の前にJSONバックアップを確保する。
5. iPhone Safariの実機QA（タップ、ダブルタップ、パン、ズーム、Undo／Redo、保存／読込、再起動後のIndexedDB保持）は、仕様記載と区別して実施結果を記録する。

### データ移行の区別
- マップJSON：盤面サイズ・セル地形ID・オブジェクト配置等。画像本体は含まない。
- マスター一覧JSON：マスター定義と画像データを含む。ローカル独自マスターの移行・バックアップ用。
- GitHub共通マスター：indexと個別PNGをPages経由で各端末が取得する。端末間でローカル編集データを同期する機能ではない。
- PC／iPhoneの実機QAとGitHub Pagesの反映確認が済むまでは、端末間移行完了とは扱わない。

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

## 8. 分野別ディレクトリ棚卸しメモ（2026-12-04・main）

### 地図・領土レイヤー
- `maps/README.md` は世界地図・国旗・領土レイヤーの案内。ミルディア領土レイヤーが未制作であることを明記しており、ファイル不在は現時点で欠落扱いしない。
- `maps/reference_assets/` はマスター地図と国旗を保管。`maps/territory_layers/` は各国PNGレイヤーとプレビューを保管。
- `maps/reference_assets/flags/README.md` と `maps/territory_layers/README.md` は、存在未確認の `.github/workflows/composite-territory-map.yml` とArtifactを現行機能のように書いた旧記述を含む。territory_layers側READMEには2026-12-04の未確認注記があるが、flags側READMEにも同様の注記が必要。素材は変更しない。
- `maps/map_effect_assets/README.md` は `cities/` 等のカテゴリ構成を案内するが、現行treeではREADMEのみでカテゴリ内ファイルは確認できない。将来の保管構想として扱い、実装済み素材庫と誤認しない。

### フィールド地形・ステージ
- `field-map-masters/forest/README.md` と `progress.md` は560×440px・RGBA・ヘックス外完全透過を指定。`maps/terrain/HEX_DRAWING_WORKFLOW.md` のRGB・全画素不透明方式と衝突する。旧testブランチ由来の履歴記述も残るため、正本を決めるまでは制作を再開せず、仕様差として保留する。
- 森林進捗には旧リポジトリ `mira-srpg-test/test` を作業先とする記述が複数残る。これは現行 `VALDIA-SRPG-empty/main` の作業指示として使わない。履歴として保全する。
- `stages/README.md` は第1章を初期構想・未確定と説明。`map.md` と `settings.md` に複数の案・更新履歴があり、22×16、敵配置、地形効果等は未確定。SVG・JSON・QA資料も存在するが、正式マップ・実装データとして確定扱いしない。

### キャラクター
- `characters/README.md` は正式設定の参照元を `character-settings.txt` とし、戦闘用とフィールド用を別管理。
- ミラの各READMEはデザイン・素材の扱いを説明する。`characters/mira/battle/README.md` は参照用PNG原画像がチャット添付のみで、GitHub本体アップロード未完了と明記。READMEの記述だけで画像本体が存在すると判断しない。
- `personality_reference/` は人物表現の参考画像・制作ルールで、戦闘・フィールド用マスターそのものとは区別する。

### オープニングMV
- `opening-mv/README.md` は9シーンの構成と共通再生系を説明。現行treeにはシーン01〜09の各フォルダが存在するが、画像や進捗ファイルの充実度はシーンごとに異なる。
- シーン01・02・03・04はREADMEやフレーム素材が存在。シーン05〜09は現行treeではREADMEのみで、完成画像素材は確認できない。シーン05は構図再検討・制作未着手とREADMEに記録。
- MV03のREADMEには試写演出の調整履歴がある一方、`SCENE_PROGRESS.md` 冒頭には正式Frame1〜4とGIFが未作成と記載。画像ファイル4点・player.js・preview.htmlの存在と、正式採用・本編実機確認を分けて扱う。
- MV04はREADMEと4枚の画像が存在するが、専用player.js／preview.html／SCENE_PROGRESS.mdは現行treeで確認できない。画像の存在だけで演出・再生完成とは判断しない。

### 音楽・効果音
- `music/README.md` は `music/` 内の音源を案内し、ルート直下にも同名の `Iron & Dust - Instrumental Take 2.mp3` があると記載。両方保持し、ゲーム・MV側の参照を調べるまで重複整理しない。
- `se/` はREADMEと `pencil-writing.mp3` を確認。READMEは保存場所の案内に留まり、再生箇所や採用状態を確定するものではない。

## 9. 棚卸しで見つかった要注意事項（未解決）
- ヘックス画像方式：`maps/terrain/HEX_DRAWING_WORKFLOW.md` はRGB・全画素不透明を現行方式として強く指定。一方、`field-map-masters/hex-master.md`、`maps/terrain/HEX_TERRAIN_MASTER.md` 等にRGBA透過の旧記述が残る。Phase 0監査も文書不一致を記録している。管理整備中に正本・旧記録の区分を明確化し、勝手に仕様を変更しない。
- エディタ保存：READMEではGitHubの公開マスター一覧を起動時に読み込み、各ブラウザのIndexedDBへ反映すると説明。一方、エディタからGitHubへ直接アップロードする機能は未実装。したがってPCとスマホで同じ公開マスターを読み込めることと、両端末の編集内容が自動同期することは別であり、後者は未実装／未確認として扱う。
- MV3：`opening-mv/03_archer_volley/SCENE_PROGRESS.md` にはFrame 1〜4とアニメGIFが未作成と記載される一方、プレビュー演出の調整履歴もある。進捗文章と実ファイルの存在を別々に照合する。
- 音楽：`music/README.md` はルート直下にも同名音源があると記載。参照箇所を調査するまで重複ファイルを削除・移動しない。
- 第1章ステージ：`stages/stage-01-night-forest-ambush/` に設定・マップ・地形分類・配置・QA草案が複数存在。正式確定済みと草案を分けて読む。

## 10. 棚卸しの完了基準
- すべての開発分野について、正本・補助資料・履歴・素材の所在が明確。
- 存在しないリンクや古い参照先が、現行の作業開始案内に残っていない。
- 仕様の矛盾は削除で隠さず、正本・旧記録・未解決の区分を明記。
- 作業開始時に読む資料は、その作業に必要な最小セットになっている。


### 追加訂正：地形画像方式の仕様確定（2026-12-04）
- 地形マスターのRGB不透明／RGBA透過の選択は未解決ではない。2026-12-03にユーザーがRGB・全画素不透明方式を承認済み。
- `field-map-masters/forest/README.md` と `progress.md` には旧RGBA透過方式と旧 `mira-srpg-test/test` の作業指示が残るため、履歴として保全しつつ現行仕様ではない旨を追記する。
- `maps/terrain/HEX_MAP_EDITOR_PHASE0_AUDIT.md` と `HEX_MAP_EDITOR_PLAN.md` にも「方式未確定」とする過去記述が残る。2026-12-04追記で仕様決定と、画像実体・QAの未完了を分離する。
- 現行の地形マスター正本は `maps/terrain/HEX_DRAWING_WORKFLOW.md`。560×440px・RGB・全画素不透明、ヘックス形状はゲーム／エディタ側clip-path、輪郭線は独立レイヤー。オブジェクト用透過PNGは別扱い。
- 仕様選択の確定は、既存PNG全点検や5×5接続QA、実機表示QAの完了を意味しない。


## 11. 2026-12-04 管理整備の完了確認

- 開発入口・短い状況ファイル・共通手順・分野別索引・リポジトリ台帳の役割を確定。
- 分野別の最小読込一覧を、ゲーム本体、エディタ、地形、ステージ、キャラクター、MV、音楽／SE、世界設定について記録。
- 素材の正本／補助／履歴／未確認を区別し、主要な文書とコード参照の静的照合を実施。未確認事項は `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md` と `docs/ASSET_INVENTORY_2026-12-04_SUMMARY.md` に残す。
- 地形のRGB不透明方式を現行正本として明記し、旧RGBA記述は履歴として区分。素材の画素検査・5×5 QAは別の品質確認タスクとして保持。
- PC／iPhoneの保存・移行・確認手順を本台帳とエディタREADMEに記録。実機操作そのものは未実施であり、通常の開発QAとして継続する。
- 2026-12-04、ユーザーが管理整備と軽量化自動化の実装継続を明示承認。管理方式は運用開始可能と判定し、以後は対象作業のQAを行いながら運用する。
- 全バイナリの目視、全画面の実機参照、PC／iPhone実機QA、素材採用判断は完了扱いにしない。これらは各開発分野の品質保証タスクとして個別に管理する。
