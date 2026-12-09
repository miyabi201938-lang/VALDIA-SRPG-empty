# 共通保管庫の認証方針（2026-12-09改訂）
ユーザーの希望によりCloudflare/GitHub App仲介方式を中止。PCや追加サービスを前提としない。旧実装は履歴として残すがconfig.jsは空のまま無効化し、運用しない。

## 現行の選択肢
- 設定不要：ヘックスエディタの保存/削除依頼JSONを出力し、ChatGPTで確認・GitHub反映。取り寄せは匿名読取。
- 任意の直接操作：GitHub fine-grained PAT。現行リポジトリ VALDIA-SRPG-empty だけ、Contents read/write、期限30日目安、他権限なし。エディタの既存master-storage.jsでメモリ内認証。ページ再読込後は再入力。秘密値の永続保存・チャット共有は禁止。
- GitHubログインだけの自動認証は提供しない。人物/ADV等の共通直接書込は未実装。
- 元画像保持、非force原子的コミット、接続エンジン素材の保全を維持。
- 認証成功表示は読み込み検証であり、書き込み可否はテスト素材で確認する。

## 利用マニュアル
https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/tools/shared-auth/
GitHub公式：https://docs.github.com/ja/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens

スマホ・自分のPC・外出先のゲストPCに対応する。ゲストPCは鍵を入力せず、匿名取り寄せ・編集・依頼JSON出力を推奨。作業終了時は自分の安全な保管先への書き出しを確認後、許可された範囲で自分のダウンロード・サイトデータを削除する。端末内データは自動同期しない。

次工程：スマホ・PCで設定不要方式または任意の直接操作を実機確認。ゲストPCでは直接認証を推奨しない。旧Workerは未配備のまま。追加アカウントの作成は要求しない。
