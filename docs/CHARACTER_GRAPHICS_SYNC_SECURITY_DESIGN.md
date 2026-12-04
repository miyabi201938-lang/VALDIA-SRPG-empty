# キャラクター画像庫 PC・iPhone双方向同期 セキュリティ設計

更新日: 2026-12-05
状態: 設計段階。認証・サーバー実装・書き込み同期は未実施。

## 目的
iPhoneとPCのキャラクター工房が、同じGitHub画像庫と素材メタデータを安全に共有する。端末ごとのIndexedDBは作業用キャッシュとして残し、GitHubを共通の正本とする。

## 絶対ルール
- GitHub PAT、OAuth client secret、GitHub App private keyをGitHub PagesのHTML/JavaScript、公開リポジトリ、画像、ログへ絶対に含めない。
- ブラウザへ長期間有効な書き込みトークンを保存しない。
- 最初は読み取り専用。認証・バックアップ・競合検査を確認するまで書き込み同期を有効にしない。
- 既存の原本画像を移動・上書き・削除しない。同期での削除機能は初期版に実装しない。
- 既存のGitHub画像9件と端末内素材は別レコードとして扱い、勝手に統合しない。
- 秘密情報やユーザーの認証情報をコミット・ログ・エラーメッセージへ出さない。

## 推奨構成
1. フロントエンド: 現在のGitHub Pagesキャラクター工房。iPhone/PC共通のUI。認証後も秘密鍵を保持しない。
2. 認証: GitHub Appを利用したユーザー認可フロー（Authorization Code + PKCEを基本候補とする）。GitHub公式は公開クライアントでclient secretを保護できないこと、private keyをクライアントへ配布しないこと、Webアプリではトークンをバックエンドで保護することを説明している。
3. バックエンド: Cloudflare Worker等のサーバー側中継を候補とする。秘密鍵・client secretはホスト側のSecret機能に格納し、フロントエンドから参照不能にする。採用サービスはアカウント・料金・運用条件を確認してから決める。
4. GitHub権限: 対象リポジトリ1つだけに限定。必要最小限のContents権限だけを付与し、Actions/Workflows、Administration等は付与しない。インストールアクセストークンを使う場合は短い有効期限を利用し、サーバー側だけで保持する。
5. 共通データ: `assets/character-library/index.json` を素材メタデータのインデックスとして利用。画像本体はキャラクター別・カテゴリ別の既存パスを維持する。manifestにはID、パス、カテゴリ、向き、名前、メモ、SHA-256、サイズ、更新情報を記録する。

## 同期フロー案
### 読み込み
- GitHubのmanifestを取得し、端末の一覧と比較。
- 画像は必要時に原本パスから取得。端末キャッシュは再取得可能なコピーとして扱う。
- 変更があれば「GitHub側の更新あり」と表示。自動でローカル編集内容を捨てない。

### アップロード（将来段階）
- ユーザーが明示的に「同期」を押したときだけ開始。
- 画像を新しい一意パスへ追加し、既存ファイルを上書きしない。
- SHA-256で同一画像候補を検出。自動削除・自動マージはせず、既存素材への参照追加または重複確認を促す。
- manifestは取得時のGit blob SHA / revisionを確認し、更新競合があれば停止して再読み込み・差分確認を促す。
- 画像アップロード成功後にmanifestを更新する。途中失敗は孤立画像として検出できるようにし、原本を消さずに再試行できる設計にする。
- GitHub Contents APIの更新はSHAを使った更新手順を守り、複数の更新/削除を並列実行しない。

## 競合・復旧
- 同じ素材IDを複数端末で編集した場合は自動上書きせず、両方の内容を並べて選択できるようにする。
- 削除は初期版では禁止。将来必要になっても論理削除・確認・バックアップを経る。
- 同期前manifestと更新履歴を保存し、失敗時に直前状態へ戻せるようにする。
- バックアップJSONの復元は別端末での検証を続け、同期機能の完成と混同しない。

## 実装段階
- Phase 0: 現状の読み込み専用一覧（完了。iPhoneで9件表示を確認）。
- Phase 1: manifestスキーマと既存ファイルのSHA-256/サイズの棚卸し。画像原本は変更しない。
- Phase 2: 認証・サーバー中継の候補を比較。ホストの利用条件と無料枠、秘密情報の保管方式を確認。
- Phase 3: 読み取り専用の認証接続をテスト。対象repo以外へアクセスできないことを確認。
- Phase 4: 新規ファイルだけの手動アップロードをテスト用パスで実施。競合・失敗・再試行を検証。
- Phase 5: iPhone/PC間の双方向同期を段階公開。

## 現在の未決事項
- Cloudflare等のバックエンドサービスを利用できるアカウントがあるか。
- GitHub Appを作成・インストールする操作をユーザーが行えるか。
- 既存の公開リポジトリへ新しい画像を置くことを許可するか。公開repo内の画像は一般公開である。
- PC到着後のブラウザ・開発環境での検証。

## 参考
- GitHub Docs: Best practices for creating a GitHub App
  https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app
- GitHub Docs: REST API endpoints for repository contents
  https://docs.github.com/en/rest/repos/contents
- GitHub Docs: Generating an installation access token
  https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app


## 2026-12-05 SHA-256ローカル照合機能

- キャラクター工房のGitHub共通画像庫に「画像の重複チェック（SHA-256）」ボタンを追加。
- 実行時にGitHub上の画像9件を順番に取得し、ブラウザのWeb Crypto APIでSHA-256を計算する設計。
- 同一ハッシュがあれば重複候補として表示。結果は端末画面内だけに表示し、GitHubのmanifest・監査ファイルへ自動書き込みしない。
- 取得失敗時は中断し、元画像・manifest・端末内IndexedDBに変更を加えない。
- 実際のハッシュ計算はユーザーが公開ページでボタンを押した後に行われる。今回のGitHub更新作業では画像バイナリを取得・計算していないため、9件の実測ハッシュは未確定。
- 自動削除・自動統合・GitHub書き込み同期は未実装。
