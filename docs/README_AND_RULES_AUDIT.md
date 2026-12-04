# README・ルール文書の正本判定（初回）

更新日：2026-12-04
対象：mainのREADME群、WORKSPACE_RULES.md、PROJECT_INDEX.md、MIGRATION_HISTORY.md

## 1. READMEの分類

| ファイル | 実際の内容 | 判定 | 対応 |
|---|---|---|---|
| `README.md` | リポジトリ概要、main/baseline/testの説明、移行履歴リンク、START_HEREへの案内 | **ルートREADMEの正本** | 変更せず維持 |
| `README (1).md` | 大陸地図マスター画像フォルダの説明 | **用途説明メモ。ルートREADMEではない** | 削除・移動せず保全。説明対象のフォルダを特定し、後日そのフォルダREADMEへ統合するか判断 |
| `README (2).md` | アルセリア大陸地図の編集用レイヤーの説明 | **用途説明メモ。ルートREADMEではない** | 削除・移動せず保全。説明対象のフォルダを特定し、後日そのフォルダREADMEへ統合するか判断 |

### 根拠と注意
- `README (1).md` と `README (2).md` は各156／174 bytesの短い内容で、リポジトリ全体の説明ではない。
- `maps/reference_assets/README.md` は「国旗・マスター地図保管場所」を案内し、マスター地図 `master_map.png` を記載。
- `maps/territory_layers/README.md` は各国の透明PNG領土レイヤーと合成手順を説明。
- 追加確認（2026-12-04）：`maps/reference_assets/master_map.png` と `maps/territory_layers/master_map.png` は同一Git blob（SHA `b3500a9b366fb77722dd212baf39eb54d59f8144`、4,128,995 bytes）。`continent_master.png` も同一blobで、マスター画像の複製が複数パスに存在する。README (1) はマスター画像を置く `maps/reference_assets/` の説明と整合する。README (2) は編集用レイヤーの説明なので `maps/territory_layers/` が最も近い候補だが、同フォルダの実体は国別領土レイヤーであり「アルセリア大陸地図」との名称差が残る。両メモは移動・削除せず保全し、正式な統合先の確定は保留する。

重要な不整合：`maps/territory_layers/README.md` は `.github/workflows/composite-territory-map.yml` とActionsによる合成を案内しているが、2026-12-04のmainブランチGit treeで確認できたworkflowは `.github/workflows/deploy.yml` のみ。記載された合成workflowが現行mainに存在することは確認できない。過去の実行記録（Run ID等）はREADMEに残るが、現在の再実行可能性は未確認。READMEの記述を実装済みと扱わず、workflow履歴・旧ブランチ・Actions実行履歴を別途照合する。

## 2. 現行ルール文書の優先順位

現行の読み順と優先順位は次の通り。

1. `START_HERE.md`：セッション開始時の短い入口。読む順番を案内する。
2. `DEVELOPMENT_STATUS.md`：現在の状態・停止条件・次の作業を示す。
3. `WORKSPACE_RULES.md` 冒頭の「最優先：全開発共通の管理方式（2026-12-04）」：現行の全開発共通ルール。
4. `docs/DEVELOPMENT_MANAGEMENT.md`：開始・読込・作業・保存・検証・引継ぎの手順。
5. `docs/PROJECT_REGISTRY.md`：分野別の原本候補と必要資料の案内。
6. `PROJECT_INDEX.md`：既存資料への索引。過去の記述は履歴・案内として扱い、上位の現行ルールに反する旧手順は適用しない。
7. `MIGRATION_HISTORY.md`：移行時点の事実・検証記録。現行作業ルールを上書きしない。
8. `DEVELOPMENT_PROGRESS.md`、`TITLE_SCREEN_TEST_PROGRESS.md`、各分野のprogress／SCENE_PROGRESS：作業履歴。必要なときだけ該当範囲を参照。

## 3. WORKSPACE_RULES.mdで確認した矛盾

- 冒頭に2026-12-04の現行ルールがある。
- その下に2026-12-02移行ルールがあり、現行リポジトリ指定は整合している。
- さらに下には2026-11-30以前の `mira-srpg-test` 作業指定が長く残る。これらは履歴として保存されているが、現在の作業指示として適用してはいけない。
- 2026-12-02移行ルール内には、以前の「DEVELOPMENT_PROGRESS → PROJECT_INDEX → WORKSPACE_RULES」の読み順が残っている。2026-12-04の軽量読込方式（START_HERE → DEVELOPMENT_STATUS → 必要な管理文書 → 対象原本）が優先する。
- BGM制御、画面遷移、添付画像確認等のリポジトリ選択以外の共通仕様は、旧ルール内でも現行適用可能な内容がある。全面的に旧ルール扱いして捨てず、分野別の正式仕様へ切り出す候補として保持する。

## 4. PROJECT_INDEX.mdで確認した矛盾

- 先頭に2026-12-04の新しい管理入口が追加されている。
- 本文に残っていた「次回はDEVELOPMENT_PROGRESS.mdを確認」という案内と、索引・進捗を毎回読むように見える開始案内は、2026-12-04に軽量読込方式へ修正済み。詳細履歴は必要な範囲だけ参照する。
- 既存の分野別資料リンクは重要な索引なので、重複・存在確認をせず一括削除しない。

## 5. 次に行う管理整備
1. [x] PROJECT_INDEX.mdの開始案内を軽量読込方式へ修正（索引・履歴リンクは保持）。
2. [x] README (1)/(2)の関連フォルダ候補を照合。正式統合は名称差があるため保留。
3. README内の現行・旧リンクと全リンク先の存在を検証する（継続中）。
4. WORKSPACE_RULES.mdからBGM・画面遷移・画像確認などの共通規則を分野別仕様へ移す候補を整理する。元の記録は保持する。

## 6. 追加で見つかった要確認事項
- `maps/territory_layers/README.md` が案内する `.github/workflows/composite-territory-map.yml` は、2026-12-04のmainブランチGit treeに存在しない。READMEと実装の不一致として調査する。
- `continent_master.png`、`maps/reference_assets/master_map.png`、`maps/territory_layers/master_map.png` は同じblob SHA。複製の用途・参照先を確認するまで削除しない。


## 7. 追加検証（2026-12-04・main）

### 地図合成workflowの実在性
- mainのGit treeに存在するworkflowは .github/workflows/deploy.yml のみ。
- baseline/test のGit treeにも .github/workflows/ は存在しない。
- GitHubのファイル履歴検索でも .github/workflows/composite-territory-map.yml のコミットは確認できなかった。
- READMEに記録されたRun ID 46327811205 とArtifact ID 15336392832 は、現行Actions履歴・Artifacts一覧から再確認できなかった。
- 現在のActions履歴にはPages公開用workflowの実行が多数あり、直近の管理文書更新コミットもPages公開workflowで成功している。これは地図合成workflowの存在を意味しない。
- 結論：地図合成workflowは「現行mainで利用可能」と扱わず、READMEを過去の未検証記録へ変更した。画像レイヤー原本は変更していない。

### README (1)/(2)の所在判断
- README (1)：「大陸地図のマスター画像を保存するフォルダ」「原本を直接加工せず複製して使用」。maps/reference_assets/ の用途に最も近いが、READMEメモ自体はルートに残す。
- README (2)：「アルセリア大陸地図の編集用レイヤー」「地形マスターを変更せず各レイヤーを独立管理」。maps/territory_layers/ と関連する可能性はあるが、同フォルダは国別領土レイヤーであり「アルセリア大陸地図」と同一用途とは断定できない。移動・削除・統合は保留。
- continent_master.png、maps/reference_assets/master_map.png、maps/territory_layers/master_map.png は同じblob SHA b3500a9b366fb77722dd212baf39eb54d59f8144（4,128,995 bytes）。複製の用途を参照コードと画像の目視で確認するまで保持する。

### リンク検査の範囲
- ルートの開始案内、管理手順、台帳、索引、地図READMEを優先して確認中。
- 全84件のMarkdownを対象とする機械的な相対リンク検査は未完了。未検査のリンクを「正常」とは扱わない。


## 8. Markdownリンク検査（2026-12-04・main）

- 最新のrecursive Git treeでMarkdownファイル84件を確認。
- うち75件の本文を取得し、Markdown形式の相対リンクを検査。抽出できた41リンクは、mainのGit treeに存在するファイルまたはディレクトリへ解決した。
- 検査した75ファイル内ではリンク切れ候補は見つからなかった。
- 残り9ファイルは未検査。参照定義形式・HTML内リンク・コードブロック内のパス等は今回のMarkdownリンク抽出の対象外。全リンク正常とはまだ判定しない。
- 旧棚卸し時の183ファイルに対し、2026-12-04の最新recursive treeは240エントリ（truncated=false）。ディレクトリを含むため、ファイル数はblob件数で別途更新する。


## 9. Markdownリンク検査完了（2026-12-04・main）

- 最新mainのMarkdown 84ファイルすべてについて本文を取得し、確認した。
- Markdownリンク記法から抽出できた相対リンクは合計41件。すべてGit tree内のファイルまたはディレクトリに解決し、リンク切れ候補は0件。
- 残りのファイルも確認したが、追加のMarkdown相対リンクは検出されなかった。
- 参照定義形式・HTMLのhref/src属性も追加確認した範囲では検出なし。コードブロック内の文字列、裸のURL、JavaScript内のパス、実行時に組み立てられるURL、GitHub Pagesでの実アクセスまではこの検査で保証しない。
- `DEVELOPMENT_PROGRESS.md` は119,632文字（約12万文字）。全履歴を毎回読み込む運用は避け、最新の短い入口・状態ファイルから必要な見出し周辺だけを参照する。原本の削除・短縮は行わない。
- 以前の「75/84・残り9件」という中間記録は、この完了記録で更新する。


## 10. 巨大進捗記録と現行管理文書の整合性確認（2026-12-04）

- `DEVELOPMENT_PROGRESS.md` は119,632文字、見出し270件。長期履歴・重複見出し・当時の作業メモが混在している。
- 同ファイル内には旧 `mira-srpg-test` を作業先とする記述や、毎回全文を最初に読む旧手順が残る。後続箇所には新リポジトリ移行後の記録もある。現行の `START_HERE.md`／`WORKSPACE_RULES.md`／`docs/DEVELOPMENT_MANAGEMENT.md` と読み順・作業先が競合し得る。
- `WORKSPACE_RULES.md` は旧repo名を履歴として含むが、見出しで「旧ルール履歴」「現行適用外」と区分している。現時点で本文全体を削除・短縮しない。
- `PROJECT_INDEX.md` は21見出しあり、2026-11-29の旧棚卸し案内と2026-12-04の新管理入口が併存。古い案内が現行指示に見えないか、各リンク先と役割を照合する必要がある。
- `docs/PROJECT_REGISTRY.md` はリポジトリ台帳と分野別読込表を持つが、初期版のため最新treeとの全項目照合は未完了。
- 対応方針：巨大な進捗記録は履歴原本として保全し、現行の開始手順は短い入口と現行管理文書へ一本化する。旧記録を編集・移動・削除する前に、情報の正本・履歴区分を確認し、必要ならユーザー承認を得る。


## 11. 索引・台帳の実ファイル照合（2026-12-04・main）

- `PROJECT_INDEX.md` の2026-11-29由来の一覧は、資料を探すための補助索引として残し、セッション開始手順ではないことを見出し直下に明記した。既存の分野別リンク・履歴情報は削除していない。
- `docs/PROJECT_REGISTRY.md` に記載した主要入口26項目を最新mainのGit treeで照合し、すべて実在するファイルまたはディレクトリであることを確認した。
- MV資料は共通の `opening-mv/scenes.js`／`opening-mv-player.js` と、シーン固有の `player.js`／`SCENE_PROGRESS.md` を区別した。MV3には `SCENE_PROGRESS.md` があるが、MV4には確認できない。全シーンに同名ファイルがある前提で案内しない。
- `field-map-masters/forest/progress.md` 等の相対的な短縮表記は、親フォルダを含めた実パスで確認する必要がある。ルート直下の同名ファイルと誤認しない。
- 今回の照合は主要入口と索引上の候補に限定。全素材・全個別進捗の正本判定は未完了であり、存在確認できていない資料を補完・推測で追加しない。


## 12. 分野別ディレクトリ一次棚卸し（2026-12-04・main）

- 地図：`maps/README.md`、参考地図、国旗、領土レイヤーの各READMEを確認。ミルディア領土レイヤーは未制作として記録。`maps/map_effect_assets/` はREADMEのみで、記載カテゴリの実素材は未確認。
- 領土レイヤー：国旗READMEにも旧Workflow参照が残っていたため、現行mainでWorkflowが確認できない旨を追記。原本PNGは変更していない。
- 地形：`field-map-masters/forest/README.md` と `progress.md` にRGBA・外側透過、旧 `mira-srpg-test/test` 向けの履歴が残る。現行地形ワークフローのRGB・全画素不透明と仕様衝突があるため、どちらかを勝手に正本化せず未解決として扱う。
- ステージ：第1章の `map.md`／`settings.md` は案・未確定の記述が中心。SVG・JSON・QAファイルが存在しても正式マップ・ゲーム実装データとは扱わない。
- キャラクター：戦闘・フィールド・人物参考資料の役割を確認。ミラ戦闘用の参照原画像はREADME上、チャット添付のみでGitHub画像本体は未登録と記載。
- MV：シーン01〜09のフォルダは存在するが、素材の有無は不均一。05〜09は現行treeでREADME以外の画像を確認できず。MV03は画像・player・previewの存在と、SCENE_PROGRESS上の正式採用／実機確認未完了を区別。MV04は4枚の画像とREADMEがあるが専用player・preview・進捗ファイルは未確認。
- 音楽／SE：`music/README.md` がルート直下の同名音源との重複を記載。参照先確認前に削除しない。`se/` はREADMEと鉛筆音源を確認したが、採用状態はREADMEだけでは確定しない。
- 今回はREADMEと主要進捗を中心とする一次棚卸し。全画像・音声の内容、全コードからの参照、各素材の採用・不採用判定は未完了。
