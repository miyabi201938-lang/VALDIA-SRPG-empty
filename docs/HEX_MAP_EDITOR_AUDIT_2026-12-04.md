# Hex Map Editor 現状監査（2026-12-04）

対象：`tools/hex-map-editor/index.html` と同階層README、設計・仕様書  
ブランチ：`main`  
index.htmlの確認時blob SHA：`ef9fb5298b2e77834ee91241e857798b5bd04c49`（32,974 bytes）  
README blob SHA：`df13d9e8bc6120bb9caf048ec0c1f3aa3d2283d8`

## 1. 現行コードで確認できた機能

- 盤面：列・行指定、初期12×8、各1〜80、サイズ変更、全体表示、ズーム10〜200％。
- 幾何：560×440、横ピッチ420、縦ピッチ440、奇数列220px下。地面画像はヘックス形状でclip-path。
- 地面マスター：PNG登録、560×440px検査、全画素alpha=255検査、ID・表示名・分類・サイズ登録、パレット表示。
- オブジェクト：透過PNG登録（地面の寸法制限なし）、実寸を保持、地面とは別パレット、分類フィルター、名前／登録順／サイズ／IDソート、昇降切替。
- 配置：地面はタップ／ドラッグ連続配置、消去、全体塗り。オブジェクトは同じセルを420ms以内に2回タップ／クリックして配置。1回目はセル選択。
- オブジェクト編集：セル内複数配置、選択対象切替、50〜200％の個別サイズ、左右反転。接地点Y基準の描画順。
- レイヤー：全地面セル→盤面内でクリップする独立オブジェクト層→最前面の独立輪郭線。輪郭線ON/OFF、夜間表示フィルター。
- 履歴：Undo／Redo。履歴スナップショットに地面セル・オブジェクト・盤面サイズを保存。
- マップJSON：format valdia-hex-map/version 2、幾何、セル地形ID、オブジェクト配置・scale・flipX、夜間表示状態の書出し／読込。
- マスター一覧JSON：画像dataURLを含む一覧の書出し／読込。
- PNGプレビュー出力：SVG盤面をCanvasへ描画しPNGダウンロード。
- 保存：IndexedDB（DB valdia-hex-editor-v1 / store tiles）。起動時にGitHub Pages相対URLから `maps/terrain/masters/library.json` を取得してローカルIndexedDBへ反映。取得失敗時はローカル保存済みマスターを利用。

## 2. READMEとの主な差

READMEはMVPの地面登録・配置を中心に記載しており、現行コードにある以下が機能一覧に十分反映されていない：
- オブジェクト専用パレット・透過PNG・分類／並べ替え
- オブジェクトのダブルタップ配置、複数配置、個別サイズ、左右反転
- 夜間フィルター
- オブジェクトの独立レイヤー、盤面外周クリップ、接地点Y順
- ズーム操作・セル内オブジェクト選択

README本文には「画像の描画編集機能は未実装」とある。これは画像ピクセル自体をブラシで描く機能がないという意味なら正しい。一方、配置済みオブジェクトのサイズ・左右反転などの編集機能は既にあるため、表現を限定する必要がある。

READMEは「初期パレットは空」と記載するが、実装は起動時にGitHub公開library.jsonを取得する。GitHub取得成功時は初期パレットが空とは限らない。

## 3. 重要な実装上の注意・未確認

1. 地面PNG検査は560×440とCanvas読込後の全画素alpha=255を検査する。PNGの元color typeがRGB（PNG color type 2）かまでは判定していない。完全不透明RGBAも通過する。正規仕様はRGB不透明なので、厳密なRGB検査は不足。
2. マスター一覧JSONの読み込みはJSON formatとtiles配列を検査するが、個々の画像寸法・alpha・ID重複・schema全体の厳密な検証はしていない。
3. マップJSON読み込みはcols/rows/cellsの存在を主に確認し、format/version/geometry、セル範囲、参照先マスターID、オブジェクト値の厳密な検証はしていない。
4. GitHub libraryは起動ごとに取得し、同じIDのローカル登録を上書きする。GitHubにないローカル登録は残る。ブラウザごとのIndexedDBは自動同期されない。
5. 起動時のGitHub取得失敗・IndexedDB利用はコード上のfallbackとして実装されるが、オフライン／Pages障害／Safariプライベートブラウズ等での実機確認は未実施。
6. PNGプレビューの実画像出力、ダウンロード動作、出力サイズ、選択セル表示が含まれるか等は実機未検証。
7. オブジェクトの直接ドラッグ移動、接地点オフセットUI、密集配置ブラシ、地形属性編集、ゲーム本体向け出力、GitHub直接アップロードは未実装。
8. 盤面JSONとマスターJSONは分離。マップJSON単体では画像データを含まず、同じIDのマスター一覧が別途必要。
9. マスターlibrary.jsonは約7.5MB。全件を毎回チャットへ展開せず、必要な時だけ件数・ID・定義の要約を取得する。
10. 現行コードの静的確認であり、GitHub Pages上の最新公開反映・PC／iPhone実機の全操作・端末間データ移行は未確認。

## 4. 実機QAの順序

### A. 起動・共通マスター
- Pagesを開き、GitHubマスターの読込完了を確認。
- パレットの地面／オブジェクト切替、カテゴリ、ソートを確認。
- 取得失敗時に既存IndexedDBのマスターで起動できるか（通常ネット接続を切る試験は後段）。

### B. 地面・盤面
- 平地マスターを選び、1セル配置、ドラッグ連続配置、消去、全体塗り。
- 輪郭線ON/OFFで地面画像の位置・大きさが変わらないこと。
- 列・行変更、ズーム、全体表示、盤面スクロール。

### C. オブジェクト
- 1回タップ選択、2回目タップ配置。誤タップやスワイプで置かれないこと。
- 同一セル複数種類、選択切替、サイズ50/100/200％、左右反転。
- Undo/Redo、隣接セルへのはみ出し、盤面外周クリップ、夜間フィルター。
- 木の拡大縮小で盤面が動かないこと（既にiPhoneで盤面固定・外周クリップを確認した履歴あり。今回再確認は任意）。

### D. 保存・移行・出力
- マップJSON保存→新規マップ→読込で地面・オブジェクト・scale・flipX・夜間状態を復元。
- マスター一覧JSONを書出し、別ブラウザまたは別端末で読込。
- PNGプレビュー出力を開き、輪郭線・オブジェクト・盤面全体が正しく描かれるか確認。
- iPhone Safariを閉じて再度開き、IndexedDBのマスター保持を確認。

## 5. 現時点の判定

**エディタMVPの実装はかなり進んでいるが、完成判定はまだ出さない。**  
特に、Pages公開状態、マスター読み込み、実機操作、JSON往復、PNG出力、端末間移行を確認する必要がある。地面画像のRGB color type検査とJSON schema検証は、実機QA後に優先度を決める。

今回、コード・README・画像・マスターJSONは変更していない。次はPC／iPhone実機QAを進め、再現した問題だけ修正する。


## 6. 2026-12-04 画像読み込み軽量化の実装

- 旧 `maps/terrain/masters/library.json` は約7.5MBで、5件の画像Base64を内包。起動時に毎回全件取得・JSON解析・IndexedDB登録していた。
- 既存PNG 5件とJSON内dataURLをBase64文字列で比較し、5件すべて完全一致を確認。
- 画像本体は既存PNGを維持し、メタデータのみの `maps/terrain/masters/library-index.json`（約2KB、5件）を追加。画像パスは `ground/` または `objects/` 以下の個別PNG。
- エディタは起動時に軽量indexのみ取得。PNGはパレット／盤面で参照された時に個別ロード。初期表示は地面タブのPNGのみで、オブジェクトPNGはタブを開くまで読み込まない。
- IndexedDBの既存リモートマスターは同一IDでメタデータ＋PNG参照に置換し、埋め込みdataURLを除去する。ユーザーがローカル登録したdataURL画像は引き続き利用可能。
- マスター一覧JSONの手動エクスポートは従来どおり画像を含む形式を維持するため、リモートPNGを取得してdataURL化してから出力する。
- 旧 `library.json` と5枚のPNGは削除・上書きしていない。
- JavaScript構文チェック成功。GitHub Pagesデプロイ・ブラウザ実動作・iPhone／PC実機QAは未確認。


## 7. 2026-12-04 軽量index方式の反映・訂正

- セクション1〜3の一部には、軽量化実装前の旧 `library.json` 取得方式の記述が残っている。これは監査時点の旧実装記録であり、現在の起動方式ではない。
- 現在の起動時取得先は `maps/terrain/masters/library-index.json`（メタデータのみ、約2KB）。画像本体は `maps/terrain/masters/ground/` と `objects/` の個別PNGを参照する。
- 旧 `maps/terrain/masters/library.json`（約7.5MB）は保全され、通常起動時には取得しない。
- 既存5件のPNGと旧JSON内Base64は完全一致を確認済み。画像本体は圧縮・変換・上書きしていない。
- 起動時の全件取得を軽量indexに置き換えた実装と、画像を必要時に読み込む方式はコード上反映済み。Pages／PC／iPhoneでの実動作は引き続き未確認。
- 今後の新規マスターにも同じ方式を適用するための登録自動化方針を `docs/HEX_MASTER_LIGHTWEIGHT_PIPELINE.md` に記録した。登録検査・可逆最適化・index自動生成のスクリプト／Actionsはまだ未実装。


## 8. 2026-12-04 新規マスター登録自動化の初版実装

- 登録入口：maps/terrain/masters/incoming/ground/ および incoming/objects/。PNGと同名metadata JSONを置く。
- GitHub Actions：.github/workflows/hex-master-pipeline.yml。mainへのincoming変更で起動し、Pillowを導入して検査・最適化・index更新を実行する。
- スクリプト：tools/hex-map-editor/scripts/build_library_index.py。
- テスト：tools/hex-map-editor/scripts/test_build_library_index.py。地面RGB 560×440、透過オブジェクト、画素完全一致、原本保持、再実行の冪等性、地面RGBA拒否を確認する。
- 出力：ground/<id>.png または objects/<id>.png と library-index.json。incomingの原本とmetadataは削除・上書きしない。
- 最適化はPillowのPNG可逆再エンコードを試し、ファイルが小さくならない場合は元バイト列を使う。出力のmode・寸法・全画素バイト列を原本と比較し、一致しなければ失敗する。
- 回帰テスト組み込み後のActions run #5はsuccess。4テスト（地面RGB・透過オブジェクトの登録／画素完全一致・原本保持・冪等性、不正な地面RGBAの拒否、バッチ途中失敗時に部分出力を残さないこと）が成功。空入力時のindex生成・変更なし終了も成功。実マスター登録による容量削減量は未測定。
- 既存5件のPNG、旧7.5MB library.json、既存library-index.jsonはこの処理で再圧縮・変更していない。
- Pages反映・PC／iPhone実機表示・実際の新規画像登録は未確認。


## 9. 2026-12-04 焚き火マスターの初回実登録テスト
- `incoming/objects/campfire-a.png` と同名JSONを追加。Actions run #10（47288338765）がsuccess。
- テスト3件に加えて実PNGを検査し、`objects/obj-campfire-a.png` とlibrary-indexへの登録をbotが自動コミット。
- 公開PNGは180×191 RGBA、10,470 B。最適化候補が小さくならず、原本バイト列をそのまま採用（削減0%）。画素完全一致・透明度保持。
- indexは6件。既存5件と旧7.5MB JSONは未変更。
- 焚き火追加コミット（369a8e4）のGitHub Pages deployはsuccess。公開反映済みと判断できる。PC／iPhoneでのオブジェクトパレット表示、ダブルタップ配置、Undo/Redo、5×5 QAはユーザー端末で未確認。後続の文書更新に伴うPages再デプロイは別途実行中。

- 夜間光源：`obj-campfire-a` に光源属性を付与。既存マスターの属性更新をパイプラインが許可し、4件の自動テスト成功。Pages反映後に実機で明るさ・サイズ感を確認する。
