# ミラ制作独立工程 v036 — 2026-12-16 15:30 JST

## 実施
mainの制作記録末尾、意匠固定、静止承認、統合計画、v035ランナーと実field rig HTML、v032/v033をGitHub connectorから取得して確認。実field rig HTMLの実scriptタグは `<script>...` だが、v035の正規表現はJSリテラル内のバックスラッシュが二重で、`\s` / `[\s\S]` として機能せずscript抽出に失敗する構造的な問題を発見。

## 実成果
制作専用 `mira-field-real-rig-integration-runner-v036.cjs` を新設し、script抽出正規表現を正しいJSリテラルへ修正。さらに抽出本文に `fieldPose` / `fieldProject` があることをVM実行前に確認。v035、共通rig、v032/v033は変更しない。実field rig blob SHA c1a6ebfc747e43f76d28bf3547cc3d54624a7129、v032 SHA 4b3d7fe2606facc56c2882a4df90873c8ef20f70、v033 SHA 1bc8f0595020f89f17c149ebd839be07944cccd3。

## 検証範囲と制約
GitHub上の実HTML先頭に `<script>` が存在すること、旧regexの二重エスケープ、修正済みコードの保存を確認。Nodeの4姿勢通し実行は未実施でPASSを主張しない。実原画PNGのバイト列・SHA256照合、実握り位置、実画素分離、透過PNG、市松、縮小外観、スマホ実機は未検証。仮形状の外観承認なし。

## 次工程
v036と原本HTML・v032/v033を同じディレクトリに取得し、`node mira-field-real-rig-integration-runner-v036.cjs` を実行。失敗した場合は失敗箇所を記録して最小修正。通過後は原画実バイナリの入手・SHA照合を優先し、下地衣服/隠面/腰板の実画素へ。v041暫定、v004ズボン部分承認、v005膝未承認を維持。正式素材・ゲーム・保管庫・三系統並行研究は無変更、mainのみ。
