# タイトル画面 NEW GAME 初期化エラー修正・トラブルシューティング記録（2026-12-04）

## 結果
- 正式版 `title-preview.html` に修正を反映。
- 正式反映コミット：`844cb90c3b0d35514fbe1fae5572d7a177429676`
- GitHubから再取得し、SEボタンの宣言が最初の参照より前にあることを確認。
- ユーザー実機で「直ってる！」と動作確認済み。
- 修正前の正式版原本はGitHubのコミット履歴に残る。

## 発生していた症状
- タイトル画面は表示される。
- NEW GAMEを押しても序文・オープニングへ進まない。
- 最小HTMLのタップテストではボタン操作が正常。
- 入力診断ページでは「NEW GAMEのタップを受信」と表示され、iPhoneのタップとボタン自体は正常と確認できた。

## 原因
`title-preview.html` のインラインJavaScript初期化順序に問題があった。

```js
const bgmToggle = document.getElementById('bgmToggle');
// この位置で seToggle を参照していた
seToggle.textContent = seOn ? '♪ SE：ON' : '♪ SE：OFF';

// 本来は先に必要だった宣言
const seToggle = document.getElementById('seToggle');
```

`const` の宣言前に参照していたため、JavaScriptの一時的なデッドゾーン（TDZ）に入り、初期化中に `ReferenceError` が発生する。結果として後続のNEW GAMEクリックハンドラー登録まで到達しなかった。

## 修正内容
- `const seToggle=document.getElementById('seToggle');` を `bgmToggle` の取得直後へ移動。
- SEボタンの初期表示・イベント登録より前に要素参照を確立。
- それ以外の処理は変更せず、差分を最小化。
- BGM初期OFFの既存仕様は維持。

## 切り分け手順と学び
1. 最小HTMLでGitHub PagesとiPhoneのタップ動作を確認。
2. 入力診断でNEW GAMEのタップ受信を確認。
3. 元HTMLと外部JavaScriptファイルの構文検査を実施。構文エラーは検出されなかった。
4. インラインスクリプト冒頭の初期化順序を追跡し、SE要素の宣言前参照を発見。
5. 試験コピーで宣言順だけを修正し、ユーザー実機で進行を確認。
6. 同じ修正を正式版へ反映し、GitHubから再取得して順序を再確認。

## 今後のトラブルシューティング指針
- 「タップできない」と見えても、最初に入力経路とJavaScript初期化を分けて調べる。
- 画面表示後に操作だけ反応しない場合、イベントハンドラー登録前の例外を疑う。
- `const` / `let` は宣言前に参照しない。初期化処理ではDOM要素の取得を先にまとめる。
- 構文検査が通っても、実行時エラーや初期化順序の問題は残り得る。
- 試験版で原因を確認してから正式版へ最小差分を反映する。
- GitHub保存後は必ず再取得し、実機確認とコード確認を分けて記録する。

## 関連
- 正式ファイル：`title-preview.html`
- 診断用一時ページは本記録の作成後に削除する。
