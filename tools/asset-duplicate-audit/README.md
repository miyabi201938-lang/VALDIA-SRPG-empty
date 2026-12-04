# 画像重複監査ツール

## 起動
GitHub Pages：
https://miyabi201938-lang.github.io/VALDIA-SRPG-empty/tools/asset-duplicate-audit/

## 用途
端末内でユーザーが選択した画像と、GitHubの登録済み共通画像庫をSHA-256で照合する読み取り専用ツール。

## 照合範囲
- `maps/terrain/masters/library-index.json` に登録された地形・オブジェクトPNG（画像本体を取得してSHA-256を実測）
- `assets/character-library/hash-audit.json` に登録されたキャラクター画像（登録済みの実測SHA-256とファイルサイズ）

## 判定
- 完全一致：SHA-256一致。ファイル名が異なっていても検出
- 同名・内容違い：ファイル名は同じだがSHA-256が異なる
- 未登録：このツールの照合対象に一致する画像がない
- 端末内で選択した画像同士の完全重複も検出

「未登録」はGitHub全体を検索した意味ではなく、上記の登録済み画像庫に一致しないという意味。近似画像、色違い、リサイズ画像は別扱い。

## プライバシー・安全性
- 選択画像はブラウザ内で読み取り、Web Crypto APIでハッシュ計算する。
- 画像ファイルをサーバーへアップロードしない。
- GitHub上の画像、端末内画像、監査JSONを変更・削除・統合しない。
- 結果JSONはユーザー操作で端末へ保存するだけで、GitHubへ自動登録しない。

## 制限
- 画像の見た目が似ているだけの近似重複は検出しない（バイト列のSHA-256完全一致のみ）。
- 照合対象は上記2つの登録済み一覧。リポジトリ内の全画像ファイルを網羅するものではない。
- iPhoneでは「ファイル」等から比較したい画像をユーザーが選択する必要がある。写真ライブラリ全体を自動走査する機能はない。
- GitHub Pages公開反映とPC／iPhone実機QAは、デプロイ後に別途確認する。


## キャラクター画像の登録パッケージ
1. 端末内画像を選び、重複チェックを実行する。
2. 「未登録画像の登録準備」で保存先を指定する（初期値は `characters/mira/personality_reference/`）。
3. 「登録用ZIPを作成」で、画像本体とSHA-256／サイズを含む登録manifestをZIPにまとめる。
4. ZIPを端末またはPCで解凍し、フォルダ構成を維持して画像ファイルと `assets/character-library/incoming/*.json` を同じコミットでmainへ追加する。
5. `.github/workflows/character-asset-registration.yml` が起動し、画像本体のSHA-256・サイズ、ID／保存先の衝突、既存ハッシュ重複を再検証する。
6. 検証成功時だけ `assets/character-library/hash-audit.json` に実測値を追記する。画像原本は変更・移動・削除しない。

### GitHubへの反映について
- 現在の接続機能はUTF-8テキストの作成・更新のみで、画像バイナリをGitHubへ直接送る機能は提供されていない。
- そのためZIP作成は端末内で行い、解凍後の画像とmanifestをGitHubへ追加する操作はユーザーが行う。ZIP生成だけではGitHubへアップロードされない。
- 既存ファイルを上書きしない。登録後にActionsが失敗した場合は、エラーを確認し、hash-audit.jsonを手動で編集しない。
- この登録パッケージはキャラクター画像用。地形・オブジェクトは既存の `maps/terrain/masters/incoming/` と専用パイプラインを使う。
