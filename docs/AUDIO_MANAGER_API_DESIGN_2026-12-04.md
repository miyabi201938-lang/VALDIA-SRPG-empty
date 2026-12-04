# 共通音声API設計（2026-12-04）

## 方針
`audio-manager.js` を各ページ/iframe内の音声管理の唯一の窓口にする。画面側は「どの曲・効果音を、いつ鳴らすか」を指定し、設定値・音源登録・再生ゲート・停止/一時停止・SE出力先は共通管理へ委譲する。

注意：親ページとiframeはJavaScript実行環境が別なので、同じファイルを読み込んでもmanagerインスタンスは別々。BGM/SE設定値は既存localStorageキーで共有し、親からiframeへの開始時同期は明示的に行う。managerを単一インスタンスと誤認しない。

## 提案API（実装前の仕様）
### 設定
- `getBgmEnabled(fallback)` / `getSeEnabled(fallback)`
- `setBgmEnabled(enabled, persist=true)` / `setSeEnabled(enabled, persist=true)`
- `onChange(callback)` または既存の `valdiaaudiochange` イベント
- 既存localStorageキーとタイトル初期BGM OFFのfallbackを維持。既存キー名・保存形式は変更しない。

### BGM
- `registerBgm(id, audio, options)`：音源をIDで登録。音量・loop等の初期設定を一元化。
- `playBgm(id, options)`：現在の設定を確認してから再生。OFF時は可聴再生しない。必要な場合だけ開始位置/再生位置を指定。
- `stopBgm(options)`：停止。既定は再生位置を維持するかリセットするかを明示する。シーン切替は原則停止＋必要な時だけreset。
- `pauseBgm()` / `resumeBgm()`：バックグラウンド移行用。復帰時はOFF設定なら再開しない。
- `setBgmScene(sceneId)`：sceneIdと登録音源の対応表をmanager側に置く。既存のtitle/story/intermission/battle/mv/silentを維持。
- MVなど特殊演出の音量フェードは `setBgmVolume(id, volume)` で行う。ON/OFF設定を音量0で代用しない。

### SE
- `registerSe(id, audio, options)`：鉛筆音などHTMLAudio型SEを登録。
- `playSe(id, options)` / `stopSe(id, options)`：再生要求時と再生中の両方でSE設定を保証。
- Web Audio型SEはmanagerが提供する共通AudioContextとSE専用GainNodeを必ず経由する。画面側で独自AudioContextを生成しない。
- 既存の `getAudioContext()` / `getSeDestination()` は移行期間中の互換APIとして残し、最終的にmanager経由のSE生成APIへ統一する。別AudioContextを渡した場合にSEバスを迂回する現状の仕様は廃止対象。

## 移行上の必須ルール
1. 画面コードからBGM/SE音源の `.play()` を直接呼ばない。
2. 画面コードからBGM/SE音源の `.muted` を直接変更しない。ON/OFFはmanagerだけが制御。
3. 音量変更は演出上必要な音量カーブに限定し、ON/OFF制御と混ぜない。
4. 同じ音源を二重登録しない。IDはページ内で一意にする。
5. BGM OFF中のplay要求は無音再生に頼らず、managerが拒否する。ONに戻した際の再開は画面の状態と演出仕様に基づき明示する。
6. SE OFFは新規SEを拒否し、登録済みHTMLAudioとWeb Audioの再生中SEも確実に無音化する。
7. managerが作るAudioContextはユーザー操作時にresumeする。非同期resume完了前に音源を開始しない。
8. iframe開始時は親のBGM/SE状態を読み取り、子側の初期化fallbackに渡す。子の保存値だけに任せない。親の変更イベントも必要なタイミングで子へ伝える。
9. ページ非表示時のpauseと復帰時のresumeはmanager APIを使う。二重イベントで二重再生しないよう冪等にする。

## 既存仕様として維持するもの
- タイトル画面の初期BGM OFF。
- 既存のBGM/SE ON/OFF保存キーとUI表示。
- タイトル、序文、MV、ナレーション、インターミッション、戦闘の曲と遷移順。
- MV音声の無音事前準備、映像に合わせた開始タイミング、約220msの音量フェード、音量上限0.82。
- 鉛筆SEの0.6倍速、ループ区間、序文表示との同期。
- バックグラウンド移行時の再生位置保持と復帰挙動。

## 段階実装・QA順
### Phase 1：共通APIを追加
現行APIと併存できる形で追加し、まだ画面側の呼び出しを変更しない。API単体のOFF/ON、pause/resume、音量フェードを確認。

### Phase 2：戦闘側BGM
`game.js` の5音源を登録し、`setMusicScene` と各直接再生/停止をmanager APIに置換。戦闘単体でBGM ON/OFF、シーン切替、バックグラウンド復帰を確認。

### Phase 3：タイトル側BGM
`title-preview.html` の直接再生箇所を置換。タイトル初期OFF、インターミッションOFF、MVフェード、ストーリー復帰を確認。

### Phase 4：SE
鉛筆音Audio、タイトルchime、戦闘決定音を統合。SE ON/OFFの切替時に再生中の音も含めて確認。

### Phase 5：iframe同期・全体QA
親子の設定同期、連続タップ、画面遷移、ページhide/show、MV中のON/OFFをスマホ実機で確認。

## 今回の作業
コード変更なし。既存実装を読み直し、API設計と移行順を文書化した。仕様確定後に小さな段階で実装し、各段階で実機テストする。
