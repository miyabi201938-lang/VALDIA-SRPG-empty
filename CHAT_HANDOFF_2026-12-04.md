# Chat Handoff — 2026-12-04

## Current operating mode
- GitHub棚卸し・管理方式統一を継続。通常ゲーム／Hex Map Editor開発は棚卸し完了まで保留。
- 原本・素材の削除、移動、改名、上書きは禁止。整理案は調査完了後に提示して承認を得る。
- 巨大な進捗ログやtile library JSONを毎回全文取得しない。

## Repository / branch
- `miyabi201938-lang/VALDIA-SRPG-empty` / `main`
- 公開用 `mira-srpg-public` は変更禁止。
- `START_HERE.md` が入口。進捗：`DEVELOPMENT_STATUS.md`。台帳：`docs/PROJECT_REGISTRY.md`。資産一覧：`docs/ASSET_INVENTORY.md`。管理手順：`docs/DEVELOPMENT_MANAGEMENT.md`。
- 最新監査：`docs/ASSET_REFERENCE_AUDIT_2026-12-04.md`

## Completed inventory facts
- Repository tree: 242 entries (directories included; truncated=false).
- 84 Markdown files reviewed for relative links; 41 extracted relative links resolved. Runtime paths not covered by that audit.
- Legacy territory-map workflow absent from current main; historical README notes are not runnable instructions.
- Hex editor IndexedDB data is browser-local; JSON export/import is the transfer method. Cross-device sync is not verified.
- Terrain master direction confirmed: RGB, fully opaque tile image; clipping and outlines handled separately.
- Audio audit:
  - `index.html` loads `audio-manager.js` before `game.js`.
  - `game.js` uses root MP3s for title, story, intermission and battle; `music/鉄と灰 - Chant Take 2.mp3` for MV.
  - `title-preview.html` uses `music/Storm Before the Battle.mp3` as its story BGM and `se/pencil-writing.mp3` as prologue SE (0.6x, loop-range logic).
  - Pencil SE exists and is referenced by title-preview; no game.js reference confirmed.
  - Four root/music pairs are identical Git blobs: Iron & Dust, 帝国の黄昏, インターミッション, 興亡のレクイエム. Do not delete: root paths are actively referenced. Music-side copies remain under review.
  - Main game story track (興亡のレクイエム) and title-preview story track (Storm Before the Battle) are intentionally distinct in code; don't conflate them.

## Next actions
1. Audit `images.js` image paths and classify root image files vs folders; do not dump base64 data or large embedded image payloads.
2. Identify repeated image blob SHAs across master maps, flags, terrain, MV, character art; record usage before proposing cleanup.
3. Continue code-to-asset trace for MV/character/stage assets.
4. Finish PC and iPhone Safari verification checklist; do not claim tests were performed unless actually done.
5. Once inventory is complete, prepare a cleanup/standardization plan for user approval.

## Next chat startup
Read only `START_HERE.md`, `DEVELOPMENT_STATUS.md`, and `docs/ASSET_REFERENCE_AUDIT_2026-12-04.md`. Continue at item 1 above. Do not repeat completed tree/Markdown/audio audits or ask the user to repeat known decisions.


## 2026-12-04 追加調査：画像資産
- 最新監査記録に画像形式68ファイル、主要コード参照、重複blob、images.jsの参照状況を追記。
- `images.js` は5つのBase64定数を保持しindex.htmlから読み込まれるが、定数名のgame.js/style.css参照は確認できない。削除しない。
- 同一blob画像は `continent_master.png`、`maps/reference_assets/master_map.png`、`maps/territory_layers/master_map.png` の3パス。用途が異なる可能性があるため保留。
- MV04、国旗・領土レイヤー、キャラクター参考画像、ステージ画像は、実行時参照未確認を未使用判定と混同しない。
- 原本・素材は変更していない。

## 次の作業
キャラクター・ステージ・MVのREADME／進捗資料と実画像を照合し、各画像を正本・参考・履歴・未確定に分類する。`images.js` と `game.js` 内Base64の一致・由来も追加調査する。引き続き削除・移動・改名は行わない。


## 2026-12-04 キャラクター・ステージ・MV照合
- ミラの戦闘デザイン参考PNG・フィールド動作参考PNGは characters/mira/reference/ に存在。人物参考画像7点も存在する。battle READMEの添付原画とGitHub参考PNGの同一性は未確認。専用battle／fieldフォルダはREADMEのみ。
- 第1章22×16のSVG・JSONは設計草案であり、QAは未合格。森林背景候補は作業環境内との記録があるがGitHub未登録。
- MV01はGIF2点＋PNG1点、MV02は顔画像・フレーム4点・GIF、MV03はフレーム4点＋player／preview、MV04はフレーム4点のみ。MV03進捗記録に現物と矛盾する旧記述あり。
- 画像は変更していない。次は game.js と images.js のBase64画像の由来・参照を比較し、ミラの実装画像体系を整理する。


## 2026-12-04 追加調査：ミラ画像データ
- `images.js` の4アトラス（SELECTED／RUN／MILD／SEVERE）は `game.js` CSS内Base64と完全一致。フィールド用スプライトはgame.jsに直接埋め込まれている。
- `MIRA_HEX_SPRITE` はgame.jsの画像Data URIと一致せず、定数名の利用箇所も確認できない。
- 状態別立ち絵は `MIRA_PORTRAIT_URLS` からルートWebP3点を参照。images.jsはindex.htmlで読み込まれるが、定数利用未確認。削除・統合は保留。
- 視覚的な世代・原画との同一性は未確認。原本・コード変更なし。

## 次の作業
MV01〜03について `title-preview.html`、`opening-mv/scenes.js`、各player／previewと画像ファイルの接続を照合する。進捗記録と実装の不一致を整理し、変更はせず監査記録へ追記する。


## 2026-12-04 追加調査：MV01〜03接続照合
- title-preview本編の順序はMV01→MV02→MV03→ワールド説明。MV03はMV02後に専用player.jsで実行。単独試写 `?test=archerVolley` あり。
- MV01：foot-hold 500ms→進軍GIF（README記録：47フレーム／8,640ms／非ループ）。CSS暗転900msと次画像ロード開始タイマー350msの差を発見。fadeLeadMs未使用。
- MV02：フレーム順1,2,3を3回→4。manifestの追加450msウェイトはtitle-previewから再生関数へ渡されていない。現manifestの最終保持は1000ms（READMEに500msの旧記述あり）。
- MV03：本編接続あり。manifestの演出設定をplayer.jsが利用せずハードコードと二重管理。Frame2火の粉の粒ごとの寿命処理は単独previewにのみあり、本編との差分。Frame4の実表示は約3800msでmanifestの3000msと不一致。
- すべてコード上の確認であり、Pages／実機確認ではない。原本・コードは未変更。差分修正は棚卸し後に承認を得て実施。

## 次の作業
世界地図・国旗・領土レイヤーのREADMEと実画像を照合する。同一blobの地図画像3パスの用途を調べ、正本・参考・履歴を分類する。その後、棚卸し全体の未確認・矛盾・ユーザー判断待ちを一覧化する。


## 2026-12-04 追加調査：世界地図・国旗・領土レイヤー
- 基準地図3パスはblob SHA完全一致。用途別の保管パスなので削除・統合しない。
- 国旗は6枚（README列挙は5枚）。mirdia_flag.png がREADME漏れ。視覚的な正式採用状態は未確認。
- 領土レイヤーは5か国分＋国境線。ミルディア分は未制作とREADMEに明記。世界設定上、現時点で矛盾とは断定しない。
- 合成プレビューは存在するが画像内容・寸法・透過・位置合わせの実データ検証は未実施。
- 現行mainにはPages deploy workflowのみ。過去の領土合成workflowは存在しない。
- 本編コードからの地図・旗・領土レイヤー参照は今回確認できず。実行時用途は未確認。
- 原本・コードは未変更。詳細は docs/ASSET_REFERENCE_AUDIT_2026-12-04.md。

## 次の作業
棚卸し全体を一覧化し、確認済み／未確認／文書と実体の矛盾／ユーザー判断待ちに分類する。全体棚卸しが完了するまでHex Map Editorやゲーム本編の修正には戻らない。


## 2026-12-04 棚卸し総まとめ・次回再開
- 総まとめ：docs/ASSET_INVENTORY_2026-12-04_SUMMARY.md。詳細監査：docs/ASSET_REFERENCE_AUDIT_2026-12-04.md。
- main tree 242 entries（blob 187、tree 55）。84 Markdownレビュー、41相対リンクはtree上で解決。
- 主要分野の所在・主要コード参照・既知の文書差分を総括済み。ただし全画像／音源の目視・再生、全実行時参照、PC／iPhone実機QA、素材採用判定は未完了。
- 確定事項：地形PNGは560×440 RGB不透明、clip-pathと輪郭線は別。エディタIndexedDBは端末内保存、端末間はJSON export/import。第1章22×16草案は河川・橋・地形分類QA不合格。
- 保留：ミラ画像原画と実装の対応、MV01〜03再生差分、MV04以降の実装、music側重複、国旗READMEのmirdia_flag記載漏れ、領土画像の寸法／透過／位置合わせ、archive/backups由来。
- 原本・素材・コードの削除／移動／改名／上書きなし。mira-srpg-public変更なし。
- 次はHex Map EditorのMVP現状を必要範囲だけ確認し、PC／iPhone Safari実機QAを進める。いきなり機能追加せず、まず現行実装とREADMEの差分を確認する。


## 2026-12-04 Hex Map Editor再開ポイント
- 現行コード静的監査：`docs/HEX_MAP_EDITOR_AUDIT_2026-12-04.md`。
- 現行index.htmlは地面・オブジェクト別管理、透過PNG、カテゴリ／ソート、ダブルタップ配置、複数オブジェクト、個別scale／flipX、独立レイヤー、盤面外周クリップ、夜間フィルター、Undo/Redo、マップJSON／マスターJSON、PNG出力、IndexedDB、GitHub library取得まで実装。
- README機能一覧はコードより古い。オブジェクト・夜間・ズーム等の追記が必要だが、まだREADMEを編集していない。
- 注意点：地面PNGの検査は寸法＋alpha=255であり、PNG元データがRGB color typeかは未検証。JSON import schema検証は限定的。
- 次はPC／iPhone実機QA。順序はGitHubマスター読み込み→地面配置→輪郭線→オブジェクト配置／編集→Undo/Redo→マップJSON往復→マスターJSON移行→PNG出力→Safari再起動後の保持。
- 既にiPhoneで盤面固定・外周クリップを確認した履歴あり。今回のQAでは必要なら再確認する。
- コード・README・素材は今回未変更。問題が再現した項目だけ修正する。


## 2026-12-04 Hex Map Editor 保存・誤操作対策のユーザー決定
- 地面配置もオブジェクト同様のダブルタップ（同一セル420ms以内、10px超移動でキャンセル）へ統一。通常のドラッグ塗りは無効化し、必要なら専用モード化。
- 作業中マップはIndexedDBへ仮自動保存し、次回起動時に復元する。
- 完成マップは名前を付けて本保存し、戦闘マップ専用フォルダへ整理する。保存設計は `docs/HEX_MAP_EDITOR_SAVE_DESIGN_2026-12-04.md`。
- 保存先候補は `maps/battlefields/`（現時点でフォルダは未作成）。静的PagesからGitHubへ直接書き込む認証機能は現行エディタにないため、本保存のGitHub登録フローは保存先確認後に決める。
- まだエディタコード・マップデータは変更していない。


## 2026-12-04 Hex Map Editor保存先確定
- ユーザー承認により、本保存先は `maps/battlefields/` に確定。
- 名前付きマップJSONを同フォルダへ登録する運用。現行静的PagesにGitHub書込認証はないため、エディタではJSONをダウンロードし、GitHub登録はユーザー確認のうえ行う。トークン埋め込みは禁止。
- 次の実装対象：地面配置をオブジェクトと同じ420ms以内の同一セルダブルタップ方式に変更（10px超移動でキャンセル、ドラッグ塗りなし）、IndexedDBに別ストアの作業中マップ自動仮保存を追加し、起動時復元。
- 新規マップ時は仮保存の破棄／保持を確認。保存対象は盤面内容・サイズ・夜間表示。PC/iPhone間同期ではない。
- 変更対象は `tools/hex-map-editor/index.html` と関連ドキュメントのみ。マスター素材・ゲーム本体・公開用リポジトリは変更しない。


## 2026-12-04 Hex Map Editor保存機能実装
- 保存先 `maps/battlefields/` を確定し、READMEを作成。
- `tools/hex-map-editor/index.html` 更新：地面／オブジェクト共通のダブルタップ配置（420ms・移動10px超でキャンセル）、通常ドラッグ塗り廃止。
- IndexedDB version 2で既存tilesストアを維持しつつdraftsストアを追加。作業中マップの自動仮保存、起動時復元、pagehide時の保存試行、新規マップ切替確認を実装。
- 名前付きJSONダウンロードを実装。本保存先への登録はユーザーがGitHub上で行う（トークン埋め込みなし）。
- 実装記録：docs/HEX_MAP_EDITOR_SAVE_DESIGN_2026-12-04.md。
- 未実施：GitHub Pages反映確認、PC／iPhone実機QA、Safari再起動後の仮保存復元テスト、JSONの実際のbattlefields登録テスト。未確認を完了扱いしない。


## 2026-12-04 オブジェクト移動の操作要件
- ユーザー希望：配置済みオブジェクトを盤面上で長押しし、ドラッグして別ヘックスへドロップすると移動できるようにする。
- 新規配置は従来どおりダブルタップ。パレットからのドラッグ配置は不要。地面の操作は変更しない。
- 移動操作はUndo/RedoとIndexedDB自動仮保存にも対応させる。
- これは次の実装要件として記録した段階で、まだコード変更・実機確認なし。


## 2026-12-04 オブジェクト長押しドラッグ移動 実装
- `tools/hex-map-editor/index.html` に配置済みオブジェクトの長押しドラッグ移動を追加。約450ms長押し後、8px超の移動で開始し、別ヘックスへドロップ。
- 短いタップは選択、新規配置は既存のダブルタップ。地面の操作とパレットからの配置操作は変更なし。
- Undo履歴とIndexedDB自動仮保存に対応。盤面外へのドロップ／pointercancelは元位置へ戻す。
- 実機確認は未実施。iPhone Safariでの長押し・スクロール干渉・重なり選択・Undo/Redo・復元を次に確認する。


## 2026-12-04 BGM OFF制御の実機確認・次回調査
- 共通管理の修正後、ユーザー実機確認で「MVは無音になった」ことを確認。MV側の修正は有効なので戻さない。
- ただし「インターミッション以降はBGMが流れる」問題が残る。
- 初期タイトル画面のBGM OFF設定は現状維持。初期値・初期表示・既存の音量演出を変更しない。
- 現在の audio-manager.js はBGM音源の play() をガードする。title-preview.html は title/story/intermission/MV音源を registerMany(..., "bgm") に登録している。
- したがって次は変更せず、インターミッション以降の音源が共通管理対象と同一か、bgmOn と ValdiaAudio.getBgmEnabled() の状態がずれていないか、別Audio要素／別ドキュメント／WebAudio経由の再生がないかを調査する。
- 調査対象：title-preview.html 全体の <audio、new Audio、.play()、.src、AudioContext、createMediaElementSource、setBgmEnabled、bgmOn、valdiaaudiochange。必要に応じてインターミッション／戦闘シーン側の音声処理も確認。
- まだ追加のコード変更・コミットなし。調査後に原因と最小修正案を提示し、承認を得てから実装する。


## 2026-12-04 BGM OFF残存原因の追加調査（コード静的確認）
- title-preview.html の戦闘開始処理は、iframe内の startBattleBgmFromTitleGesture が未定義の場合に警告を出すだけで、その後の待機ループでは startBattleStageFromTitle のみを待ち、BGMブリッジを再試行しない。
- iframeの game.js は battlePreviewBgm=0 を getBgmEnabled のfallback値として渡すだけ。localStorageに既存値があればfallbackは採用されない。
- そのため、iframe読込前にBGMブリッジが呼ばれた場合、親側OFF状態が子側へ渡らず、子側の保存済みON状態で戦闘BGMが始まる可能性がある。現時点ではコード上の有力原因であり、実機ログによる確定は未実施。
- インターミッション曲は親ページのaudio要素で、共通管理へ登録済み。戦闘BGMはiframe内の別audio要素で、別インスタンスのaudio-manager.jsに登録される。
- 最小修正案：iframeのstartBattleStageFromTitleが利用可能になるまで待つ間に、BGM/SEブリッジも必ず呼び出す（または準備完了後に一度だけ同期）。親の最新ON/OFF値を渡し、iframe側の初期設定・初期値は変更しない。実装前にユーザー承認を得る。
- コード変更・実機テストはまだ行っていない。


## 2026-12-05 PC版オブジェクトドラッグ＆ドロップ修正
- ユーザー確認：PCではオブジェクトをドラッグしてつかめるが、ドロップしても移動せず、カット＆ペースト相当の配置更新が起きない。
- 対象：`tools/hex-map-editor/index.html`（main）。
- 修正：ドロップ先ヘックスの取得を強化（SVG要素から親.cellをたどる）、ドラッグ中の盤面DOM再描画をやめて移動先を保持、pointer captureを追加。pointerup時にセル取得が一時的に失敗しても盤面内なら最後に検出したヘックスを使用。
- Undo履歴はドラッグ開始時ではなく、実際に別ヘックスへ移動するときだけ記録。スマホは従来どおりタップ選択・移動モード運用を維持（mouse以外は直接ドラッグ無効）。
- コミット：`174534b7ce8bee2c7e5a2710d57f07f634ecbed0`。
- GitHubから更新後のファイルを再取得し、6項目の静的確認（ヒット判定、ドロップ先fallback、履歴タイミング、pointer capture、スマホ分岐）を通過。
- 未確認：GitHub Pages反映、PCブラウザで実際にオブジェクトを別ヘックスへドロップ、Undo/Redo、スマホ操作の回帰確認。実機動作完了とは扱わない。

- 2026-12-05 追加確認：ユーザーがPC版でオブジェクトをドラッグ＆ドロップして移動できることを実機確認。PC移動機能は動作確認済みとして扱う。


## 2026-12-05 マスターパレット配置改善
- ユーザー要望：左サイドバーのマスターパレットと盤面が離れて使いづらい。オブジェクトサイズ調整の下にある空きスペースを活用したい。
- 対応：`tools/hex-map-editor/index.html` のマスターパレット全体（地面/オブジェクト切替、PNG登録、分類、並び順、一覧）を左サイドバーからメイン領域へ移動し、オブジェクトサイズ調整パネルの直下・盤面の直前に配置。
- PC：パレット一覧は複数列で表示し、一覧領域の最大高さを190pxとして内部スクロール可能にする。画像カードの高さを抑えて盤面スペースを確保。
- スマホ：3列表示、最大高さ230pxの内部スクロール。既存の操作イベントとパレット要素IDは維持。
- コミット：`c37f398ac5e2de8f57115a9f33ce237f2bb7ef30`。
- GitHubから再取得して、パレット移動位置、要素の重複なし、タブ/フィルター要素維持、PC/スマホCSSを静的確認済み。
- 未確認：GitHub Pages上の実表示・実操作。PCとスマホの両方で表示確認が必要。

- 2026-12-05 レイアウト変更をユーザー希望により取り消し。マスターパレットを元の左サイドバー（マップ設定の下）へ戻し、メイン領域下への移動と関連CSS変更を撤回。オブジェクト移動修正など、それ以前の機能変更は維持。コミット：`ce23110adc1b33aa6a10fa915318da43f0307414`。


## 2026-12-05 PC版マップ表示領域のコンパクト化
- ユーザー要望：スクリーンショットの赤枠で示した右側メイン領域内にマップ全体を収め、別画面のように下へ大きくはみ出さないようにしたい。左サイドバー（マップ設定・マスターパレット）は維持。
- 対応：`tools/hex-map-editor/index.html` のPCレイアウトをビューポート高に固定し、mainの縦方向overflowを抑制。マップ表示枠（boardWrap）は残り高さを使い、枠内でマップを中央表示。枠のmin-heightを0にして盤面が枠を押し広げないよう変更。
- PCウィンドウのリサイズ時にfitBoardを再実行。マップ行列サイズ変更時にも全体表示を再計算。オブジェクトサイズ調整パネルの表示/非表示で高さが変わる際も再フィット。
- スマホは従来どおり縦スクロールのレイアウトを維持し、マップ枠を55vh（最小320px）に設定。
- コミット：`5a6784b75d13176ba434a9c3bd2e33894e32ed9b`。
- GitHubから再取得し、PCビューポート制約、盤面残余領域利用、中央配置、スマホCSS、リサイズ時fitなど7項目の静的確認済み。
- 未確認：GitHub Pages反映後のPC実画面。赤枠内に収まるか、ズーム操作とスクロールが自然かをユーザー確認する。

- 2026-12-05 PCマップ枠が画面下へ押し出される問題を追加修正。原因はbodyが通常の文書フローのままで、.layoutの高さ指定とgridの行サイズが安定せず、main内のflexが残り高さを受け取れていなかった可能性。bodyをビューポート高の縦flexコンテナにし、headerを固定自然高、.layoutをflex残余領域＋grid-template-rows:minmax(0,1fr)に変更。mainはheight:auto/min-height:0で縮小可能に。スマホは従来の文書スクロールへ明示的に戻す。
- コミット：`d66ba731c4058b11b012ce002e3c456eb9899c6d`。GitHub再取得後、PC flex/grid構造、main縮小、盤面flex、スマホ復帰、fitBoard維持を静的確認。
- 未確認：GitHub Pages上のPC実機表示。ユーザーにCtrl+F5後、マップが操作欄の下の枠内に現れるか確認してもらう。

- 2026-12-05 オブジェクトサイズ調整パネルをコンパクト化。選択対象と倍率スライダーを横並びにし、重複説明文・過去の壊れた移動モード残骸HTMLを削除。操作ID（対象選択、スライダー、±ボタン、倍率表示）は維持。mainの縦gapも12pxから8pxへ縮小。SVG盤面にmax-width:100%; max-height:100%を設定し、boardWrapの内側に収まる上限を追加。スマホは対象選択とスライダーを折り返す。
- コミット：`7dc0c26665a0ddae15ca4680f07b0040eaf5376b`。GitHubから再取得し、パネルDOM、操作ID、旧壊れたHTML除去、PC/スマホCSS、SVG制約を静的確認。
- 未確認：Pages上での実表示・盤面操作。ユーザーにCtrl+F5後、オブジェクト選択時もマップ全体が表示枠に収まるか確認してもらう。

- 2026-12-05 マップ全体ズームバーの見た目を復旧・改善。元のHTML/JS機能（zoomSlider、zoomOut、zoomIn、zoomReset、fit、zoomLabel）は残っていたが、共通.rowのflex-wrap:wrapでスライダーが狭くなり見失いやすかった。専用.zoom-controlsを追加しPCでは横一列・スライダー可変幅110px以上、スマホではボタンとスライダーを折り返す。ズーム機能ロジックは変更なし。
- コミット：`41a827c0a9fe03c915179e798a837decc8ce1500`。再取得してズームUI要素とPC/スマホCSSを静的確認。

- 2026-12-05 ズームバーの視認性改善：ズーム操作列の先頭に「マップ倍率」ラベルを追加。ズームスライダーと±/100%/全体表示の既存ID・処理は維持。場所はPNG/マスター操作列の直下、オブジェクトサイズ調整欄の直上。
- 左右反転オブジェクトのドラッグ表示不具合を修正。makeDragGhost()のドラッグ中プレビューが常に元画像を表示していたため、元オブジェクトのflipXがtrueならゴーストにもscaleX(-1)を適用。配置済みオブジェクトの描画変換と移動処理は維持。
- コミット：`55a4e5b112ac195557c3cf08d6544bc51ba99a50`。GitHub再取得後、ラベル・ズームスライダー・反転ゴースト・本体反転・移動ロジックを静的確認。実ブラウザでの操作確認は未実施。

- 2026-12-05 選択中オブジェクトの視認性改善：黄色の矩形点線枠を廃止し、選択中の画像アルファ形状に沿う赤い外側発光へ変更。SVG filterでSourceAlphaをぼかし、赤色を合成した後SourceGraphicを重ねるため、元画像の色・絵柄を保持。選択判定は従来のselectedAtCell===oを維持し、選択解除で発光も消える。反転画像にも画像フィルターとして適用。
- コミット：`92ef93f34dc960741f5fe23a8d1faa3f5c907e4e`。GitHubから再取得してフィルター定義・選択適用・元画像合成・旧枠除去を静的確認。ブラウザ実機での見た目確認は未実施。


## 2026-12-05 追加：マップ倍率スライダーの上下ドラッグ
- `tools/hex-map-editor/index.html` のマップ倍率スライダーに、つまみを押したまま上下へドラッグすると倍率が変わる操作を追加。
- 上下操作はドラッグ開始時の倍率を基準にし、上へ動かすと拡大、下へ動かすと縮小。感度は1pxあたり0.4%ポイント。
- 従来の左右スライダー操作、＋／－、等倍、全体表示は維持。
- GitHub commit: `3031028874bbcdd732464864d88c3170fb71fd10`
- 実ブラウザでの操作確認は未実施。PC・スマホで `Ctrl+F5`（スマホは再読み込み）後に確認する。


## 2026-12-05 復旧対応
- ユーザーから倍率操作追加後もエディタ操作全般が動作しないとの報告。
- 切り分けのため `tools/hex-map-editor/index.html` を、直近で操作系が安定していたコミット `d4f137146f9b10aeb8571a68cf2b3d1e981ca6ca` の内容へ復元。
- これにより直近追加の選択オブジェクト赤発光と、スライダー上下ドラッグ操作は一旦取り下げ。既存のマップ編集・左右スライダー・右クリックパン等を優先して復旧。
- 復旧コミット: `df2491d4fa2e0a2c69f9c6d66584a1759386f260`
- JavaScript構文検査は成功。実ブラウザの動作確認はユーザー確認待ち。


## 2026-12-05 マウス操作の整理
- ユーザー希望により、中央マウスボタンの長押し操作は採用しない。右クリック長押し＋ドラッグをマップ移動専用として維持。
- マップ表示枠上でマウスホイールを回すと倍率変更（上回転で拡大、下回転で縮小）。ホイール操作は表示枠内のみで有効にし、ページスクロールと混ざらないようにする。
- 既存のズームスライダー、＋／－、等倍、全体表示は維持。中央ボタン押し込みには機能を割り当てない。
- 実ブラウザ確認は未実施。PCでホイール倍率、右クリックドラッグ移動、中央ボタン無操作、既存ズームボタンを確認する。


## 2026-12-05 オブジェクト選択時に倍率が全体表示へ戻る問題
- 原因：`showCell()` がオブジェクトサイズ調整欄の表示／非表示切替時に `fitBoard()` を呼んでいた。オブジェクトを選ぶと調整欄が表示され、そのたびに `fitBoard()` が `setZoom(minZoom)` を実行し、現在倍率が全体表示倍率へ上書きされていた。
- 修正：セル選択に伴う調整欄の表示／非表示では自動フィットを実行しない。現在の倍率を維持する。明示的な「全体表示」、初期表示、ウィンドウリサイズ時のフィット処理は維持。
- JavaScript構文検査成功。GitHub再取得で反映を確認。実ブラウザ確認はユーザー待ち。


## 2026-12-05 ドラッグ中オブジェクトの倍率ずれ修正
- 原因：盤面SVGは`state.zoom`で表示倍率が適用される一方、ドラッグ中の仮画像（fixed要素）は元のマップ座標サイズで表示されていた。
- 修正：ドラッグ仮画像の幅・高さを`objectSize(o,t)`に現在の`state.zoom`を乗じ、盤面上のオブジェクトと同じ画面上サイズにする。既存の個別サイズ倍率・左右反転は維持。
- JavaScript構文検査成功。GitHub再取得確認は次工程。実ブラウザ確認はユーザー待ち。


## 2026-12-05 選択オブジェクトの輪郭発光
- 選択時の黄色い点線矩形枠とセル黄色枠を廃止。選択中のオブジェクト画像のアルファ形状からSVGフィルターで金色の柔らかな輪郭光を生成する。
- 画像の透明部分を利用するため、テント等の輪郭に沿って発光。選択中の画像だけに適用し、通常画像・夜間トーンは元画像側で維持。複数オブジェクト時は選択中の1つのみ発光。
- JavaScript構文検査成功。実ブラウザでの見た目・SVGフィルター対応確認はユーザー待ち。


## 2026-12-05 選択オブジェクト発光の視認性調整
- ユーザー確認で発光が見えにくいとの報告。
- 選択オブジェクトのSVG発光を強化：輪郭拡張radius 3→6、ぼかし3.5→6、金色の不透明度0.95→1、フィルター領域を220%→300%に拡張。
- GitHubへ保存。実ブラウザでの見え方は未確認。Ctrl+F5で再確認が必要。


## 2026-12-05 選択オブジェクト発光をさらに強化
- 前回の強化後も発光が控えめで、目を凝らさないと見えないとのユーザー報告。
- 黄色枠には戻さず、輪郭の金色オーラをさらに強化：輪郭拡張radius 6→10、ぼかし6→9、色を明るい金色#ffbf24に変更、フィルター範囲を300%→460%へ拡張。
- GitHubへ保存。実ブラウザの描画確認は未実施。


## 2026-12-05 オブジェクトのカット＆ペースト位置表示
- 選択中オブジェクトをCtrl+Xで切り取り、Ctrl+Vで貼り付けモードに入る操作を追加。
- 貼り付けモード中はポインター直下の中心ヘックスを赤い半透明塗り＋太い赤輪郭で表示。盤面クリックで貼り付け、Escでキャンセル。
- 元のオブジェクト属性（サイズ・左右反転・オフセット）を保持して配置。Undo履歴と自動保存も実行。
- 切り取り・貼り付けの実ブラウザ動作は未確認。PCでCtrl+X→Ctrl+V→赤いヘックス確認→クリック配置、Escキャンセル、Undoを確認する。


## 2026-12-05 貼り付け先ヘックスの視認性強化
- ユーザーから、Ctrl+X／Ctrl+Vの貼り付け先を示す赤いヘックスが見えにくいとの報告。
- `tools/hex-map-editor/index.html` の貼り付け先表示を強化。ヘックス内部の赤い半透明塗りを不透明度0.10→0.32、輪郭を#ff3030・幅10→#ff1717・幅16へ変更。
- 貼り付け位置の判定・クリック確定・Escキャンセル・Undo・自動保存は変更なし。
- コミット: `0cab9a09ba22907e1b1b4bcb952addeae8632952`。
- 実ブラウザでの視認性・操作確認は未実施。PCでCtrl+X→Ctrl+V後、赤いヘックスが画像の上から十分見えるか確認する。


## 2026-12-05 発光オブジェクト分類の新設
- ユーザー要望により、マスターパレットの分類に「発光オブジェクト」を追加。
- 内部分類キーは `light`。パレットの分類フィルター・表示ラベルにも反映。
- オブジェクト登録時に分類「発光オブジェクト」を選ぶと、`lightSource: true`、`glowColor: #ff9a3c`、`glowRadius: 1.35`、`glowIntensity: 0.72` を自動付与。既存の夜間描画処理が光源本体を暗くせず、周囲に暖色の光と揺らぎを描画する。
- 地面登録時には発光設定を付与しない。
- 変更ファイル: `tools/hex-map-editor/index.html`
- コミット: `7c443fbc6219806e46613b711a8e601232d26f83`。
- ブラウザ実機確認は未実施。分類追加と登録時メタデータ付与の静的確認を行い、次にユーザーが焚火PNGをオブジェクト登録する際に分類を選択して確認する。
