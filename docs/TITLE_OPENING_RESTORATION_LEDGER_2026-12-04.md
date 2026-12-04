# タイトル・オープニング完全復元台帳（2026-12-04）

## 保全方針
- 作業先：`VALDIA-SRPG-empty/main`。公開版・旧repoは触らない。
- 正式復元の基準候補は既存の `title-preview.html`。新規の `title-preview-rebuild.html` は導線確認用の試作で、過去仕様を完全再現していない。正式仕様の根拠にしない。
- 原本・素材・専用プレイヤーは削除／上書きしない。実機未確認を完成扱いしない。

## 現存する主要資産
- `title-preview.html`（約52KB）：タイトル、序文、MV①〜③接続、世界情勢文、インターミッション、戦闘プレビュー導線。
- `audio-manager.js`：BGM/SE設定・ミュートゲート・共通BGM API。
- `opening-mv/scenes.js`：MV①②③の素材・タイミング設定。
- `opening-mv-player.js`：2枚画像レイヤーのフレーム再生・クロスフェード。
- `opening-mv/03_archer_volley/player.js`：MV③専用ズーム・火の粉・フラッシュ。
- `opening-mv/02_sword_clash/SCENE_PROGRESS.md`：顔アップ・幕めくり・剣戟の履歴。
- `TITLE_SCREEN_TEST_PROGRESS.md`：タイトル・序文・音声・スキップ等の詳細履歴。
- タイトルマスター5点：`assets/title-screen/`（背景、ロゴ、NEW GAME、LOAD GAME、OPTIONS）。
- 顔アップ専用画像：`opening-mv/02_sword_clash/a_close_up_dramatic_sepia_toned_illustration_in_t.png`。
- MV①：足元静止GIF＋進軍GIF。MV②：剣戟4枚PNG。MV③：弓兵4枚PNG。MV④：燃える民家4枚PNG（専用player接続は未確認）。

## タイトル画面の現行CSS値（title-preview.html実測）
- ステージ：中央固定16:9、幅 `min(100vw,177.7778dvh)`、高さ `min(56.25vw,100dvh)`。
- 背景：全面、cover、明るさ0.82。
- ロゴ：中央、上端4%、幅105%、最大高さ48%。
- メニュー：中央、上端54%、幅33%。スマホ幅700px以下は幅35%、上端53%、間隔1.3%。
- 横向き低画面：ロゴ上端3%、幅85%、最大高さ45%。メニュー上端50%、幅31%、間隔1%。
- BGM/SEボタン：右下固定。スマホ縦は16:9背景下の黒余白に縦配置。
- スキップ：オープニング中のみ右上。タイトル・LOAD・OPTIONSでは非表示。タイトルへ戻るは左上。
- ロゴとメニューは背景へ焼き込まず、個別の透過マスター素材を使う。
- 上記はコード上の実測値。過去の最終見た目と一致するかはスクリーンショット照合が必要。

## タイトル操作・音声
- NEW GAME／LOAD GAME／OPTIONS選択時：ボタン3回発光点滅→約320ms待機→約1.7秒のシンバル風「ジャーン」。音の立ち上がり約650ms後にタイトルを約1.15秒でフェードアウト。
- SE OFFでも視覚演出・遷移は動作し、SEのみ無音。
- タイトルBGM初期値は必ずOFF。タイトル曲は `帝国の黄昏.mp3`。
- SEはBGMと独立。追加時の初期値はON。現行コードは保存済み設定を読み込む。
- NEW GAME後の序文中は無音。世界情勢文はBGM ON時のみ `Storm Before the Battle.mp3`。インターミッション曲は `インターミッション.mp3`。
- MV音源は `鉄と灰 - Chant Take 2.mp3`。進軍映像開始に合わせて音量を上げる。
- OFF時にタイトル曲やMV曲が勝手に鳴らないこと。音声設定と再生処理の二重管理は再発防止対象。

## NEW GAME序文
- 採用文言：**「誇りと信念に生きた者達への、鎮魂のために。」**
- 黒背景、金色・太字・大きめの1行表示。一文字ずつ表示。
- タイプ音ではなく鉛筆／紙擦り風SE。SE OFFなら鳴らさない。
- 現行コードの文字間隔：通常440ms、読点1200ms、句点1040ms、開始遅延300ms。過去の270〜330ms案も履歴にあるため最終承認値は実機照合。
- 完了後にユーザー操作で進行。文字は左から砂のように消え、小粒子を伴う。
- フェード後1秒でMV開始。
- オープニングスキップは確認ダイアログ付き。序文・ストーリー・MV中に表示。押下時はタイマーと音声を止めてインターミッションへ。
- 「タイトルに戻る」はMV・音声・タイマー・選択状態を解除し、タイトルを復帰。

## MV① 進軍
- 足元静止GIF 500ms → `valdia_march_pan_test.gif` を1回再生。
- 進軍GIFは640×360、47フレーム、合計8,640ms、ループなし。足元静止から進軍へ切替時にMV音源を開始。
- 終盤でフェードしMV②へ。原画GIFは保持。

## MV② 剣の攻防・顔アップ
- 顔アップ専用画像を左右パネルで表示。左兵士→右兵士の順に黒幕を外側へめくる。左右の斜め境界を共通ヒンジにする。
- 現行manifest値：めくり各1,100ms、左右間300ms、両者の顔を見せる間1,500ms。
- その後、剣戟順は01→02→03→01→02→03→01→02→03→04。
- 各カット保持600ms、切替100ms。3巡目の攻防後に追加450ms。最終04は1,000ms保持、180ms後に短い白フラッシュ。
- 古い履歴には最終04を500ms保持・900msフェード等の試作値もある。現行manifestを本編復元基準とし、古い案へ戻さない。

## MV③ 弓兵の一斉射撃
- 必ず専用player `opening-mv/03_archer_volley/player.js` を使う。単純な画像順送りで代用しない。
- 現行本編値：Frame1を2,000ms保持→3,200msで3倍・下寄せ55%へズーム→3,000ms保持。
- Frame2は同じ拡大状態から2,000ms保持→6,000msで全景へ戻る。全景保持4,200ms。
- Frame2の火の粉380個。小さな暖色粒子が揺れながら上から降り、粒ごとに寿命を持つ。
- Frame3は3,000ms、Frame2の火の粉を即時消去。
- Frame4は3,000ms。着弾フラッシュ後、約1,300msで天幕・建物の炎付近から火の粉70個を上昇。
- SEなし。Frame1〜4は原画カラーを保持し、セピアフィルターを重ねない。
- 注意：単独previewでは2.7倍・下寄せ40%等の試写値も記録されている。本編manifest/playerは3倍・55%。混同しない。

## MV④ 燃える民家
- 画像4枚：`04_0001_master.png`〜`04_0004.png`。
- 2026-12-03指定：Frame1はセピア・火なし、Frame2で色味を増す、Frame3で兵士が接近、Frame4で民家が燃える。避難者の方向・姿勢を多様にし、子どもを抱える人や倒れた人も描く。宗教的シンボルなし。
- 現時点で専用player／manifest登録／本編接続は確認できていない。画像素材の存在と再生実装を区別する。

## 世界情勢・インターミッション
- MV終了後の文言：`戦乱続くエルノヴァ大陸に、いまだかつてない戦乱が起ころうとしていた。`
- BGM ON時のみ `Storm Before the Battle.mp3`。
- インターミッション仮画面：装備変更／能力強化／アイテム管理／能力確認／ジョブチェンジ／システムメニュー／戦いへ。
- 戦いへ→第1戦の状況→作戦目標／勝利条件／敗北条件→戦闘開始。
- `title-preview.html` は `index.html?battlePreview=1` への接続と、BGM/SE設定をiframeへ渡すブリッジを含む。

## 音声管理の注意（2026-12-04監査）
- `audio-manager.js` は設定値・localStorage・Audio登録・BGM直接playガード・BGM scene API・SE busを持つ。
- ただし監査時点でgame.jsとtitle-preview.htmlにはシーン選択・再生処理が残り、完全な単一管理ではない。
- 監査資料：`docs/AUDIO_SYSTEM_INTEGRATION_AUDIT_2026-12-04.md`。設計→段階移行→実機確認の順で行い、演出復元と同時に大改修しない。
- タイトル初期BGM OFFを守る。OFF時にNEW GAMEでタイトル／MV音声が勝手に鳴らないこと。

## 新規試作ページの扱い
- `title-preview-rebuild.html` はNEW GAME押下・序文導線の独立確認用。過去のタイトル配置、顔アップ、MV③専用player、スキップ／BGM／SE制御、インターミッション接続を完全再現していない。
- 正式な復元元にしない。既存 `title-preview.html` を複製して復元するか、現行ページを段階的に修正する。
- 既存コード・素材は維持する。

## 復元手順
1. 台帳と既存コード／進捗ファイルを照合して仕様を凍結。
2. 既存title-preview.htmlを別名へ複製し、まずタイトル画面の配置・サイズだけ復元。
3. スマホ縦／横／PCでタイトル、BGM/SE、スキップ位置を確認。
4. 序文・鉛筆音・砂化フェードを確認。
5. MV①→MV②顔アップ→剣戟→MV③専用playerの順に復元。音声同期は別工程。
6. MV④は専用player未確認のため、演出仕様を照合してから新規実装。
7. 世界情勢文→インターミッション→戦闘プレビュー接続を確認。
8. 各段階でGitHub保存後に同じファイルを再取得し、構文・実機確認を記録。
9. 復元版が承認されるまで旧ファイルを削除・上書きしない。

## 参照
`title-preview.html`、`TITLE_SCREEN_TEST_PROGRESS.md`、`opening-mv/scenes.js`、`opening-mv-player.js`、`opening-mv/03_archer_volley/player.js`、`opening-mv/02_sword_clash/SCENE_PROGRESS.md`、`opening-mv/01_marching/README.md`、`opening-mv/03_archer_volley/SCENE_PROGRESS.md`、`opening-mv/04_burning_houses/README.md`、`docs/AUDIO_SYSTEM_INTEGRATION_AUDIT_2026-12-04.md`
