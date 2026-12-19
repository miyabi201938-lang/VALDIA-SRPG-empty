# 開発再開の入口（最初に読むファイル）

このファイルは『興亡のヴァルディア』の全開発共通の入口。新しいチャット・新しい作業セッションでは、まずこのファイルだけを読む。

## 最優先：正式ゲーム開発方針（2026-12-11）
- [正式ゲーム開発方針](WORKSPACE_RULES.md) の冒頭を正本とする。旧game.jsは保全対象の操作・演出プロトタイプ。正式ゲームは既存エディタの出力と共通エンジンで構築し、旧戦闘式・固定人物/マップ・旧AIの改修を主工程にしない。
- 現在の優先工程は共通戦闘・既存戦闘演出・データ契約の統合、プレイヤー向けUI接続、複数ステージの汎用起動検証。正式入口は採用確認まで切り替えない。画像制作は別担当、コードは一本化。

## 現在の作業方針（従来からの継続項目）
- 全開発共通の管理方式は2026-12-04に整備完了・ユーザー確認済み。通常開発を再開してよい。
- 現在の優先作業はキャラクタービルドエディタMVPの実機確認、ヘックスマップエディタの軽量化後QA、残る重さの計測・改善。
- 未確認の素材・実機動作は完成扱いにせず、対象分野の進捗へ記録する。
- 唯一の現行リポジトリ：`miyabi201938-lang/VALDIA-SRPG-empty`
- 日常の保存先：`main`
- `baseline/test`、旧リポジトリ、本番公開リポジトリは保全対象。明示許可なしに変更しない。

## 建築・マップオブジェクト制作（必須）
- [国家別建築・オブジェクト制作指針](docs/NATIONAL_ARCHITECTURE_OBJECT_GUIDE.md) を生成前に確認し、対象国の様式・既存素材を考慮する。

## キャラクター画像制作（必須）
- キャラクター画像の新規作成・修正・表情差分の依頼時は、生成前に [キャラクター画像制作共通ルール](characters/CHARACTER_IMAGE_RULES.md) と対象人物の承認済みマスターを確認する。局所編集の画素一致検査・透過PNGと市松確認画像の提出までを一工程とする。

## 次に読むファイル（最小限）
1. [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) — 現在地と次の一手。毎回読むのはここまで。
2. 作業対象が決まったら [PROJECT_INDEX.md](PROJECT_INDEX.md) から該当資料だけ読む。
3. [docs/DEVELOPMENT_MANAGEMENT.md](docs/DEVELOPMENT_MANAGEMENT.md) は手順の確認・変更時だけ読む。
4. [docs/PROJECT_REGISTRY.md](docs/PROJECT_REGISTRY.md) は新しい分野の着手時、リポジトリ区分の確認時だけ読む。

**通常セッションの基本読込は `START_HERE.md` と `DEVELOPMENT_STATUS.md` の2ファイル。** 索引・台帳・詳細履歴を毎回まとめて読み込まない。

## 読み込み禁止ではなく「必要時だけ読む」もの
- `DEVELOPMENT_PROGRESS.md`：大きな詳細履歴。毎回全文を読まない。対象作業の履歴確認が必要な場合だけ、該当見出し・範囲を読む。
- `maps/terrain/masters/library.json`：画像データを含む大容量ファイル。マスター一覧・画像データの作業時だけ読む。通常の進捗確認では開かない。
- `game.js`、`images.js`、HTML、画像、音声：対象作業で必要なものだけ読む。

## セッション開始時の返答
確認後は長い再説明をせず、次の3点だけ短く伝える。
1. 現在の作業段階
2. 今回読む必要がある対象ファイル
3. 次に実施する一つの作業

## 最優先
この入口と [WORKSPACE_RULES.md](WORKSPACE_RULES.md) の現行ルールを優先する。古い資料内に異なるリポジトリ指定や読み込み順が残っていても、現行ルールに従う。内容を削除・上書きする前には原本と参照関係を確認する。


## 現在の優先作業（2026-12-04）
- キャラクタービルドエディタ：`tools/character-build-editor/`。クラス・スキル・装備・5人のビルドを編集し、JSONで保存／読込。
- 軽量マスター登録：`maps/terrain/masters/incoming/README.md`、`tools/hex-map-editor/scripts/build_library_index.py`、`.github/workflows/hex-master-pipeline.yml`。
- 軽量化の設計：`docs/HEX_MASTER_LIGHTWEIGHT_PIPELINE.md`。
- エディタ実機QA：`tools/hex-map-editor/README.md` と `docs/HEX_MAP_EDITOR_AUDIT_2026-12-04.md`。
