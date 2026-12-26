# 開発管理の入口（2026-12-04追加）

- [バトルエディタ v0.4](tools/battle-editor-v04/index.html) ・ [作画工房](tools/battle-editor-v04/motion-studio/index.html) ・ [試写・作画・表情とセリフの操作ガイド](docs/BATTLE_DIRECTOR_2026-12-27.md)

- [START_HERE.md](START_HERE.md) — 全開発共通の最初に読むファイル
- [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) — 短い全体状況と管理整備タスク
- [docs/DEVELOPMENT_MANAGEMENT.md](docs/DEVELOPMENT_MANAGEMENT.md) — 作業開始・必要資料の選択・保存・検証・引き継ぎ
- [docs/PROJECT_REGISTRY.md](docs/PROJECT_REGISTRY.md) — リポジトリ区分と分野別資料の入口
- [docs/HEX_MASTER_LIGHTWEIGHT_PIPELINE.md](docs/HEX_MASTER_LIGHTWEIGHT_PIPELINE.md) — 新規ヘックスマスターの検査・可逆最適化・index自動生成
- [maps/terrain/masters/incoming/README.md](maps/terrain/masters/incoming/README.md) — PNG＋metadataの自動登録手順
- [docs/ASSET_INVENTORY.md](docs/ASSET_INVENTORY.md) — 全183ファイルの初回棚卸し・重複候補・未確認事項
- [docs/README_AND_RULES_AUDIT.md](docs/README_AND_RULES_AUDIT.md) — README分類と現行ルール優先順位の監査結果

通常開発は管理方式の統一完了まで停止。各作業では上記入口から対象資料だけを追加取得し、巨大な進捗記録やマスターJSONを毎回全文読み込みしない。

---

# 『興亡のヴァルディア』資料案内

このファイルをプロジェクトの資料入口とする。既存ファイルは整理のために移動・削除せず、まず分類と参照先を明記する。

## キャラクター画像制作共通ルール
- [CHARACTER_IMAGE_RULES.md](characters/CHARACTER_IMAGE_RULES.md) — 2026-12-11確定。全人物の画像制作前に必読。承認済み原画固定、局所差分、RGBA一致検査、髪色基準、透過PNGと市松確認画像。

## キャラクター設定
- [character-settings.txt](character-settings.txt) — キャラクター統合設定。人物像・関係性・制作指針の参照元。
- `characters/` — キャラクターごとの素材置き場（準備済み）。

## 物語構成
- [序文と結末の構成](docs/STORY_FRAMING.md) — フェリックスの記録と序文の書き換え。最終文言は未確定。

## 世界設定・地図
- [world.md](world.md) — 世界設定。
- `maps/` — マスター地図、地域・国別地図、地図素材の整理先（準備済み）。現在の地図画像はルートに残してある。

## 音楽
- `music/` — BGM・音楽素材の整理先（準備済み）。現在の音楽ファイルはルートに残してある。

## ゲーム本体・実装
- [正式開発方針（正本）](WORKSPACE_RULES.md) — 2026-12-11承認。以下の旧game.js系は保全対象のプロトタイプ。正式ゲームはエディタ出力・共通エンジンを採用し、既存の試作モジュールを検証後に正式パスへ移す。
- [制作環境統合](tools/INTEGRATION.md)・[ステージ共通戦闘](docs/STAGE_EDITOR_PLAN.md)・[戦闘演出](docs/BATTLE_PRESENTATION_PLAN.md)・[武器](docs/WEAPON_SYSTEM_PLAN.md)・[敵AI](docs/ENEMY_AI_PLAN.md) — 正式統合の関連原本。
- [index.html](index.html)
- [game.js](game.js)
- [style.css](style.css)
- [images.js](images.js)

## 既存ファイルについて
この整理作業ではファイルを削除・移動・上書きしていない。後日、参照先を確認しながら必要なファイルを移動する場合も、元データの保全を優先する。
## 作業ルール・保全
- [WORKSPACE_RULES.md](WORKSPACE_RULES.md) — 現行の作業先・ブランチ・リポジトリ保全ルール、作業開始／保存後の必須確認手順、BGM制御・画面遷移・画像確認などの共通ルール。旧リポジトリ指定は履歴として区別し、冒頭および「2026-12-02 新リポジトリ移行後の作業ルール」を現行基準とする。

## 開発進捗・引き継ぎ
- [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) — 開発全体の詳細履歴。通常の開始時には全文を読まず、必要な作業履歴の範囲だけ参照する。現在の状況は [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) を確認する。

- [MIRA_FIELD_UNIT_GUIDELINES.md](MIRA_FIELD_UNIT_GUIDELINES.md) — ミラのフィールド状態、移動、選択、レベルアップ演出の新規確定指針。


## キャラクタービルドエディタ
- [起動する](https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/tools/character-build-editor/) — 5人の能力・クラス・スキル・装備を編集する独立ツール。
- [README](tools/character-build-editor/README.md) — 機能、保存方式、未実装範囲。
- [設計計画](docs/CHARACTER_BUILD_EDITOR_PLAN.md)

## キャラクター育成・ビルド編集

- [CHARACTER_BUILD_EDITOR_PLAN.md](docs/CHARACTER_BUILD_EDITOR_PLAN.md) — 5人部隊の能力成長、兵科、クラスチェンジ、スキル、装備を管理するエディタの設計計画。既存の育成・兵科・クラス・スキル・装備システム指針を基準とする。

## ミラ人物参考資料
- `characters/mira/personality_reference/` — 戦闘・フィールド用に限定しない、日常・表情・髪型・服装・所作など人物像を固める参考画像。採用画像はユーザーがアップロード。


## ミラ人物マスター制作
- [BUST_UP_MASTER_GUIDELINES.md](characters/mira/personality_reference/BUST_UP_MASTER_GUIDELINES.md) — ミラのバストアップ角度別マスター作成手順、1枚ずつ審査するルール、顔・髪・画風の固定基準。


## ミラ正面バストアップ再現設定
- [MIRA_FRONT_BUSTUP_SHORT_PONYTAIL_SETTINGS.md](characters/mira/personality_reference/MIRA_FRONT_BUSTUP_SHORT_PONYTAIL_SETTINGS.md) — ユーザー承認済み短めポニーテール正面バストアップの髪色数値、髪形、顔比率概算、固定要素、透過ルール。


## 共通地形グラフィックマスター
- [HEX_TERRAIN_MASTER.md](maps/terrain/HEX_TERRAIN_MASTER.md) — 複数ステージで再利用する地形ヘックス・オブジェクト素材の分類、画風／透過／寸法基準、制作手順（制作案・未完）。

## ステージMAP（迷わず参照するための直接パス）
- **第1章「ローデンの亡霊」マップ設計案（初期構想・未確定）：** `stages/stage-01-night-forest-ambush/map.md` — 22×16候補の地形骨格・配置・迂回包囲構想を記録した重要な設計資料。テスト専用データではなく、正式マップ制作の基礎資料として保管する。
- **ステージ設定：** `stages/stage-01-night-forest-ambush/settings.md`
- **SVGプレビュー：** `stages/stage-01-night-forest-ambush/map_preview.svg`
- **ステージ一覧：** `stages/README.md`
- GitHub MAP直リンク：https://github.com/miyabi201938-lang/VALDIA-SRPG-empty/blob/main/stages/stage-01-night-forest-ambush/map.md

## 旧棚卸し由来の補助索引（main・2026-11-29時点）

以下は資料の所在を探すための旧一覧を保全したもの。**セッション開始手順ではなく、毎回読む必要もない。** 上部の「開発管理の入口」と `START_HERE.md`／`DEVELOPMENT_STATUS.md` を優先する。`progress.md`、`settings.md`、`map.md` などの短縮表記は、箇条書きで示した親フォルダ内のファイルを指す。
- `DEVELOPMENT_PROGRESS.md`：開発全体の進捗・作業開始ルール
- `PROJECT_INDEX.md`：資料入口／索引
- `world.md`：世界設定本文
- `character-settings.txt`：キャラクター設定本文
- `MIRA_ANIMATION_SPEC.md`：ミラのフィールドアニメーション仕様
- `MIRA_FIELD_UNIT_GUIDELINES.md`：フィールドユニット動作指針
- `maps/README.md`：地図資料の案内
- `maps/terrain/HEX_TERRAIN_MASTER.md`：共通地形ヘックス基準案
- `maps/territory_layers/README.md`：国別領土レイヤー一覧・完成PNG自動合成手順（GitHub Actions）
- `maps/reference_assets/README.md`・`maps/reference_assets/flags/README.md`：マスター地図／国旗の保管案内
- `maps/map_effect_assets/README.md`：地図演出素材の分類
- `field-map-masters/README.md`・`field-map-masters/hex-master.md`：フィールドマスター／ヘックス寸法
- `field-map-masters/forest/README.md`・`progress.md`：森林マスターと作業進捗
- `stages/README.md`・各ステージの `settings.md`／`map.md`：ステージ設定・マップ設計
- `characters/README.md` と各人物フォルダのREADME：キャラクター素材の整理案内
- `characters/mira/reference/README.md`：ミラ公式参考資料案内
- `characters/mira/personality_reference/`：人物マスター作成指針・正面設定・参考画像
- `music/README.md`：音楽素材の案内
- ゲーム本体：`index.html`／`game.js`／`images.js`／`style.css`
- ルート／フォルダ内の画像・音声：各地図、国旗、キャラクター参考画像、BGM等（バイナリ。文字資料として全文読めないものは画像・音声として別途目視／再生確認が必要）

**検索時の約束：** 「ステージMAP」「第1章MAP」と言われたら、まず上記の直接パス `stages/stage-01-night-forest-ambush/map.md` を開く。名前の推測検索から始めない。セッション開始時は `START_HERE.md` → `DEVELOPMENT_STATUS.md` の順に確認し、この索引は対象分野の資料を探すときに使う。`DEVELOPMENT_PROGRESS.md` は必要な範囲だけ参照する。


## オープニングMV・世界情勢導入
- [OPENING_MV_PLAN.md](OPENING_MV_PLAN.md) — 序文後のセピア戦争MV構成、全画面MV枠、タイトル終端、暗転後の世界情勢紹介計画（2026-12-01・構成案）。


## オープニングMV素材フォルダ
- `opening-mv/` — MV各カットの素材保管先。9シーンごとにフォルダ分割。詳細は `opening-mv/README.md`。


## アニメーションテストの作成・保存ルール
- アニメーションテストは原画を保持し、対象シーンの素材フォルダに別ファイルとして保存する（オープニングMVは各シーンフォルダ内）。
- 「アニメーションを作って」と依頼されたら、指定された既存フレームを順番につないでテストアニメーションを作成し、GitHubへコミットする。新規絵や原画の置き換えは無断で行わない。
- 再現手順、フレーム順、速度・ループ設定は対象READMEと DEVELOPMENT_PROGRESS.md に記録。保存完了はGitHub上の生成ファイルを再取得して確認した後に報告する。
- 今回の進軍テストGIF：opening-mv/01_marching/valdia_marching_test.gif。


## 進軍アニメーションの4フレーム制作（固定座標）
- 1枚目をマスターとしてキャンバス・画角・兵士中心座標・頭胴腰・足元・サイズを固定。
- 2〜4枚目は全体位置を動かさず、脚／腕／手／マントの差分だけで歩行を表現。
- 4枚をまとめて作らず、1枚ずつ作成→マスターとの座標／外見チェック→次へ。4枚完成後にGIF化して対象フォルダへ保存。


## ヘックスマップエディタ
- `tools/hex-map-editor/index.html` — 独立ブラウザ版ヘックスマップエディタMVP。
- `tools/hex-map-editor/README.md` — 起動方法、機能、保存方式、未実装範囲。
- [道路・河川共通接続エンジン計画](docs/HEX_TERRAIN_CONNECTION_ENGINE.md) — 正六角形版エディタに統合する6方向ポート、中心線、固定幅、質感マッピング、道路→河川の実装手順とQA基準。
- [ヘックスマップエディタ](tools/hex-map-editor/README.md) — 2026-12-07 正六角形正式版の座標仕様・マップJSON version 3・旧版移行方針。
- 公開予定URL： https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/tools/hex-map-editor/

## ChatGPTの会話継続・保存容量の調査
- [docs/CHATGPT_CONTINUITY_AND_STORAGE_DIAGNOSIS.md](docs/CHATGPT_CONTINUITY_AND_STORAGE_DIAGNOSIS.md) — 2026-12-04調査。ファイルライブラリ容量と会話コンテキスト上限の違い、スクリーンショットで確認できた事実、再開時の省容量手順、未確認事項。


## ヘックスマスター軽量登録自動化
- 登録先：maps/terrain/masters/incoming/ground/ と incoming/objects/。
- 実行：.github/workflows/hex-master-pipeline.yml。
- 検査・index生成：tools/hex-map-editor/scripts/build_library_index.py。
- 正本PNGはincoming内に保持し、公開用PNGとlibrary-index.jsonを生成する。

## 共通地形効果・兵種別拡張
- `maps/terrain/TERRAIN_RULES_SPEC.md` — 共通地形効果、兵種別移動クラス、第1章の仮数値、未決事項、今後の実装順を統合した仕様案。
- `maps/terrain/HEX_TERRAIN_MASTER.md` — 地形画像・分類の制作基準。
- `maps/terrain/HEX_MAP_EDITOR_PLAN.md` — 地形属性レイヤーとエディタ拡張計画。
- `stages/stage-01-night-forest-ambush/settings.md` — 第1章固有の移動力・地形コスト仮案。


## game.js 地形効果接続前監査
- `docs/GAME_JS_TERRAIN_INTEGRATION_AUDIT_2026-12-04.md` — 現行game.jsの盤面・移動探索・敵AI・攻撃／戦闘式・ZOC・セーブ構造と地形効果仕様の差分、実装順、未決事項。


## 端末画像・GitHub共通画像庫の重複監査
- [画像重複監査ツール](https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/tools/asset-duplicate-audit/) — 端末内で選択した画像とGitHub登録済み共通画像をSHA-256で照合する読み取り専用ツール。
- `tools/asset-duplicate-audit/README.md` — 照合範囲、判定ルール、安全性、制限。
- 照合対象：`maps/terrain/masters/library-index.json` と `assets/character-library/hash-audit.json`。リポジトリ全画像の網羅照合ではない。


## キャラクター画像の登録準備・重複監査
- `tools/asset-duplicate-audit/` — SHA-256重複監査、未登録画像の登録ZIP作成。
- `tools/asset-duplicate-audit/scripts/register_character_assets.py` — 登録manifestと画像本体の実測SHA-256／サイズ／ID／保存先を検証し、キャラクター画像監査へ追記。
- `.github/workflows/character-asset-registration.yml` — キャラクター画像とmanifestのpush後に検証・監査登録。
- ZIP作成だけではGitHubへアップロードされない。解凍した画像とmanifestを同一コミットでmainへ追加する。

## オブジェクト制作工房
- [国家別建築・オブジェクト制作指針](docs/NATIONAL_ARCHITECTURE_OBJECT_GUIDE.md) — 6か国の建築様式、ミルディアと帝国の連続性、画像制作・状態差分・登録前確認。
- [量産マニュアル](tools/object-asset-editor/README.md) — 透過PNG、2フレーム、正六角形とのサイズ比較、縮小、端末マスターパレット直接追加。制作画面：`tools/object-asset-editor/index.html`。


## 戦闘演出エンジン・エディタ
- [開発手順・データ仕様](docs/BATTLE_PRESENTATION_PLAN.md) — 左味方・右敵、地形背景、リアル等身、戦闘計算と演出の分離。独立試作先 `workbench/battle-presentation/`（v0.1・未採用）。[操作説明・テスト](workbench/battle-presentation/README.md)。

- [戦闘演出エディタ v0.2](tools/battle-presentation-editor/README.md) — 総合開発ツール TOOL 10、左右別背景と斜め分割、正式作業パス `tools/battle-presentation-editor/`。ゲーム未接続、旧workbench v0.1保全。

- [キャラクター戦闘モーション管理 v0.1](tools/character-graphics-editor/README.md) — キャラクター工房内のモーション登録、個別フレーム時間・命中マーカー・画像ID、端末保存とJSON。モデル `tools/character-graphics-editor/motion-model.js`、パネル `motion-panel.js`。ゲーム未接続。

- [武器共通モーションエンジン v0.1](workbench/weapon-motion/README.md) — 画像なし比較試作、武器テンプレート・個別フレーム時間・発射/命中同期、未採用。

- [共通モーション保管庫 v0.2](tools/character-graphics-editor/README.md) — `assets/character-library/motion-index.json`、`tools/character-graphics-editor/motion-storage.js`。匿名読取・新IDコピー・登録依頼JSON・遅延画像参照。画像索引は既存のものを利用。

- [戦闘演出エディタ v0.3](tools/battle-presentation-editor/README.md) — 武器共通モーション・人物ID/動作選択・端末/共有定義・画像遅延参照統合。旧JSON互換、ゲーム未接続。

- [マップ戦闘演出接続試作 v0.1](workbench/battle-map-adapter/README.md) — 現行計算と演出を接続する独立アダプター、試験用マップ、終了/スキップ/失敗の一度だけ反映。正式本体未接続。

- [現行ゲーム接続プレビュー](workbench/battle-map-adapter/game-preview.html) — 監査ソース照合、別セーブ領域、戦闘演出ON/OFF・失敗・スキップ、正式ゲーム未採用。
- [戦闘背景・SE・エフェクト管理 v0.1](workbench/battle-media/README.md) — 空の共同索引 `assets/battle-library/index.json`、端末検査・登録依頼・素材選択API、独立試作。

- [戦闘素材自動合成 v0.2](workbench/battle-media/README.md) — [独立確認画面](workbench/battle-media/composition.html)、composer.js、実ゲーム接続試作への自動背景/SE/エフェクト。組合せ個別保存不要。未採用。

- [戦闘演出エディタ v0.4 採用候補](workbench/battle-editor-v04/README.md) — [画面](workbench/battle-editor-v04/index.html)。共通素材合成、ゲーム試作と同一エンジン、制作ツール間導線、旧操作/JSON互換、未採用。

- [キャラクター工房・基準画像比較 v0.1](workbench/character-graphics-compare/README.md) — [確認画面](workbench/character-graphics-compare/index.html)。同人物の元絵・候補比較、明示基準ID、修正メモ、戦闘演出v0.4候補と連携。未採用。

- [戦闘制作環境・正式採用準備](workbench/battle-production/README.md) — [統合入口](workbench/battle-production/index.html)。人物/素材/演出/実ゲーム試験、素材ID維持の新版差替え、移行手順。未採用。

- [総合開発ツール v2 採用候補](workbench/tools-dashboard/README.md) — [確認画面](workbench/tools-dashboard/index.html)。用途別一画面・検索・直リンク、戦闘制作統合候補。未採用。


## 制作用キャラクター辞典
- [試作画面](workbench/character-encyclopedia/index.html)・[README](workbench/character-encyclopedia/README.md) — 人物原文・共有画像・共有育成設定のID参照、項目別制作メモ・状態・変更履歴。未採用。総合開発ツールv2候補・育成v2.11候補・画像工房比較候補から接続。正式画面保全。

- [総合開発メニュー v2（正式入口）](tools/index.html) — 従来URLのまま用途別・検索・直接リンク。既存11リンク保持、未採用4項目は準備中。旧原本保全。正式ツール移行は別工程。


## 人物プロフィール・世界年表（制作候補）
- [人物辞典 v0.2](workbench/character-encyclopedia/index.html)・[整理プロフィール](workbench/character-encyclopedia/profiles.json) — 初期5人＋重要人物3人、出典・未決定・要照合付き。
- [世界年表 v0.1](workbench/world-timeline/index.html) — world.mdの順序、年号仮案、年齢・空白期間、時系列要確認。正式年号未確定。候補総合メニュー・辞典から接続。


## 現行制作環境統合（2026-12-10、実機確認待ち）
- [総合開発ツール](tools/index.html)・[統合版の参照先/確認手順](tools/INTEGRATION.md)。以下を現行更新先として優先し、旧workbenchは履歴保全。
- [育成エディタv2.11](tools/character-build-v2/index.html)・[設定共有索引](tools/character-build-v2/design-library.json)・[人物辞典](tools/character-encyclopedia/index.html)・[人物プロフィール](tools/character-encyclopedia/profiles.json)・[世界年表](tools/world-timeline/index.html)。
- [画像工房・基準比較](tools/character-graphics-compare/index.html)・[戦闘演出v0.4](tools/battle-editor-v04/index.html)・[戦闘素材管理](tools/battle-media/index.html)・[簡易自動合成](tools/battle-media/composition.html)。ゲーム本体接続は別工程。


## 敵AI共通エンジン
- [設計・実装手順](docs/ENEMY_AI_PLAN.md)・[エンジンv0.1契約](workbench/enemy-ai/README.md) — 8方針、警戒遷移、共通移動候補・戦闘予測による行動選択。第1章初撃ゲートの仮設定。未採用、本体未接続。

- [部隊AI v0.2 確認画面](workbench/enemy-ai/squad-preview.html)・[部隊エンジン](workbench/enemy-ai/squad.js)・[個人AI設定候補](workbench/character-build-v2/index.html) — 個人設定とステージ配置部隊ID、開始条件AND/OR、遅延、任務制限。未採用。

- [敵AI v0.4 試験戦闘](workbench/enemy-ai/battle-trial.html)・[共通実行候補](workbench/enemy-ai/battle-adapter.js) — 実地形v3/個人/部隊AI接続、全A・B遅延、画像なし。未採用。


## ステージ制作エディタ
- [設計・実装手順](docs/STAGE_EDITOR_PLAN.md)・[候補画面](workbench/stage-editor/index.html)・[操作と契約](workbench/stage-editor/README.md) — マップv3/人物制作版/配置/自由出撃/部隊AI/イベント/勝敗条件・JSON。正式本体未接続。


## 戦闘・パッシブ再設計（2026-12-10）
- [設計案v0.2](docs/PASSIVE_SKILL_DESIGN_DRAFT.md)・[会話履歴（ユーザー原文、提案の詳細記録）](docs/COMBAT_PASSIVE_DISCUSSION_2026-12-10.md)・[キャラクター設定正本](character-settings.txt)・[改訂実装手順](docs/STAGE_EDITOR_PLAN.md)。旧13パッシブ単純接続より優先。設計段階、実装未着手。

- [個別スキル候補カタログ v0.2](workbench/character-skills/catalog-v02-draft.json) — アクティブ25・パッシブ61、将来兵科旧候補3件、重装兵対策10件。設計データ、未実装。旧実行カタログ保全。

## 武器システム（2026-12-11）
- [武器仕様・実装手順・進捗](docs/WEAPON_SYSTEM_PLAN.md) — 標準固定/同武器種副武器、全初期解放、10特性、小数STA、旧装備保全、既存戦闘/キャンペーン試作接続。正式ゲーム未接続。

- マップ奥行き描画（独立試験・人体モデル非干渉）：[設計・進捗](docs/MAP_DEPTH_RENDERING_PLAN.md)／[試験画面](workbench/stage-editor/depth-preview.html)。正式ゲーム未接続。
