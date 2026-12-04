# 開発管理・全体状況

最終更新：2026-12-04
状態：**開発管理方式の統一作業中。通常のコンテンツ開発は停止中。**

## 現在の基準
- リポジトリ：`miyabi201938-lang/VALDIA-SRPG-empty`
- ブランチ：`main`
- 開発再開の入口：[START_HERE.md](START_HERE.md)
- 共通手順：[docs/DEVELOPMENT_MANAGEMENT.md](docs/DEVELOPMENT_MANAGEMENT.md)
- リポジトリ一覧：[docs/PROJECT_REGISTRY.md](docs/PROJECT_REGISTRY.md)

## 既存資産として確認できたもの
- 詳細進捗：[DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md)（約269KB。詳細履歴として保持）
- 資料索引：[PROJECT_INDEX.md](PROJECT_INDEX.md)
- 作業ルール：[WORKSPACE_RULES.md](WORKSPACE_RULES.md)
- ヘックスマップエディタ：[tools/hex-map-editor/README.md](tools/hex-map-editor/README.md)
- 共通マスター一覧：[maps/terrain/masters/library-index.json](maps/terrain/masters/library-index.json)（メタデータ約2KB。起動時に取得）
- 旧画像埋め込み一覧：[maps/terrain/masters/library.json](maps/terrain/masters/library.json)（約7.5MB。保全用に保持し、起動時には取得しない）
- 地形制作基準：[maps/terrain/HEX_TERRAIN_MASTER.md](maps/terrain/HEX_TERRAIN_MASTER.md)
- 会話継続・容量調査：[docs/CHATGPT_CONTINUITY_AND_STORAGE_DIAGNOSIS.md](docs/CHATGPT_CONTINUITY_AND_STORAGE_DIAGNOSIS.md)

## 管理方式の統一タスク
- [x] 現行リポジトリ・mainブランチを確認
- [x] 既存の入口・索引・作業ルール・大容量ファイルを確認
- [x] 開発再開用の短い入口と状況ファイルを作成
- [x] 全開発共通の管理手順を作成
- [x] リポジトリ区分・保全対象の台帳を作成
- [x] 現行ルールをWORKSPACE_RULES.mdの最優先節へ反映
- [x] PROJECT_INDEX.mdとREADME.mdから新しい入口へ接続
- [x] 作成・更新した7ファイルをGitHubから再取得して内容を確認
- [x] Gitツリー全体（初回183ファイル、最新240ファイル）を確認。docs/ASSET_INVENTORY.mdを更新
- [ ] 全開発分野の資料・原本・個別進捗の所在を詳細棚卸し（README・主要進捗・素材ファイル一覧の一次照合を実施。コード参照と素材実体の採用判定は継続）
- [x] 分野別の「開始時に読むファイル」一覧の初期版を実ファイルに基づいて追加
- [ ] 分野別の読込一覧を全原本・素材と照合して完成（地形RGB方式の旧記述を現行仕様と区別。素材の正本・採用状態とコード参照の照合は継続）
- [x] README群の本文を比較し、正本と用途説明メモを分類
- [x] WORKSPACE_RULES.md／PROJECT_INDEX.mdの現行ルールと旧指示の衝突を監査・記録
- [x] PROJECT_INDEX.mdの古い開始案内を軽量読込方式へ修正
- [x] PROJECT_INDEX.mdの旧一覧を「補助索引」と明示し、開始手順との混同を防止
- [x] PROJECT_REGISTRY.mdの主要入口を現行mainの実ファイルと照合。MV共通ファイル／シーン別資料の有無も区別
- [x] README (1)/(2)の関連フォルダ候補を照合し、同一マスター画像の複製とActions workflowの欠落候補を監査記録
- [x] Markdownリンク検査：84/84ファイル本文を確認。抽出した41件の相対リンクに切れ候補なし（裸URL・実アクセス等は対象外）
- [x] 地図合成workflowの現行実在性を調査し、未確認の過去手順としてREADMEを修正
- [ ] PC・スマホ双方の運用・確認手順を分野別に補完（エディタのREADME仕様は整理済み。実機確認は未実施）
- [ ] 管理方式の完成判定を行い、ユーザーに確認してもらう

## 今回の変更ファイル（2026-12-04 管理整備）
- `field-map-masters/forest/README.md`（旧RGBA指示を履歴と明記）
- `field-map-masters/forest/progress.md`（旧ブランチ・旧方式の指示を現行適用外と明記）
- `maps/terrain/HEX_MAP_EDITOR_PHASE0_AUDIT.md`（方式確定とQA未完了を分離）
- `maps/terrain/HEX_MAP_EDITOR_PLAN.md`（方式確定を反映）
- `START_HERE.md`
- `DEVELOPMENT_STATUS.md`
- `docs/DEVELOPMENT_MANAGEMENT.md`
- `docs/PROJECT_REGISTRY.md`
- `WORKSPACE_RULES.md`
- `PROJECT_INDEX.md`
- `README.md`

## 作業停止の解除条件
上記の未完了タスクを完了し、開始・作業・保存・検証・引き継ぎの手順が実際の各分野の原本と整合していることを確認した後、ユーザーに管理方式を確認してもらってから通常開発を再開する。

## 追加照合記録（2026-12-04）
- `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md` を追加。音声共通管理の実装、音楽・SE README、地図・国旗READMEを追加照合した。音源の実際の参照箇所・重複採否は未確定。

## 2026-12-04 追加進捗
- `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md` に音源参照コード照合を追記。通常ゲームとタイトルプレビューのBGM参照、鉛筆SEの実体・使用箇所、4組の同一blob音源ペアを確認。参照されるルート直下音源を含め、削除・移動は未実施。

## 次に行うこと
分野別資料の正本・補助資料・履歴・素材を区分する。ヘックスマップエディタについてREADME記載のPC／スマホ保存方式を台帳に整理した。地図・地形・ステージ・キャラクター・MV・音楽／SEの一次棚卸しを実施し、正本・補助・履歴・未実装候補の区分を台帳へ記録した。次は各分野の原本・素材のコード参照先と実体を照合し、重複・未登録・未採用を分類する。地形RGB不透明方式は2026-12-03にユーザー承認済みのため、旧RGBA記述を現行仕様から区分した。存在を確認できていないファイル名は推測で索引に追加しない。大容量の進捗全文・マスターJSON・巨大コードは必要な範囲だけ扱う。


## 2026-12-04 画像資産参照照合
- 画像形式68ファイルのパスとGit blob SHAを確認。完全一致画像は `continent_master.png`／`maps/reference_assets/master_map.png`／`maps/territory_layers/master_map.png` の3パス1組。
- `images.js` は5つのBase64画像定数を持つが、現行 `game.js`／`style.css` から定数名の参照は見つからない。`index.html` はファイルを読み込んでいる。削除は保留。
- 通常ゲーム、タイトルプレビュー、MV01〜03、Hex Map Editorの主要な画像参照先を監査記録へ追加。
- MV04画像、国旗・領土レイヤー、参考画像は実行時参照の有無だけで未使用と断定しない。
- 画像・コードは変更していない。次はキャラクター／ステージ／MVの資料と画像実体の対応を照合する。


## 2026-12-04 キャラクター／ステージ／MV資産の照合
- ミラ：characters/mira/reference/ に戦闘デザイン参考PNGとフィールド動作指針PNGが存在。personality_reference/ に人物参考PNG7点。battle README記載のチャット添付原画との同一性は未確認。戦闘／フィールド専用フォルダはREADMEのみで、専用実装マスター画像はtree上で未確認。
- 第1章：22×16のSVG・JSON・Markdownは設計／QA草案。QA記録はゲーム実装データとして未合格。森林背景は作業環境内にあるとの記録だがGitHub未アップロード。
- MV01：GIF2点＋Frame01 PNGのみ。旧READMEの4フレーム手順と現物に差。
- MV02：顔画像・4フレームPNG・ループGIFあり。終端付きシーケンス生成と実機確認は未完了。
- MV03：4枚PNG・player.js・preview.htmlあり。SCENE_PROGRESS冒頭の「正式フレーム未作成」と現物が矛盾。採用・実機確認は別途判断。
- MV04：4枚PNGあり、専用再生コード・プレビュー・進捗記録は未確認。MV05〜09はREADME中心。
- 原本・画像・コードは変更していない。


## 2026-12-04 ミラ画像データ照合
- `images.js` の5定数中4つのアトラスは `game.js` 内Base64と完全一致。現行フィールド用表示は `game.js` CSSに直接埋め込まれた画像を参照。
- `MIRA_HEX_SPRITE` は `game.js` 内画像と一致せず、定数名の利用箇所も確認できない。
- 状態別立ち絵は別系統で、ルート直下WebP3点を `MIRA_PORTRAIT_URLS` から参照。
- `images.js` は読み込み順だけ確認でき、定数利用は未確認。重複・未使用候補だが削除や統合は保留。視覚的な世代・原画との関係は未確定。原本・コード変更なし。


## 2026-12-04 MV01〜03接続・再生設定照合
- title-preview本編のMV順序を確認：MV01進軍→MV02顔アップ／剣の攻防→MV03弓兵一斉射撃→ワールド説明。MV03はMV02完了後に専用player.jsから実際に呼ばれる。単独試写URLも存在。
- MV01：足元静止500ms、進軍GIFはREADME記録で47フレーム・8,640ms・非ループ。暗転CSS900msに対して次画像読み込み開始タイマー350msの差を発見。fadeLeadMsは使用箇所未確認。
- MV02：10カットの再生順と基本保持・切替設定は接続済み。ただし3ループ目Frame03後の450ms追加ウェイト設定が呼び出しoptionsへ渡されず未反映。
- MV03：4枚を一度だけ再生する本編接続あり。manifestの設定値をplayer.jsが利用せず二重管理。Frame2火の粉の粒ごとの寿命・再配置は単独previewにあるが本編playerにはなく、表示差の可能性。Frame4はmanifest3000msに対して実コードの表示尺が約3800ms。
- 原画・コードは変更なし。Pages反映・実機再生は未確認。差分修正は棚卸し完了後、ユーザー承認を得て行う。


## 2026-12-04 世界地図・国旗・領土レイヤー照合
- 地図3パス（ルート continent_master.png、maps/reference_assets/master_map.png、maps/territory_layers/master_map.png）は同一blob SHA。用途別に保管されているため統合・削除しない。
- 国旗PNGは6枚あるが、flags READMEの列挙は5枚で mirdia_flag.png が漏れている。ミルディア旗の存在は確認、画像の正式採用状態・視覚内容は未確認。
- 領土レイヤーは5か国分＋国境線。READMEはミルディア領土レイヤー未制作と記載。world.mdの時代設定と直ちに矛盾しない。
- 合成プレビューPNGは存在するが、画像の視覚確認・ピクセル検証は未実施。レイヤー寸法・透明度・位置合わせも未検証。
- 現行mainのWorkflowはPages公開用deploy.ymlのみ。過去のterritory-map合成Workflowは存在せず、再実行可能とは扱わない。
- 地図・旗・領土レイヤーの本編コード参照は今回確認できず。資料／基準資産／合成素材として分類し、実行時利用は未確認。
- 原本・コード変更なし。詳細は docs/ASSET_REFERENCE_AUDIT_2026-12-04.md。


## 2026-12-04 棚卸し総まとめ
- 最新main treeは242 entries（blob 187、tree 55、truncated=false）。旧初回資産一覧の240は更新前の値。
- 分野別の静的な所在・README・主要コード参照照合を総括し、docs/ASSET_INVENTORY_2026-12-04_SUMMARY.md を作成。詳細根拠は docs/ASSET_REFERENCE_AUDIT_2026-12-04.md。
- 棚卸しの結論：主要分野の所在・既知の差分は整理済み。ただし全バイナリの目視検査、PC／iPhone実機確認、全画面の実行時参照確認、素材採用判定は未完。未確認を完成扱いしない。
- 重要保留：エディタ実機QA／端末間データ移行、地形PNGと5×5接続QA、第1章の川・橋・地形分類、キャラクター原画と実装素材の対応、MV01〜03の設定差、MV04以降の再生実装、音源music側重複、地図／国旗／領土レイヤーの実画素検査、archive/backups由来確認。
- 原本・コード・画像・音源は変更なし。公開用mira-srpg-publicも未変更。
- 次の作業：棚卸し総まとめを起点に、Hex Map EditorのMVP実装差分を必要範囲だけ確認して再開準備する。最初は機能追加ではなく現状確認とPC／iPhone実機QA項目の確定。


## 2026-12-04 Hex Map Editor 現状監査
- 現行 `tools/hex-map-editor/index.html`（32,974 bytes）の静的照合を実施。現行コードには地面登録・配置、オブジェクト専用パレット／透過PNG／分類・ソート、ダブルタップ配置、個別サイズ・左右反転、夜間フィルター、独立描画レイヤー、Undo/Redo、JSON往復、PNG出力、IndexedDB、GitHub library.json取得が実装されている。
- READMEの機能一覧は古く、オブジェクト編集・夜間フィルター・ズーム等の記載が不足。「初期パレットは空」もGitHub library取得時の挙動と一致しない。
- 注意：地面PNG検査は寸法とalpha=255を確認するがPNG元color typeがRGBかは未確認。JSON読み込みのschema検証も限定的。
- 未確認：Pages最新公開反映、PC／iPhone実機QA、JSON往復、PNG出力、端末間マスター移行。GitHub libraryは約7.5MBで全文を通常時に展開しない。
- 未実装：ピクセル描画、オブジェクト直接ドラッグ移動・接地点調整、密集配置補助、地形属性編集、ゲーム本体向け出力、GitHub直接アップロード。
- 詳細とQA順序：`docs/HEX_MAP_EDITOR_AUDIT_2026-12-04.md`。今回コード・README・素材は未変更。


## 2026-12-04 ヘックスマップエディタ画像読み込み軽量化
- ユーザー依頼により、5件のマスターPNGと旧 `library.json` 内のBase64画像データを照合し、5件すべて完全一致を確認。
- 画像本体は既存の個別PNG（ground 1件、objects 4件）をそのまま使用。旧 `library.json` は変更・削除せず保全。
- 画像データを含まない `maps/terrain/masters/library-index.json`（約2KB、5件）を追加し、エディタ起動時の取得先を切り替え。
- `tools/hex-map-editor/index.html` はPNGを相対パス参照する方式に変更。IndexedDBの既存同一IDレコードはメタデータ＋PNG参照で置き換え、旧Base64を保持しない。画像データURLのローカル登録・マスター一覧JSONのインポート／エクスポート互換性は維持。
- JavaScript構文チェック成功。Pages／PC／iPhoneでの実動作は未確認。次はデプロイ成功確認後、iPhoneで初期起動・地面表示・オブジェクト表示・オフラインfallbackを確認。


## 2026-12-04 ヘックスマスター軽量化の標準化方針
- 今回の軽量化で導入済みの「メタデータindex＋個別PNG＋必要時読込」を、今後作成する地形／オブジェクトマスターにも適用する方針を記録。
- 新規マスター登録時の自動検査（PNG形式、地面560×440 RGB不透明、オブジェクト透過PNG、ID／パス重複）、可逆PNG最適化、index自動生成、容量・品質レポートを標準パイプライン候補として定義。
- 正本PNGの寸法・画質・透明度を損なう非可逆圧縮や自動縮小は行わない。WebP等は派生画像として別途検証し、正本を置換しない。
- 方針書：`docs/HEX_MASTER_LIGHTWEIGHT_PIPELINE.md`。
- 現在は管理整備中のため、今回はドキュメント記録のみ。自動処理スクリプト／GitHub Actionsは未実装。エディタコード・既存5枚PNG・旧7.5MB JSONは変更なし。
- 次の実装は管理方式の完成・ユーザー確認後。まず既存5件で検証可能な登録スクリプトを作り、品質・容量レポートと5×5接続QAを確認してから新規マスターの標準登録へ適用する。
