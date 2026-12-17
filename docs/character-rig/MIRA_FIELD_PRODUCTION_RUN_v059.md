# ミラ制作 v059 — v058実FK4姿勢接続ランナー
2026-12-17 20:25 JST / main / production-only

## 参照
mainのMIRA_FIELD_PRODUCTION_v001.md末尾、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v058記録・実装、v034/v040ランナーを確認。v041暫定、v004ズボン部分承認、v005膝当て未承認を維持。

## 実施
[mira-field-root-neutral-real-fk-v059.cjs](mira-field-root-neutral-real-fk-v059.cjs) を新規追加。既存field rig HTMLのFK部分をv040同様に分離し、v058 captureNeutralをstand/ready/walk/runの実fieldPose・fieldProject・Nへ接続。入力元2ファイルのGit blob SHAを固定して変更時は停止。手首の骨盤相対2D変位、鞘固定、骨盤3D移動をJSON表示。人工画像・正式素材・共通エンジンは変更しない。

## 検証と限界
GitHub保存済みv059のJavaScript構文はV8でPASS。**Nodeによる実骨格4姿勢の通し実行は未実施、数値PASSは未主張。** v058の透視投影下のルート並進除去は骨盤回転・カメラ移動を除去しない。実原画v041 SHA256期待値790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36の実バイト照合なし。実画素分離、下地・隠面、透過PNG、市松、128px比較、スマホ外観は未完。外観未承認。

## 次工程
v059をNode実行して実骨格4姿勢の座標を取得し、v054/v057と比較する。大きな局所変位が残る場合は骨格回転・手首姿勢の見え方を優先して修正。原画実バイトが入手できたらv052を使い腰板・下地衣服の実画素分離へ移行する。検証専用コードの連鎖は増やさない。正式素材・ゲーム・保管庫・三系統研究は無変更、mainのみ。
