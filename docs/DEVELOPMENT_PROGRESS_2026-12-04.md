# 開発進捗メモ（2026-12-04）

## GitHub Pages 公開基盤
<badge>復旧確認済み</badge>

- 対象リポジトリ：`miyabi201938-lang/VALDIA-SRPG-empty`
- 対象ブランチ：`main`
- `.github/workflows/deploy.yml` の artifact 名を run attempt ごとに分離。
- Upload 側は `name: github-pages-${{ github.run_attempt }}`、Deploy 側は `artifact_name: github-pages-${{ github.run_attempt }}`。
- 修正コミット：`e3c4ae7a5c800550ceb372dfe940aad5b9b6866b`
- Actions run #615（ID `47357037629`）：成功。Checkout / Upload / Deploy の全ステップ成功。
- 成功 run の artifact は `github-pages-1` の1個（ID `15853666469`）。

## 残作業
- 失敗 run #613（ID `47351728917`）に残る同名 artifact 2個を確認済み。不要分の削除は未実施（現在の接続機能では artifact 削除APIを実行できないため）。
- 削除する場合も、成功 run #615 の artifact は保持する。
- 詳細と手順は `docs/GITHUB_PAGES_DEPLOY_TROUBLESHOOTING_2026-12-04.md` を参照。

## キャラクター工房
- GitHub Pages のデプロイ復旧後、iPhone でキャラクター工房の「追加するキャラクター」欄が表示されることをユーザー画面で確認。
- キャラクター追加テストはこれから。
- 画像本体のPC/iPhone共有やゲームへの自動反映は未実装。現状の端末内保存と区別して扱う。
