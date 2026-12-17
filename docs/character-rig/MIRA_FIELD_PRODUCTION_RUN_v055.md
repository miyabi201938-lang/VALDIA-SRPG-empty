# ミラ フィールド制作 v055 — 4姿勢投影変位のスマホ静的可視化
2026-12-17 13:30 JST / main / production-only

## 確認した正本
mainの MIRA_FIELD_PRODUCTION_v001.md 末尾、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v054監査をGitHubから再取得。v054実行の手首proxy/骨盤delta値を採用。制作記録v054 blob SHA 1b0934084423c36f912607b7f7d37ca81c9b5ccc。並行研究の共通コードは変更しない。

## 実際の成果
[mira-field-projection-delta-diagnostic-v055.html](mira-field-projection-delta-diagnostic-v055.html) を制作専用に追加。v054の立ち・構え・歩行・走行の実FK投影deltaを、手首proxyと骨盤の2系列でスマホ閲覧向けSVG座標図と数表に表示する。図は原画や剣の実画素を一切含まず、v054数値を1/5縮尺でプロットする診断図。v054の剛体接続PASSは維持するが、走行で手首Δx=1117.1269、骨盤Δx=970.1827という大きな変位があり、表示上の合格とは判定しない。

**完了**：診断用静的HTMLをmainへ保存。**未検証**：ブラウザ・スマホ実機表示、原画PNG実バイトとSHA256、実画素分離、隠面、透過PNG、市松、128px縮小、自然な画面内投影。v041暫定デザイン、v004ズボン部分承認、v005膝当て未承認。外観合格・正式アニメーション・正式素材登録は行わない。

## 次工程
新しい検査ゲートを増やさず、走行の大変位がワールド座標の移動成分かカメラ投影かを既存fieldPoseとfieldProjectで切り分け、画面内の剣・鞘位置を確認する。原画v041実PNGがSHA照合できた場合のみ、v052作業台で下地衣服・腰板・隠面の実画素分離へ移る。正式素材・ゲーム・保管庫・原画・並行研究は無変更。
