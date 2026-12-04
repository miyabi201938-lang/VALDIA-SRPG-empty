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
