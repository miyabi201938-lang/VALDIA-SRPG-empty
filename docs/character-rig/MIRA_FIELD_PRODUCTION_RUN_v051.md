# ミラ フィールド制作 v051 — マスク作業台の実用修正
2026-12-17 JST / main / production-only

## 確認
main の MIRA_FIELD_PRODUCTION_v001.md 末尾、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v050作業台を取得。v050 Git blob beb4dbf06d694290f6973ea51969cb2bb8d2c796。原画v041暫定、v004ズボン部分承認、v005膝当て未承認を保持。

## 実装
[mira-field-source-mask-workbench-v051.html](mira-field-source-mask-workbench-v051.html) を独立新規作成。v050は描画のたびに1025×1535の一時canvasを作成していたため、v051は原画読み込み時に一度だけoverlayCanvasを確保し再利用する。マスクが原画の不透明画素を衣服・装甲それぞれ一つも覆っていない場合、空の透過PNGセットの出力を停止し指定数を表示。元画素・SHA-256検証・マスクJSON形式・出力内容・既存ファイルは変更しない。

## 区別
実装とGitHub保存完了。ブラウザ実機動作・性能差・v041原画実バイト照合・実画素マスク作画・隠面補完・透過PNG/市松/128pxの実出力・外観は未検証。外観合格を主張しない。検査のための検査ではなくスマホ作業の不要なメモリ割当と空出力を減らす制作改善。v040/v045のNode通し実行も未完。

## 次
実原画PNG（v041 SHA-256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36、1025×1535）が確認できれば衣服/腰装甲の実画素マスクを作り、実透過PNG、市松、縮小比較を提出する。取得できなければv040の実骨格4姿勢接続の実行を優先し、類似作業台の追加は止める。正式素材・ゲーム・保管庫・共通研究は無変更。