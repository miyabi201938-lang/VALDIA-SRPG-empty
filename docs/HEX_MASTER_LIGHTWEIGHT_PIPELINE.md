# ヘックスマスター軽量化・登録パイプライン方針

最終更新：2026-12-04  
状態：**登録自動化の初版を実装。Actionsのテスト実行・実マスター登録検証は継続中。**

## 目的

今後新しく作る地形・オブジェクトのマスターを、登録のたびに個別判断せず、同じ検査・軽量化・索引更新の手順で扱う。PC／iPhoneの両方で共通マスターを利用し、エディタ起動時に巨大な画像入りJSONを取得しない。

## 現在すでに実装済みの土台

- 起動時の一覧取得先は `maps/terrain/masters/library-index.json`（メタデータのみ、約2KB）。
- 画像本体は `maps/terrain/masters/ground/` と `objects/` の個別PNG。
- 画像は必要になった時点で個別に読み込む。
- 旧 `maps/terrain/masters/library.json`（約7.5MB）は互換・保全用として保持し、通常起動時には取得しない。
- 現在の索引は5件。地面1件、オブジェクト4件。

## 今後の登録時に自動化する処理

1. **入力検査**
   - PNGとして正常に開けること。
   - 地面は560×440px、RGB・全画素不透明を必須とする。
   - オブジェクトは透過PNGを許可し、透明部分を保持する。
   - ID重複、ファイル名重複、参照パスの不正を検出する。
2. **軽量化**
   - PNGは画質・寸法・透明度を変えない可逆最適化を基本とする。
   - 地面の560×440px規格やオブジェクトの原寸を勝手に縮小しない。
   - 非可逆圧縮、色数削減、透明縁の変更は自動適用しない。
   - WebP等の派生画像は、表示互換性と見た目を検証した後に別途採用を判断する。正本PNGを置き換えない。
3. **索引生成**
   - 画像本体をJSONへBase64埋め込みしない。
   - ID、名称、分類、サイズ、幅・高さ、相対画像パス等のメタデータだけを `library-index.json` に記録する。
   - ファイル実体と索引の参照先が一致することを検査する。
4. **品質レポート**
   - 処理前後の容量、削減率、寸法、形式、透明度、検査結果を出力する。
   - エラーがあれば登録・公開を止め、元ファイルを保持する。
5. **公開・読み込み**
   - GitHubへ保存する画像は個別PNG、一覧は軽量indexとする。
   - エディタはindexのみを先に取得し、画像はパレット／盤面で必要になった時に取得する。
   - 取得失敗時はIndexedDBのローカル保存をfallbackとして使う。

## 自動化の実装（初版）

- 登録用フォルダ：maps/terrain/masters/incoming/ground/ と incoming/objects/。PNGと同名のmetadata JSONを追加する。
- GitHub Actions：.github/workflows/hex-master-pipeline.yml。mainへのincoming追加を契機に実行し、成功時は生成PNGとlibrary-index.jsonをbotがコミットする。
- 登録スクリプト：tools/hex-map-editor/scripts/build_library_index.py。Pillowで形式・寸法・色モードを検査し、可逆最適化を試す。小さくならない場合は元PNGを採用する。
- 出力後にmode・寸法・全画素バイト列を原本と比較し、完全一致しなければ失敗する。原本・metadataはincoming内に保持する。
- テスト：tools/hex-map-editor/scripts/test_build_library_index.py。地面RGB、透過オブジェクト、再実行時の冪等性、地面RGBA拒否を検証する。
- Actionsでテストを実行してから本番index生成へ進む。既存5件の一括再圧縮・一括変換は行わない。

## 実装前に守ること

- 現行5枚のPNGと旧7.5MB JSONは原本保全。削除・上書き・一括変換しない。
- マスター画像の視覚品質、ヘックス接続、オブジェクトの輪郭・透明部分を容量削減より優先する。
- 5×5プレビュー（輪郭線なし／あり）のQAは軽量化とは別の必須検査として維持する。
- PC／iPhoneの実機確認を終えるまで、処理完了・Pages反映完了とは扱わない。
- 開発管理方式の統一が完了し、ユーザー確認を得るまでは通常開発を停止する。現段階では本方針の記録のみ行い、エディタコードや画像資産は変更しない。

## 完了条件

- [x] 登録時に検査・可逆最適化・index生成が一連で実行される（初版実装済み）。
- [x] 地面RGB不透明／560×440、オブジェクト透過PNGの検査を実装し、自動テスト成功。
- [x] 原本をincomingに保持し、失敗時は公開出力・indexを更新しない設計を実装。
- [x] indexに画像Base64を含めず、外部PNGパスを記録。
- [x] テスト用画像で画素完全一致・原本保持・冪等性・不正形式拒否をActionsで確認。実際のマスター画像の容量削減率は新規登録時に測定。
- [ ] 5×5接続QAに影響がない。
- [ ] GitHub Pages、PC、iPhone Safariで読込を確認。


## 2026-12-04 Actions検証結果
- Workflow run #5（commit 4596fc25af8f8826de6e701fdb796d3f92c2ea2c）はsuccess。
- Pillow 13.0.0の導入、テスト2件成功、空のincomingを使ったindex生成処理、変更なし時の安全終了を確認。
- 既存index／既存PNGは変更なし。実際の新規マスターを登録するテストはまだ実施していない。

- metadataだけが存在してPNGがない場合もエラーにする。Actionsの同時実行はconcurrency groupで直列化する。

- 追加テストで、地面PNGの後に不正なオブジェクトPNGがある場合も、先行する正常画像の出力を残さないことを確認した。


## 2026-12-04 初回実マスター登録結果（焚き火）
- ID：`obj-campfire-a`、type：`campfire`、kind：`object`、size：`small`。
- 入力：180×191 RGBA PNG、10,470 B。出力：10,470 B（削減0.0%）。可逆最適化後のサイズが小さくならなかったため元PNGを採用。
- GitHub Actions run #10（47288338765）success。回帰テスト4件、実画像検査、index更新、botコミットまで成功。
- `library-index.json` は5件から6件になり、画像パスは `objects/obj-campfire-a.png`。
- 既存5マスターと旧7.5MB JSONは変更なし。Pages反映、パレット表示、盤面配置、5×5 QAは未確認。


## 夜間光源マスター（2026-12-04）
- オブジェクトmetadataに `lightSource: true`、`glowColor`、`glowRadius`、`glowIntensity` を任意指定できるようにした。
- 軽量化パイプラインはPNG画素を変更せず、光源属性だけをlibrary-indexへ引き継ぐ。
- エディタは夜間表示時のみ、対象オブジェクトの背面にぼかした暖色ハローを描画し、低速の明滅を付ける。光源PNGには夜間色フィルターをかけず炎色を保つ。
- 焚き火：`lightSource=true`、`glowColor=#ff9a3c`、`glowRadius=1.35`、`glowIntensity=0.72`。

- 既存IDのマスターにもmetadata属性だけを追加できるようにし、PNGの再生成・画素変更なしで光源設定を反映可能にした。既存マスターへの属性追加テストを含む4テスト成功。


## 2026-12-05 標準登録手順（アシスタント直接登録方式）

### 採用方針
- 新規マスターは、ユーザーにZIP展開やGitHub画面での手動配置を依頼せず、作業を担当するアシスタントがGitHub API経由でincomingへ直接登録する。
- 登録先は地面が `maps/terrain/masters/incoming/ground/`、オブジェクトが `maps/terrain/masters/incoming/objects/`。
- PNGと同名JSONを同じコミットに含める。既存ファイル・既存IDは上書きしない。
- GitHub Actionsが検査・画素を変えない可逆最適化・正式PNG生成・`library-index.json` 更新を行う。
- Actions成功とbotコミットを確認してから、Pages上のエディタで読み込みを確認する。

### アシスタントの作業手順
1. 既存の `library-index.json` とincomingフォルダを確認し、ID・ファイル名の重複がないことを確認する。
2. 元画像を検査する。オブジェクトはPNG/RGBまたはRGBAで、透明度を保持する。地面は560×440px・RGB・全画素不透明。
3. 必須metadata（`id`、`name`、`type`、`size`、`kind`、`color`）を作成する。オブジェクトは `kind: "object"`。
4. GitHub APIでPNGのバイナリblobとJSON blobを作り、同一コミットでincomingの所定フォルダへ追加する。既存ファイルを更新・削除しない。
5. push後に `Hex Master Library Pipeline` のActions runを確認する。失敗時は正式ライブラリに追加されたと扱わず、ログを調べる。
6. 成功時はbotコミット、正式PNG、indexの追加内容を確認する。
7. GitHub Pages反映後、エディタを再読み込みし、パレット表示・盤面配置を確認する。実機確認前に表示完了とは報告しない。
8. 5×5接続QAが必要な地面・地形素材は別途実施する。オブジェクトも輪郭・接地点・重なりを確認する。

### ユーザーに依頼しないこと
- ZIPのダウンロード・展開・incomingへの手動コピー。
- iPhoneの「ファイル」アプリからの手動アップロード。
- エディタ内の「木・オブジェクト登録」ボタンをGitHub登録機能として案内すること。これは現状ブラウザ内IndexedDBへのローカル登録であり、GitHubへの直接アップロードではない。

### 役割の区別
- GitHub incoming：正式登録パイプラインへの受付場所。
- GitHub `ground/`・`objects/`：正式な共通マスター画像。
- `library-index.json`：エディタが起動時に読む軽量一覧。
- エディタIndexedDB：端末内キャッシュ／ローカル登録。GitHubの正本ではない。
- PCとiPhoneは同じGitHub Pages上のエディタと共通index・PNGを利用する。


### 画像バイナリの直接登録方法（必須手順）

GitHub Contents APIのUTF-8テキスト更新機能ではPNGをそのまま扱わない。PNGはGit Data APIのBlobとして `encoding: "base64"` を指定して登録する。

1. ローカルでPNGを検査し、元画像のRGBA/alphaを保持したままBase64化する。Base64文字列をUTF-8テキストとして再エンコードしたり、PNGデータを文字列変換して破損させたりしない。
2. GitHub Git Data API `create_blob` にBase64本文と `encoding: "base64"` を渡し、PNG blob SHAを得る。
3. 同じくJSONを `encoding: "utf-8"` のblobとして作成する。
4. 現在のmain HEADのtreeを基点に `create_tree` でincoming内のPNG/JSONの2エントリを追加する。
5. `create_commit` で現HEADを親にしたコミットを作り、`update_ref` は取得済みHEAD SHAをexpected_shaに指定してmainを更新する。競合時は最新HEADを読み直してやり直し、force pushしない。
6. コミット後、GitHub上のPNGをbase64で再取得し、SHA256・寸法・RGBA/alphaを元画像と照合する。
7. Actions成功と正式PNG/index更新を確認してから完了とする。

**重要：** Base64をGitHub APIへ渡せることと、実行環境から元PNGのバイト列をAPI呼び出しに渡せることは別問題。後者を確認できない場合は登録したと報告せず、JSONだけを追加しない。PNG/JSONの同一コミットを守る。
