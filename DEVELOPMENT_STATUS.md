# 開発管理・全体状況

最終更新：2026-12-04
状態：**開発管理方式の統一作業中。通常のコンテンツ開発は停止中。**

## 現在の基準
- リポジトリ：`miyabi201938-lang/VALDIA-SRPG-empty`
- ブランチ：`main`
- 開発再開の入口：[START_HERE.md](START_HERE.md)
- 共通手順：[docs/DEVELOPMENT_MANAGEMENT.md](docs/DEVELOPMENT_MANAGEMENT.md)
- リポジトリ一覧：[docs/PROJECT_REGISTRY.md](docs/PROJECT_REGISTRY.md)

## 既存資産として確認できたもの
- 開発進捗：[DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md)（約269KB。詳細履歴として保持）
- 資料索引：[PROJECT_INDEX.md](PROJECT_INDEX.md)
- 作業ルール：[WORKSPACE_RULES.md](WORKSPACE_RULES.md)
- ヘックスマップエディタ：[tools/hex-map-editor/README.md](tools/hex-map-editor/README.md)
- 共通マスター一覧：[maps/terrain/masters/library.json](maps/terrain/masters/library.json)（約7.5MB。通常時は読み込まない）
- 地形制作基準：[maps/terrain/HEX_TERRAIN_MASTER.md](maps/terrain/HEX_TERRAIN_MASTER.md)
- ChatGPTの会話継続・容量調査：[docs/CHATGPT_CONTINUITY_AND_STORAGE_DIAGNOSIS.md](docs/CHATGPT_CONTINUITY_AND_STORAGE_DIAGNOSIS.md)

## 管理方式の統一タスク
- [x] 現行リポジトリ・mainブランチを確認
- [x] 既存の入口・索引・作業ルール・巨大ファイルを確認
- [x] 開発再開用の短い入口と状況ファイルを作成
- [ ] 全開発共通の管理手順を確定・反映
- [ ] 全開発分野の資料・原本・進捗の所在を棚卸し
- [ ] 作業分野別の「開始時に読むファイル」一覧を完成
- [ ] 古い指示と現行指示の優先順位を整理（履歴は保持）
- [ ] 変更後の全ファイルをGitHubから再取得して検証
- [ ] 管理方式の完成判定を行い、ユーザーに確認してもらう

## 作業停止の解除条件
上記タスクが完了し、開始・作業・保存・検証・引き継ぎの一連の手順が文書化され、実際に参照できることを確認した後に限り、通常の開発を再開する。

## 次に行うこと
全開発共通の管理手順を整備し、既存のWORKSPACE_RULES.md・PROJECT_INDEX.mdと矛盾しないように接続する。大容量の進捗全文やマスターJSONは読み込まず、必要な範囲だけ扱う。
