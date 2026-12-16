# U4 v053 — v052 Git blob一致・直接実行監査 (2026-12-17)

## Source
GitHub connectorで main の `u4_triangle_capture_contract_v052.js` (blob `b5f777c04e16a0e46db6221e9634bee674b5ba63`)、v052監査、v051監査、`MIRA_DESIGN_REFERENCE_LOCK_v001.md` を読み、前工程の未実行課題を選定した。

## Execution (verified)
GitHub connectorから取得したv052全文をローカル `/tmp/valdia-v053/u4_triangle_capture_contract_v052.js` に保存し、`git hash-object` を実行。出力 `b5f777c04e16a0e46db6221e9634bee674b5ba63` はGitHub取得原本のblob SHAと完全一致。
`node -v` = `v22.16.0`。
`node /tmp/valdia-v053/u4_triangle_capture_contract_v052.js` の終了コード0、標準出力:
```json
{"syntheticCasesPassed":5,"realU4Frames":0,"practicalPass":false}
```
合成5ケースは **保存原本とバイト一致するコードのNode直接実行で合格**。ただし合成5ケースのみであり、実U4メッシュ検証を意味しない。新しい正式エンジンコードは作成していない。

## Scope / limitations
実U4フレーム0、顔・髪の実三角形採取0、2時刻対応0、頭蓋FK行列0、人体実測0、動的毛髪0、原画照合0。コーナー数は永続頂点数と異なる。頂点IDが仮に存在してもフレーム間対応は未証明。単位はengine-localの未測定値。**実用合格=false**。

## Reference
OpenUSD公式 UsdSkel schemas https://openusd.org/release/api/_usd_skel__schemas.html （2026-12-17参照）。joint order、座標系、skinning/bindingを区別する設計参照でありU4実測の根拠ではない。

## Next
研究専用ハーネスから実U4の `face.mesh(1)` と `face.hairMesh(hair)` の三角形を二時刻取得する。出所、時刻、FK、座標系、トポロジーの同一性を別々に記録する。正式素材・ゲーム・エディタ・保管庫・並行制作ファイルは不変更。ミラの承認済み暗いダークブラウン維持、画像生成なし。
