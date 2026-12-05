# ヘックスマップ・共通マスター保存庫 登録手順

最終更新: 2026-12-05

## 目的

マップエディタのマスター画像をPC・スマートフォンで共通利用する。マップデータには画像そのものを埋め込まず、マスターIDを参照させる。画像本体はGitHubの共通保存庫に置く。

## 保存先

- 一覧: `maps/terrain/masters/library-index.json`
- 画像: `maps/terrain/masters/objects/<マスターID>.png`（オブジェクトの場合）
- 追加時の受け渡し用: `maps/terrain/masters/incoming/objects/`
- 読み込み側: `tools/hex-map-editor/index.html`

## 新しいオブジェクトを登録する手順

1. 元画像を確認する。透過PNGを基本とし、透明部分・切れ・余白・表示サイズを確認する。
2. マスターIDを一意に決める。例: `obj-campfire-large-a`。一度公開したIDは、別の画像に使い回さない。
3. 画像を `maps/terrain/masters/objects/` に保存する。転送や表示負荷に合わせて縮小する場合は、元画像を別途保持し、縮小したことと実寸を記録する。ピクセルアートは原則ニアレストネイバーで縮小し、輪郭・透過を確認する。
4. `library-index.json` の `tiles` 配列にエントリーを1件追加する。最低限 `id`、`name`、`type`、`size`、`kind`、`width`、`height`、`image` を正しく設定する。光源オブジェクトの場合は `lightSource`、`glowColor`、`glowRadius`、`glowIntensity` も設定する。
5. 画像ファイルと一覧JSONを同じコミットでGitHubの `main` に登録する。一覧だけ、または画像だけを先に公開しない。
6. GitHub上で、一覧のID・画像パス・画像ファイルの3点が揃っていることを確認する。
7. PCとスマートフォンのマップエディタを再読み込みし、パレットに表示されることを確認する。表示名・透過・大きさ・夜間表示も確認する。

## エディタ側の読み込み仕様（現行実装）

`tools/hex-map-editor/index.html` の `loadRemoteLibrary()` が起動時に次を実行する。

- `../../maps/terrain/masters/library-index.json` を `cache: "no-cache"` で取得する。
- `tiles` の各項目について、`image` を `../../maps/terrain/masters/` から取得するための `src` に変換する。
- `image` と `dataUrl` を除いたマスター情報を `dbPut()` でIndexedDBへ保存する。
- 初期化後にIndexedDBからマスターを読み、パレットを描画する。
- GitHubから取得できない場合は、ブラウザ内に保存済みのマスターを使う。

このため、共通保存庫への登録後は通常、SafariのWebサイトデータを消す必要はない。まずエディタを再読み込みして、起動時の「GitHubからマスター○件を読み込んだよ」という表示を確認する。表示されない場合は、コンソールや通信エラーを確認してから対処する。ブラウザデータ削除は最初の手段にしない。

## 今回の登録実績（2026-12-05）

- ID: `obj-campfire-large-a`
- 分類: `light`（光源オブジェクト）
- サイズ区分: `medium`
- 公開画像: `maps/terrain/masters/objects/obj-campfire-large-a.png`
- 一覧: `maps/terrain/masters/library-index.json`
- 画像は元の1261×1247から128×127へニアレストネイバー縮小した版。表示品質・サイズは実機で確認し、必要なら差し替える。
- 受け渡し用の元データは `maps/terrain/masters/incoming/objects/` に保持。

## 再発防止ルール

- 共通保存庫に登録したと説明する前に、GitHub上の一覧と画像ファイルの両方を確認する。
- PC・スマホ共通利用の根拠は、GitHubの公開ファイルとエディタの起動時読み込み処理。実機表示確認が済むまでは「登録済み・端末表示未確認」と区別する。
- ブラウザ内だけに保存した状態を「共通保存庫に登録済み」と呼ばない。
- 今後の登録では、作業手順・ファイルパス・マスターID・画像サイズ・確認結果をこの文書に追記する。
