# U4 v052 — triangle capture contract (2026-12-17)

## Source review
main の `unified-character-mesh-u4-v008.js` (blob e7e4a6f520ab0726f8634da6a1012ea4f62d96ad) と v051、v047、`MIRA_DESIGN_REFERENCE_LOCK_v001.md` を GitHub connector で取得。v051 の `inspectUnifiedHeadContacts` が `face.mesh(1)` / `face.hairMesh(hair)` を呼び、三角形 `q.v` を `A.world` に渡す経路を再確認。

## Change
研究専用 `u4_triangle_capture_contract_v052.js` を新規作成。三角形ごとに3頂点×3有限座標を要求し、`vertexIds` が存在してもフレーム間の安定性を自動認定しない。合成テスト5ケースをコード化（IDなし、IDあり、非三角形、非有限座標、空配列）。`stableCorrespondenceVerified:false` を固定し、実U4由来の証明と分離。

## Verification
GitHub main の保存ファイルを再取得、blob b5f777c04e16a0e46db6221e9634bee674b5ba63、静的4条件一致。実行環境から raw.githubusercontent.com への DNS 解決失敗（curl exit 6）。**Node.js で保存版を直接実行できていない。合成試験は未実行であり 5/5 合格とはしない。** 実U4採取0フレーム、人体実測0件、頭蓋FK・動的毛髪・原画照合は未検証。実用合格=false。

## Reference
OpenUSD UsdSkel official API https://openusd.org/release/api/usd_skel_page_front.html （2026-12-17確認）。ジョイント・座標変換とスキニングの概念参照でありU4実測の証拠ではない。

## Next
保存版を直接実行して合成5ケースを確認後、研究専用ハーネスから実U4顔髪三角形を2時刻採取する。三角形コーナーと永続頂点IDを混同しない。承認済み暗いダークブラウン維持。正式素材、ゲーム、エディタ、保管庫、並行制作ファイルの変更なし。画像生成なし。
