# 開発管理・全体状況

最終更新：2026-12-05
状態：**キャラクタービルドエディタMVPを追加。ヘックスマップエディタの描画軽量化を実施。実機QA継続中。**

## 2026-12-05 共通マスター保管庫の現行運用
- エディタの「保管庫に保存」は画像入りJSONを書き出す。JSONをChatGPTへ添付し、アシスタントがGitHubへ画像本体とlibrary-indexを登録する。ボタンだけで直接アップロードはしない。
- 「保管庫から取り寄せ」はGitHub共通一覧を再取得。「選択マスターを削除」は端末内だけを削除し、共通原本には触れない。
- GitHubトークン入力欄は撤去済み。ユーザーによるトークン作成・入力は不要。
- 詳細手順：`MAP_MASTER_LIBRARY_GUIDE.md`。詳細履歴：`DEVELOPMENT_PROGRESS.md`。
- 未完了：元画像1261×1247pxの大きい焚き火PNGを正式登録する。スマホで保存JSONのダウンロード／添付／復元を実機確認する。
 
## 現在の基準
- リポジトリ：`miyabi201938-lang/VALDIA-SRPG-empty`
- ブランチ：`main`
- 開発再開の入口：[START_HERE.md](START_HERE.md)
- 共通手順：[docs/DEVELOPMENT_MANAGEMENT.md](docs/DEVELOPMENT_MANAGEMENT.md)
- リポジトリ一覧：[docs/PROJECT_REGISTRY.md](docs/PROJECT_REGISTRY.md)

## 今回の優先作業
1. キャラクタービルドエディタのPC／iPhone実機確認と操作改善。
2. ヘックスマップエディタの軽量化後QA（表示・配置・Undo/Redo・JSON往復）。
3. 5人の正式能力値、成長率、クラス分岐、スキル、装備設定を確定資料に基づいて入力。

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
- [x] 全開発分野の主要資料・原本・個別進捗の所在を棚卸し（静的な資料・コード参照照合を実施。全バイナリ目視・採用判定は各分野QAとして継続）
- [x] 分野別の「開始時に読むファイル」一覧の初期版を実ファイルに基づいて追加
- [x] 分野別の読込一覧を主要原本と照合（素材の採用状態・実機QAは各分野の未完了タスクとして明記）
- [x] README群の本文を比較し、正本と用途説明メモを分類
- [x] WORKSPACE_RULES.md／PROJECT_INDEX.mdの現行ルールと旧指示の衝突を監査・記録
- [x] PROJECT_INDEX.mdの古い開始案内を軽量読込方式へ修正
- [x] PROJECT_INDEX.mdの旧一覧を「補助索引」と明示し、開始手順との混同を防止
- [x] PROJECT_REGISTRY.mdの主要入口を現行mainの実ファイルと照合。MV共通ファイル／シーン別資料の有無も区別
- [x] README (1)/(2)の関連フォルダ候補を照合し、同一マスター画像の複製とActions workflowの欠落候補を監査記録
- [x] Markdownリンク検査：84/84ファイル本文を確認。抽出した41件の相対リンクに切れ候補なし（裸URL・実アクセス等は対象外）
- [x] 地図合成workflowの現行実在性を調査し、未確認の過去手順としてREADMEを修正
- [x] PC・スマホ双方の運用・確認手順を分野別に文書化（実機QAは未実施・別タスク）
- [x] 管理方式の完成判定とユーザー確認（2026-12-04承認済み）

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

## 作業停止の解除
2026-12-04に管理方式の整備・検証・ユーザー確認が完了したため、通常開発を再開済み。未確認の実機QA・画像品質確認・素材採用判断は各分野の品質保証タスクとして継続する。

## 追加照合記録（2026-12-04）
- `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md` を追加。音声共通管理の実装、音楽・SE README、地図・国旗READMEを追加照合した。音源の実際の参照箇所・重複採否は未確定。

## 2026-12-04 追加進捗
- `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md` に音源参照コード照合を追記。通常ゲームとタイトルプレビューのBGM参照、鉛筆SEの実体・使用箇所、4組の同一blob音源ペアを確認。参照されるルート直下音源を含め、削除・移動は未実施。

## 次に行うこと
1. 焚き火マスターのPages反映後、PC／iPhoneでパレット表示と盤面配置を確認する。
2. PC／iPhone Safariで共通マスター読み込み、編集、保存・再読込を確認する。
3. エディタのタップ配置・Undo/Redo・JSON往復・PNG出力の実機QAを行う。
4. QA後、次のマスター制作・登録へ進む。

## 2026-12-04 管理整備完了・自動化実装
- 全体入口・共通管理手順・リポジトリ台帳・分野別読込一覧・PC／iPhone運用手順を整理。ユーザーが管理整備と実装継続を承認。
- 新規作成：tools/hex-map-editor/scripts/build_library_index.py（PNG検査・可逆最適化・index生成）、.github/workflows/hex-master-pipeline.yml（Actions自動実行）、maps/terrain/masters/incoming/README.md（登録方法）。
- 既存5枚のPNG、旧7.5MB library.json、現在のlibrary-index.jsonは自動処理対象として再圧縮・変更していない。
- Actions回帰テスト4件は成功。既存5件の画像・indexは変更なし。実際の新規PNG登録と容量削減測定、PC／iPhone Pages実機確認は未完了。次回は新規マスターを1件登録して実処理を確認する。


## 2026-12-04 焚き火マスター登録テスト
- `obj-campfire-a` を新規オブジェクトマスターとしてincomingへPNG＋metadataで登録。
- GitHub Actions run #10（47288338765）はsuccess。自動テスト4件、PNG検査、index生成、botによる公開PNG・index更新まで成功。
- 公開画像：`maps/terrain/masters/objects/obj-campfire-a.png`（180×191 RGBA）。library-indexは5件から6件へ。
- 入力10,470 B、公開10,470 B、削減0%。既に圧縮済みのPNGで、画素完全一致を維持。
- 既存5マスターは未変更。GitHub Pages反映とPC／iPhoneでのパレット表示、盤面配置、5×5 QAは確認待ち。

- 夜間光源対応：焚き火に `lightSource` と暖色グロー設定を追加。既存マスターのmetadataだけを後から拡張できるようパイプラインを修正。回帰テスト4件成功。Pages反映後に夜間表示を実機確認する。


## 2026-12-04 共通地形効果・兵種別拡張設計
- `maps/terrain/TERRAIN_RULES_SPEC.md` を新設し、過去の共通地形カテゴリ、効果項目、第1章の移動力／地形コスト仮案を統合。
- 兵種別移動クラス（movementClassId）を地形定義から分離し、共通値＋クラス別上書きで拡張する設計を記録。
- 既存仮数値は保持し、正式値に格上げしていない。効果積算・優先順位・正式クラス一覧・エディタUI・ゲーム実装は未決定／未実装。
- 次工程：game.jsの移動・攻撃・ZOC処理を監査し、正式兵種／移動クラスと現行ロジックを照合する。


## 2026-12-04 game.js 地形効果接続前監査
- 監査資料：`docs/GAME_JS_TERRAIN_INTEGRATION_AUDIT_2026-12-04.md`。
- mainのgame.jsを読み取り調査。コード変更・実機テストは未実施。
- 現行盤面は12×8、背景は単一画像。セル地形ID／地形効果データはゲーム側に未接続。
- プレイヤー移動・敵AIとも一律1コストのBFS。進入可否・兵種別移動・ZOC・地形遮蔽なし。
- 戦闘式はunit.atk - unit.def、命中／回避はdex・agi依存。地形防御／回避補正なし。
- 現行unit.move（1／2）と第1章仮案（4／3／3／5）が不一致。正式採用前に整理が必要。
- 次工程：movementClassIdと正式移動力の合意、地形／セルデータ形式決定後、共通移動判定をプレイヤーと敵AIに接続する。詳細は監査資料参照。


## 2026-12-04 BGM OFF実機確認
- MVは無音になったことをユーザーが確認。MV側修正は維持。
- インターミッション以降ではBGMが流れる問題が残存。
- タイトル初期表示のBGM OFF設定・初期値は変更しない。
- 次はコード変更せず、インターミッション以降の再生経路、共通管理への登録状態、bgmOn と ValdiaAudio.getBgmEnabled() の同期、別Audio要素／別コンテキスト／WebAudioの有無を調査する。
- 原因特定後、最小修正案を提示してユーザー承認を得る。追加コード変更はまだ行わない。


## 2026-12-04 BGM OFF追加調査
- 戦闘開始時、iframe内BGM同期ブリッジが未読込なら警告のみで終了し、その後の待機ループではBGMブリッジを再試行しないコード経路を確認。
- iframeのbattlePreviewBgm=0は保存済み設定がない場合のfallbackに過ぎず、localStorageに既存値があれば上書きしない。
- 読込タイミング次第で親のOFFが子iframeへ渡らず、子側の保存済みON状態で戦闘BGMが鳴る可能性がある。有力原因だが実機ログでの確定は未実施。
- 修正案：戦闘開始ブリッジ待機中にBGM/SE同期も確実に再実行し、親の最新状態を子へ渡す。初期設定・初期値は変えない。
- コード変更・実機テストは未実施。実装はユーザー承認後。


## 2026-12-04 BGM OFF同期処理の修正
- `title-preview.html` の戦闘開始処理を修正。従来はクリック直後にBGM同期ブリッジが未準備だと同期に失敗し、その後の待機中に再試行していなかった。
- 今回は同期済みフラグを設け、クリック直後に試行し、未準備なら戦闘開始ブリッジの準備待ち中に再試行する。同期成功後に戦闘ステージ開始を呼ぶ。
- 親画面の最新BGM／SE状態を渡す。タイトル初期設定、初期OFF表示、MV側の修正、音量演出は変更していない。
- コミット：`ee2d063f2e5bbb6b97d0eed839df69cb19ec1a80`
- GitHub反映済み。実機確認は未実施。特にBGM OFFのまま戦闘開始し、インターミッション／戦闘中とも無音であること、ONなら通常再生されることを確認する。


## 2026-12-04 共通音声API Phase 1（BGM基盤）
- `audio-manager.js` に論理IDでBGM音源を登録する `registerBgm` / `getBgm` を追加。
- 共通再生 `playBgm`、停止 `stopBgm`、シーン切替 `setBgmScene`、ライフサイクル用 `pauseBgm` / `resumeBgm` を追加。
- 既存の設定キー、ON/OFFイベント、既存API、音源登録方法は維持。旧画面コードとの互換性を保ちながら新APIを併存させた。
- 不明なBGM IDの停止要求で全曲停止しないようガードを追加。
- コミット：`599ae8736d8e65b10ac49c31ff6a31e253388cd4`（API追加）、`c8ff284e67a9b99538ab670747460e2656adb392`（停止ガード）。
- **画面側の移行はまだ未実施。自動テスト・ブラウザ実機テストも未実施。** この段階ではタイトル／戦闘の既存再生経路は従来どおり。
- 次工程：APIの動作確認後、game.jsのBGM登録とシーン再生を段階的に置換する。SE統合はその後。


## 2026-12-04 共通音声API Phase 2（game.js BGM接続）
- `game.js` のタイトル／ストーリー／インターミッション／戦闘／MVの5音源を、共通managerの論理ID（title/story/intermission/battle/mv）へ登録。
- シーン切替、戦闘プレビュー開始、MV開始、停止、バックグラウンド一時停止／復帰を共通API経由に変更。
- `game.js` 内の直接 `.play()` 呼び出しは0件であることを静的検索で確認。BGM再生は `playBgm` / `setBgmScene` 経由。
- 既存の曲、音量、loop設定、シーン名、初期fallback、UI、SE処理は変更していない。
- コミット：`578ea0c47e4761c9d1bb44dd889eafde5ed0e360`（BGM管理接続）、`3180141a55640fc3fe4afd29a2bfe6eb84309a46`（MV直接再生の置換）。
- **未実施：ブラウザ／iPhone実機QA。** 直接再生の静的検索は確認済みだが、再生タイミング・自動再生制限・画面復帰の動作確認はまだ。
- 次工程：戦闘プレビュー単体でBGM ON/OFF、タイトルからの同期、シーン遷移、バックグラウンド復帰を確認。その後タイトル側のBGM統合へ進む。


## 2026-12-04 共通音声API Phase 3（タイトル／序章BGM接続）
- `title-preview.html` のタイトル／ストーリー／インターミッション／オープニングMV音源を共通managerへ論理ID登録。
- タイトルBGMの再生、シーン切替、停止、ページ離脱／復帰、ストーリー開始、MV開始、タイトル復帰を共通API経由へ変更。
- タイトル側のBGM直接 `.play()` 呼び出しを静的検索で解消。残る直接再生は鉛筆SEとMV映像演出ライブラリのみ。
- 追加修正：共通managerのBGM再生ガードで、BGM ON時は再生直前にmuteを解除する。MV中断処理などが一時的にmuteした音源を、次回再生時に無音のままにしないため。
- コミット：`528f44a2dd20f5ed6dc1de7d342c7f6ae44adb7c`（タイトルBGM接続）、`1b9c56ac4eb0e304d268d36c56978cadc9c2151c`（再生時muteゲート修正）、`4e04c6b66013dc137072c52f94c422223918ecef`（残存するタイトルBGM直接再生を置換）。
- game.js／title-preview.htmlの静的検索では、BGMの直接 `.play()` は0件。鉛筆SEの直接再生はSE移行工程で扱う。
- **ブラウザ／iPhone実機QAは未実施。** 静的な接続確認のみ。BGM OFF時の無音、ON復帰、MV音量演出、ページ復帰、iframe同期を実機で確認する必要がある。
- 次工程：実機QA後、SEのHTMLAudio／WebAudio経路を共通管理へ移行する。


## 2026-12-04 BGM OFF表示と内部設定の不一致修正
- 実機報告：「BGM OFF表示のままNEW GAMEを押すとタイトルBGMが鳴る」。
- 原因候補をコードで確認：HTML初期表示はOFF固定だが、保存済み設定を読み込んだ後にトグル表示へ同期していなかった。保存値がONなら表示OFF／内部ONの食い違いが発生する。
- `title-preview.html` 起動時に保存済みBGM／SE状態をトグル表示へ同期する処理を追加。
- NEW GAME時のMV音声事前準備とMV開始時のOFF判定を、画面ローカル変数ではなく `ValdiaAudio.getBgmEnabled(false)` で確認するよう変更。
- コミット：`f6d5c993d122faa08b8d6d2084f1fff997e79c58`。
- 静的確認：起動時表示同期、MV事前準備時の共通設定確認、MV開始時の共通設定確認を確認済み。
- **未確認：iPhone実機でOFFのままNEW GAMEを押した際に無音になるか。** 次回テストで確認する。


## 2026-12-04 タイトル初期BGM／NEW GAME遷移の追加修正
- ユーザー実機報告：BGMトグルの初期状態がOFFでなくなった。NEW GAMEを押してもタイトル画面から進まない。
- `title-preview.html` の起動時BGM状態を明示的にOFFへ初期化し、共通managerにもOFFを保存するよう変更。SE設定は従来どおり維持。
- NEW GAMEの音声事前準備が失敗しても画面遷移を妨げないよう例外を分離。メニュー遷移内の決定SE／コールバックにもエラー処理を追加し、失敗時にボタンを再有効化する。
- インラインJavaScriptの構文チェックは通過。コミット：`d4d5d14235b5cfe072d17c278983261722b76e12`。
- **未確認：iPhone実機でBGM初期OFFとNEW GAMEから序文への遷移が正常に戻ったか。** 次は更新URLで実機確認する。


## 2026-12-05 端末画像・GitHub共通画像庫の重複監査ツール追加
- `tools/asset-duplicate-audit/index.html` と `README.md` を追加。
- 端末でユーザーが選択した画像をブラウザ内Web Crypto APIでSHA-256計算し、GitHub共通地形・オブジェクト画像とキャラクター画像監査リストに照合する読み取り専用ツール。
- 完全一致（ファイル名違いを含む）、同名・内容違い、照合対象に未登録、端末内の選択画像同士の完全重複を表示。監査結果JSONの端末保存に対応。
- 選択画像のアップロード、GitHub画像の変更・削除・統合は行わない。
- 照合範囲は `maps/terrain/masters/library-index.json` の画像と `assets/character-library/hash-audit.json` の9件。リポジトリ全画像の網羅検索や近似画像検出ではない。
- コミット：`377c5fe3075e3108ebc496ddb9fee5e2059244ff`（ツール）、`bd01ae7358e2ac4b21331de5a3e1e640af3d034c`（説明）。
- 未確認：GitHub Pages公開反映、PC／iPhone Safari実機でのファイル選択・照合・JSON保存。実機確認後に結果と必要な修正を記録する。
- 次の作業：Pages上のツールを開き、端末内の画像を少数選択して照合テストする。


## 2026-12-05 キャラクター画像の安全な登録パッケージ
- 画像重複監査ツールに、未登録キャラクター画像を原本のままZIPへまとめる登録準備機能を追加。
- ZIPには指定先（初期値 `characters/mira/personality_reference/`）の画像本体と、SHA-256／ファイルサイズ／ID／保存先を記録したmanifestを格納する。
- 同名・内容違い、既存保存先の同名ファイル、既存監査リストとのハッシュ重複をパッケージ作成時にブロック。
- `tools/asset-duplicate-audit/scripts/register_character_assets.py` と `.github/workflows/character-asset-registration.yml` を追加。ユーザーが画像とmanifestを同一コミットでmainへ追加すると、Actionsが画像バイナリを再計測し、ID／パス衝突・重複ハッシュ・サイズ不一致を検証。成功時のみhash-audit.jsonへ実測値を追記する。原本画像は変更・移動・削除しない。
- GitHub接続には画像バイナリを直接送る機能がないため、ZIP作成後の解凍・GitHubへの追加はユーザー操作が必要。ZIP生成だけでアップロードは行われない。
- README更新済み。未確認：ZIP実生成・解凍後の構成、Actionsの実行、実画像1件の登録完了。初回登録はテスト素材で検証してから本番画像を登録する。


## 2026-12-05 ヘックスマップエディタ：ドラッグ先ハイライト表示
- オブジェクト移動先の黄色いヘックスハイライトを、オブジェクトレイヤーより前面に表示するよう修正。
- ヘックス内クリップ、黄色・金色の配色、点滅アニメーションは維持。
- コミット：`18f2a16a87609c1940e756efcb6625bf91717044`（実装）。進捗詳細は [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) を参照。
- 実機確認待ち：PCでCtrl+F5更新後、オブジェクトをドラッグして移動先表示を確認。


## 2026-12-06 ヘックスマップエディタ：道路の上下境界補正
- 中間レイヤーで同じ道路マスターが同一列の上下セルに隣接した場合のみ、描画端を各3px重ねる処理を追加。PNG・標準配置サイズ・道路幅・ヒット判定は変更しない。
- 実装・GitHub main保存・再取得確認済み。PC／iPhoneでの拡大表示と配置・削除後の再描画QAは未実施。
- 次の一手：同じ道を上下2〜3マスに置き、拡大時の隙間、削除時の残像、道幅の変化がないことを確認する。


## 2026-12-06 道路素材のはみ出し・中心ずれ修正
- 道路だけを配置先ヘックスの六角形で個別クリップする描画へ変更。盤面全体クリップによる隣接セルへのはみ出しを防止。
- 以前の3px縦ストレッチ補正は撤去。道路の反転操作は維持。非道路オブジェクトの描画仕様は維持。
- GitHub main保存済み。iPhone／PC実機確認は未完了。次は同じ道路を上下2〜3セルに配置し、中心・はみ出し・継ぎ目を確認する。継ぎ目が残る場合は道路PNGの上下端をシームレス化する。


## 2026-12-06 道路レイヤー描画修正
- 道路（中間レイヤー）は、配置ヘックス単位の六角形クリップを行わず、セル枠（560×440）に合わせて描画する方式へ変更。
- 道路画像の上下左右が隣接セルへ連続して見えるようにし、ヘックスごとの丸い土塊に分断される問題を解消する狙い。
- 道路の当たり判定も六角形クリップを外した。通常の中間レイヤー素材は従来どおり盤面内クリップ。
- 実機での連続配置テスト（縦3〜5マス）は未確認。道路マスター画像の縦横比・透過・継ぎ目も別途確認する。


## 2026-12-06 道路制作の進捗
- 土の直線道路の見た目についてユーザー確認を得た。候補ファイル名：`valdia_dirt_road_natural_edges_hires_560x440.png`。
- 560×440px RGBA、アルファ範囲0〜255をローカル検査済み。
- ユーザー承認は基準デザインに対するもの。GitHub共通マスター登録・隣接接続QA・正式採用は未完了。
- 次工程：PNGとmetadataを `maps/terrain/masters/incoming/decals/` へ登録し、Actions自動検査後、3〜5マスの連続配置をPC／スマホで確認する。


## 2026-12-06 道路・河川マスター制作方式の座標基準化
- `tools/hex-map-editor/index.html` の実コードを再確認。画像枠560×440px、ヘックス中心(280,220)、横ピッチ420px、縦ピッチ440px、奇数列Yオフセット220px。ヘックス辺中点は上(280,0)、右上(490,110)、右下(490,330)、下(280,440)、左下(70,330)、左上(70,110)。
- 道路・河川は直線マスターを基準に、接続ポート・中心線・土幅を座標／画素で管理する方式に統一。カーブは隣接2ポートを結び、ヘックス中心を通る曲線として数値生成する。画像生成AIの目測配置は採用しない。
- 制作指針を `maps/terrain/ROAD_AND_RIVER_ASSET_GUIDE.md` に新規記録。既存PNG・エディタコード・共通マスターは未変更。
- 次工程：承認済み直線PNGの実ファイルを取得し、解像度・アルファ・道路本体幅・中心線を画素計測。その値を使ってカーブを作り、直線→カーブ→直線で接続QAする。


## 2026-12-06 道路カーブ方式の実機確認・GitHub記録
- 承認済み直線道路PNGを元画像として、ベジェ中心線＋最近傍中心線点の接線／法線座標変換でカーブを作成。道路テクスチャを元画像からサンプリングするため、AIに接続位置を目測させる方式ではなく、直線の道幅・質感を維持できる。
- 560×440px RGBAで出力。下辺中央から右上辺中央へ抜けるカーブをエディタへ配置し、ユーザーから「いい感じ」と接続確認を得た。
- 制作方式を `maps/terrain/ROAD_AND_RIVER_ASSET_GUIDE.md` に追記し、エディタREADMEから参照。
- 次工程：同じ方式で反対向きのカーブ（下辺中央→左上辺中央）を作成。左右対称の見た目と直線接続を確認してから、他の接続方向へ展開。
- 注意：今回の成功は制作方式の確立と画面上の確認。PNG本体の共通マスター登録は別作業として未完了。
