# 地図・世界設定資料

正式な世界設定はルートの `world.md` を参照する。地図画像は用途別のフォルダに分類して保管する。

## マスター地図・国別地図
- ルート直下にある既存の地図画像は、移行時点の原本としてそのまま保持する。
- マスター地図・国別地図のファイル名や配置を変更する場合は、参照先を確認してから行う。
- `maps/reference_assets/README.md`：マスター地図・参考画像の保管案内。

## 国別領土レイヤー
透明PNGの領土レイヤーは `maps/territory_layers/` に保存する。

- `almeria_green.png` — アルメリア
- `valdia_red.png` — ヴァルディア
- `eastern_coalition_yellow.png` — 東方連合
- `southern_purple.png` — 南部諸侯
- `nordland_blue.png` — ノルトラント
- `borders.png` — 国境線
- `master_map.png` — レイヤー合成の基準地図
- `territory_map_preview.png` — プレビュー画像（保存状況・用途は個別に確認する）

詳細・合成手順は [領土レイヤーREADME](territory_layers/README.md) を参照。

**ミルディアの領土レイヤーは未制作。** 現時点でファイルがないことは不整合ではない。

## 国旗
国旗PNGは `maps/reference_assets/flags/` に保存する。ファイル一覧は [国旗README](reference_assets/flags/README.md) を参照。

## 保全ルール
- マスター地図・国境線・各国の原本レイヤーを無断で変更・削除・移動しない。
- 合成画像と原本レイヤーを区別する。
- ファイル名や配置を変更するときは、README・Workflow・ゲーム側の参照先を確認する。
