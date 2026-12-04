# GitHub Pages デプロイ障害・復旧記録（2026-12-04）

## 発生した問題
GitHub Pages の Deploy ステップで、同一 workflow run 内に同名の `github-pages` artifact が複数見つかり、デプロイが停止した。

エラー：
`Multiple artifacts named "github-pages" were unexpectedly found for this workflow run. Artifact count is 2.`

## 原因
`upload-pages-artifact` が作成する artifact 名が固定の `github-pages` のままで、同じ run の再試行などで同名 artifact が複数残ると、`deploy-pages` が対象を一意に選べない状態になっていた。

## 修正
対象：`.github/workflows/deploy.yml`

- Upload 側：`name: github-pages-${{ github.run_attempt }}`
- Deploy 側：`artifact_name: github-pages-${{ github.run_attempt }}`

Upload と Deploy の両方で、同じ run attempt に対応する名前を明示する。
注意：Upload 側の入力名は `name`、Deploy 側の入力名は `artifact_name`。混同しないこと。

## 復旧確認
- 修正コミット：`e3c4ae7a5c800550ceb372dfe940aad5b9b6866b`
- 成功 run：#615 / ID `47357037629`
- 結果：completed / success
- 成功 run の artifact：`github-pages-1` が1個
- artifact ID：`15853666469`
- サイズ：164,862,272 bytes
- Deploy job の Checkout / Upload static site / Deploy が成功

## 重複 artifact の棚卸し
- 失敗 run #613 / ID `47351728917` に、同名 `github-pages` artifact が2個存在することを確認。
  - `15852170751`（14:29:49Z 作成）
  - `15848369142`（14:14:14Z 作成）
- 失敗 run #614 / ID `47355133995` に `github-pages` artifact が1個存在。
  - `15852707656`
- 成功 run #615 の artifact は削除対象にしない。

## 削除状況・注意
今回利用できた GitHub 接続機能では artifact の一覧取得は可能だが、artifact を削除する操作は提供されていない。そのため、上記の古い artifact は一覧上で確認しただけで、削除は未実施。
GitHub の Actions > Artifacts から削除操作が可能な権限で、失敗 run #613 の古い artifact（特に ID `15848369142`）を確認して整理する。成功 run #615 の artifact は残す。
artifact は run ごとに独立しているため、別 run の artifact が複数存在すること自体は、今回の同一 run 内重複エラーとは別問題。

## 再発防止
1. Upload と Deploy の artifact 名を必ず同じ run attempt 由来にする。
2. workflow を変更したら、Actions の run 結果を確認する。
3. 成功 run の artifact 数が1個であることを確認する。
4. 失敗 run の artifact を整理するときは、成功 run の artifact ID と取り違えない。
