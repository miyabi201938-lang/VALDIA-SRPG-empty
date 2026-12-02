# リポジトリ移行記録

## 2026-12-02: 最新に近い test ブランチを基準版として移行

### 移行元
- リポジトリ: `miyabi201938-lang/mira-srpg-test`
- ブランチ: `test`
- 移行時のコミット: `8b28f56b7c286bf85a249bedcefa81115b13ff10`
- 基準ページ: `title-preview.html`
- 基準ページの序文: 「誇りと信念に生きた者達への、鎮魂のために。」

### 移行先
- リポジトリ: `miyabi201938-lang/VALDIA-SRPG-empty`
- 保存用ブランチ: `baseline/test`
- 開発用ブランチ: `main`

### 移行方法
GitHub Actionsによるソースブランチのアーカイブ取得を使用。GitHub Appの権限制限により、Git履歴をそのままpushする方式は失敗したため、ファイルスナップショット方式へ変更した。
移行時は `.github/workflows/` 内のワークフローファイルを除外し、その他のファイルをコピーした。ワークフローは移行先で個別に整備する。

### 検証結果
- 移行元の対象ファイル数: 140
- 移行先の対象ファイル数: 140
- 欠落ファイル: 0
- 内容・blob SHAの不一致: 0
- 余分なファイル: 0
- 主要確認対象: `title-preview.html`, `index.html`, `game.js`, タイトル背景画像、剣の攻防フレーム、鉛筆SE
- 序文は承認済みの文言と一致し、旧文言への戻りがないことを確認

### ブランチ運用
- `main` を唯一の日常開発・保存先とする。
- `baseline/test` は移行時点の保全用スナップショットとして保持し、通常開発では更新しない。
- 旧リポジトリは移行後も保管し、削除・変更しない。
- 本番用 `mira-srpg-public` は明示的な許可なしに変更しない。

### 注意事項
この記録はファイル内容とGitHub上のツリー照合に基づく。ゲーム全体の実機プレイテスト完了を意味するものではない。


## 2026-12-02 新リポジトリ自己完結化の方針
- 現在の唯一の開発先は `VALDIA-SRPG-empty` の `main`。
- ソース・画像・音声・MV素材の参照先を新リポジトリ内へ統一する。
- 旧 `mira-srpg-test` と本番 `mira-srpg-public` は移行元／保全対象であり、書き込みを行わない。
- `baseline/test` は移行時点の保全用スナップショットとして保持する。
- GitHub Pagesは新リポジトリの `main` から公開する。Actions成功・公開URL応答・実機動作はそれぞれ別に確認し、未確認事項を完了扱いにしない。


## 2026-12-02 自己完結化の実施記録
- `game.js`、`title-preview.html`、`style.css` の旧test／本番repoへのraw素材参照を新repo `VALDIA-SRPG-empty/main` に統一。
- 新repoのGitツリーで参照先素材（音源、地形背景、人物ポートレート、MV GIF、剣の攻防PNG等）の存在を確認。剣の攻防PNGは動的に組み立てる01〜04の4ファイルを確認。
- 変更後にGitHubから3ファイルを再取得し、旧repo raw URLが残っていないことを確認。
- `.github/workflows/deploy.yml` を追加し、main push時のGitHub Pages自動デプロイを設定。Actions run #1 は記録時点で実行中で、成功は未確認。
- 実機ブラウザでの動作確認は未実施。デプロイ成功と実機動作を混同しない。


### Pagesデプロイ設定の調整
- 初回ActionsでPagesサイト未有効による失敗をログ確認。workflowの `configure-pages` に `enablement: true` を追加し、自動有効化を設定。
- 修正コミット：`7504ff5c028a2bd688566189725cf385b5b5a9ce`。
- 新しいActions run ID `46826394414` はpending。成功・公開URL応答・実機表示は未確認。


### GitHub Pages初回デプロイ成功（2026-12-02）
- configure-pagesによるPages API作成がGitHub App権限で拒否されたため、configure-pagesを外し、upload-pages-artifactとdeploy-pagesを直接実行する方式へ変更。
- Actions run ID `46827496837`：success。Deploy stepを含む全工程成功。
- 公開URL：`https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/title-preview.html`
- 公開処理の成功は確認。実ブラウザ・iPhone実機での表示と動作は未確認。
