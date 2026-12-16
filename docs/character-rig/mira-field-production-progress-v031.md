# ミラ制作 v031 — 剣・鞘の独立剛体接続（2026-12-16 10:30 JST）

main の MIRA_FIELD_PRODUCTION_v001.md 末尾（v030）、MIRA_DESIGN_REFERENCE_LOCK_v001.md、MIRA_STATIC_MASTER_APPROVAL_GATE.md、CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md、v029/v030 を確認。原画v041は暫定、ズボンv004部分承認、膝当てv005未承認。

[制作専用実装](mira-field-sword-sheath-rigid-attachment-v031.js) を追加。剣は手、鞘は骨盤の独立支点・角度・平行移動を使用。各部品の全点へ同一剛体変換を適用し、柄頭・鍔・切先の相対距離を保持する。元原画ピクセルを生成・変更しない。承認フラグは常にfalse。

GitHub保存後の原本SHA: `4f541dcf63e86a49bbeb33311df5ad5b940ef44a`。取得したJS本文をV8で実行し人工座標5条件PASS。Node CLI同梱assertは未実行。剣と鞘の実画像・実骨格ソケットへの配線、鞘口の軸一致、身体による遮蔽、実PNG/SHA、縮小外観は未検証。座標・支点は技術試験値で実測ではない。

次工程：v031を実field rigの手・骨盤socketへ接続し、v022/v023の遮蔽合成に渡す。実PNGと期待SHAが照合できた場合のみ原画の剣・鞘・下地を部品化し、実透過PNG、市松、縮小比較を作る。正式素材・ゲーム・保管庫・並行研究は変更なし。mainのみ。