# 音声管理統合監査（2026-12-04）

## 目的
BGM/SEのON/OFF、再生、停止、音量を `audio-manager.js` に集約し、タイトル・序文・MV・インターミッション・戦闘で同じ設定を使う。既存の曲、演出、再生タイミングは維持する。

## 現状
- `audio-manager.js` はBGM/SEの設定値、localStorage、音源登録、BGMの直接playガード、Web AudioのSE出力先を管理している。
- ただし、共通管理は主にミュートと設定値の同期であり、曲の選択・再生・停止・シーン遷移は各画面側に残っている。
- `game.js` は独自に5つのBGM音源（title/story/intermission/battle/MV）を生成し、`musicScene` と `setMusicScene()` で再生を管理している。
- `title-preview.html` は独自にtitle/story/intermission/MV音源を操作し、`playPreviewTrack()`、`setPreviewScene()`、ライフサイクル復帰処理などから直接 `.play()` を呼んでいる。
- タイトル側SEはWeb Audioの効果音（`chime()`）と鉛筆音Audio要素の両方がある。戦闘側にもWeb AudioのSE処理がある。
- `opening-mv/03_archer_volley/player.js` 等のMV演出用プレイヤーは別途確認対象だが、今回の音声再生検索では直接Audio再生は検出されなかった。

## 主な移行対象
1. `title-preview.html`
   - 直接BGM再生：`playPreviewTrack`、`setPreviewScene`、`startStoryBgmFromGesture`、MV音声開始、画面復帰、タイトル復帰。
   - SE：Web Audioのchimeと鉛筆音Audio要素。鉛筆音の事前再生・ミュート解除・停止を共通SE管理のAPIへ整理する。
2. `game.js`
   - `musicScene`、`getSceneTrack`、`tryPlaySceneBgm`、`setMusicScene`、各stop関数、ライフサイクル処理、戦闘開始ブリッジを共通管理へ移行。
   - 戦闘SEのWeb Audio出力も共通SEバスに統一する。
3. `audio-manager.js`
   - 設定管理に加え、BGMシーン選択・再生・停止・一時停止/再開、SE再生/出力管理のAPIを設計する。
   - Audio要素の直接playをガードするだけでなく、OFF時の再生要求を確実に拒否し、ON復帰時の挙動を明示する。
4. 旧アーカイブ
   - `archive/old-test-entrances/title-preview.html` に旧式の直接再生処理が残る。現行画面の移行とは分離し、現行で参照されていないことを確認してから扱う。

## 不具合との関係で注意する点
- `game.js` は `battlePreviewBgm` クエリを初期値のfallbackとして使用し、既存localStorage設定があればそちらを優先する。親ページとiframeの設定同期は別途検証が必要。
- `title-preview.html` は `bgmOn` / `seOn` のローカル変数も持つ。共通管理のイベント通知とローカル変数がずれないよう、共通管理を唯一の参照元にする。
- `title-preview.html` ではSEの鉛筆音を事前にmutedで再生し、演出開始時に `muted=false` にしている。共通SE管理の状態を上書きしないよう変更が必要。
- MVの音量フェード（音量カーブ）と再生位置を維持する。BGM OFFは音量0だけでなく共通ミュート/再生ゲートでも保証する。
- 初期設定は変更しない。タイトル初期BGM OFF、SEの既存初期値、既存の演出仕様を勝手に変更しない。

## 推奨移行順
1. 共通APIの仕様を固める（まだ実装変更しない）。
2. `game.js` のBGM管理を共通APIへ移行し、戦闘単体でON/OFFを確認。
3. `title-preview.html` のBGM管理を共通APIへ移行。
4. SE（Web Audio、鉛筆音、メニュー音）を共通APIへ移行。
5. 親ページ/iframe間の設定同期、ライフサイクル復帰、MV音量演出を実機確認。
6. 旧直接再生処理が現行経路に残っていないか再検索する。

## 今回の変更範囲
監査のみ。実行コードは変更していない。次工程は共通API設計と段階的移行。
