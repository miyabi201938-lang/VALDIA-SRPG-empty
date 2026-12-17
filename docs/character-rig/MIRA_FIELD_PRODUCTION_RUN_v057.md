# ミラ フィールド制作 v057 — 骨盤基準の剣・鞘表示変換
2026-12-17 15:30 JST / main / production-only

## 参照
mainのMIRA_FIELD_PRODUCTION_v001.md末尾、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v054/v056監査、v033ソケット実装を取得。固定仕様はv041暫定（PNG期待SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36）、v004ズボン部分承認、v005膝未承認。原画PNGバイト未取得。

## 実施
[mira-field-pelvis-centered-display-v057.cjs](mira-field-pelvis-centered-display-v057.cjs)をmainの制作専用新規ファイルに保存。v054実FK投影記録の4姿勢について、元の手首・骨盤deltaを残したまま、表示診断用に骨盤中心の剣側手首deltaと鞘側骨盤delta=0を出す。歩行の手首残差(-51.2817,7.2883)、走行(146.9442,-81.1152)を再現。入力非有限拒否、元データ非破壊、未承認維持を含む6アサーションをNode v22.16.0でローカル実行しPASS。これは**v054保存数値の再計算**であり、実fieldPoseの再実行ではない。

## 限界
骨盤を画面中心に置く表示診断であり、カメラやルートの原因特定、実際の剣鞘位置修正ではない。手首は握り位置の代用。原画SHA照合、実画素分離、下地・隠面、透過PNG、市松、128px外観、スマホ実機、承認は未完。外観未合格。v041暫定、v004部分承認、v005未承認を維持。既存原画・正式素材・ゲーム・保管庫・共通研究は変更しない。

## 次工程
fieldPoseの骨盤ワールド位置とfieldProjectの入力を実コードで比較し、走行の大変位が骨格ルートか投影かを特定。実PNGを取得し期待SHA照合できた場合のみ、v052で実衣服・腰板を分離し透過PNGと市松・縮小比較を提出。検査コードの増殖を避ける。
