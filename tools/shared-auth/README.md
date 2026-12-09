# 共通保管庫のGitHubログイン（初期実装・未稼働）
2026-12-09。ユーザーがアクセストークンを手入力しない方式を希望。

## 構成
- 総合入口とヘックスマップエディタが共通の auth.js / config.js を使用。
- GitHub Appのweb OAuth + PKCE/state。Cloudflare Workerでコード交換、本人アカウントを確認する。対象Appは本人専用・現行リポジトリ1件に限定する。
- トークンの寿命は最大8時間。Workerの暗号化HttpOnly Cookieを同じブラウザの別エディタで再利用し、ポップアップから指定のPages originへだけ短期トークンを渡す。エディタではメモリにのみ保持。期限後は再接続。refresh tokenは保持しない。
- 既存の素材登録・退避処理、非forceの原子的コミットは変更なし。未設定時は従来の手動トークン／依頼JSON方式を維持。
- 注意：Pages originは同じアカウントの全Pagesプロジェクトで共通。信頼できるページだけを運用すること。切断は当該ページのメモリを消すだけで、他タブやGitHub認可を取り消すものではない。全体の認可取消はGitHub設定から行う。公開リポジトリには公開可能なゲーム素材だけを登録。

## 利用者向け日本語マニュアル
https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/tools/shared-auth/

## 初回設定（所有者の操作が必要、未実施）
1. Cloudflare Workersで専用Workerを作成し、worker.mjsをデプロイする。専用HTTPS originを確定する。
2. GitHub Settings > Developer settings > GitHub Apps > New GitHub App。名前はVALDIA Editorなど、Homepage URLは総合入口、Callback URLはWorker origin + /callback。Webhookは無効、他アカウントへのインストール不可、Repository permissionsはContents: Read and write、Metadata: Read only。ユーザートークン有効期限あり。現行repoだけにインストールする。
3. WorkerにGITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET、AUTH_SESSION_SECRET（暗号学的乱数32バイト以上をbase64url化、43文字以上）を設定する。秘密値はWorkerのSecretとして直接登録する。GitHub、チャット、スクリーンショット、ブラウザJSには貼らない。
4. config.js の VALDIA_AUTH_ORIGIN にWorkerのHTTPS originのみを設定する。末尾スラッシュなし。秘密値は入れない。
5. GitHub Pagesで総合入口から認証→ヘックスマップエディタで接続→テスト素材の保存／他端末取り寄せ／退避／既存マップの参照維持を確認。拒否・期限切れ・ポップアップ遮断・別アカウント・競合・再接続も確認。
6. 認証の安全性と実機動作を確認した後、人物画像／ADV会話／その他の必要なエディタへ共通auth.jsを接続し、既存の登録検証・参照保全を維持する。認証だけで自動登録は完成しない。

## 参考
https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app
https://github.com/settings/apps/new

現状：実装の土台のみ。Worker/Appは未登録・未配備、設定値なし、実ログイン・実書込・iPhone/PCは未確認。既存のゲーム・他エディタの書込方式は変更しない。
