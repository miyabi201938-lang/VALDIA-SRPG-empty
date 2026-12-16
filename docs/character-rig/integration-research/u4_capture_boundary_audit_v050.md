# U4 v050 — 実データ取得境界の特定（2026-12-16）

## 目的・原本
研究専用の静的検査。mainから統合計画、MIRA_DESIGN_REFERENCE_LOCK_v001.md、v049監査を読み、次の実データ採取の障害位置を具体化した。
- U4 HTML: `docs/character-rig/unified-character-u4-v008.html` blob `e417a411579c542c77be366e57927ddabe737a4a`
- U4 mesh: `docs/character-rig/unified-character-mesh-u4-v008.js` blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad`
- v047 bundle: `u4_capture_bundle_builder_v047.js` blob `66fee4cf1f7b4e5ef9b69d7ad98d9de4e1caf812`

## 実行結果
GitHub connectorで取得した上記3原本文字列に対し、V8の文字列・正規表現検査を実行。10/10一致（poseInDraw, headFrameComputed, hairSampleAtTime, bodyRasterReturned, portraitRasterReturned, bodyFaceRasterCall, faceHairMeshNotExposed, bundleNeedsGeometry, bodyUsesPolygons, headFrameAvailable）。**静的契約の成立のみ**。保存版Nodeの実行でもブラウザ実行でもない。

## 確認した境界
HTMLの `draw()` は `body.pose(t,mode)` で姿勢 `z` を取得し、`createUnifiedHeadFrame({frames:z.r.F,...})` で頭部座標系 `A` を計算、`createSharedTailTrack(...).at(t)` で髪サンプルを得ている。一方、`renderUnifiedBody` と `renderUnifiedPortrait` は `face.render(...)` を呼び、表示側は `rgba` を `putImageData` する。v047は `skullFK` 16数値と `face/hair.vertices`（ID・local）および `triangles` を要求する。HTMLの描画呼出しからはこの形式を組み立てていない。したがって **姿勢と髪サンプルはレンダラー呼出し前に存在するが、顔・髪の頂点IDと接続は表示用ラスタの戻り値からは直接取得できない**。実際に内部で保持される幾何情報の有無は未確認。頭部座標系 `A` は16要素FK行列と同義ではない。

## 次工程
研究用独立ハーネスで `loadSharedMeshEngines` と実姿勢を読み込み、`face.render` の前段にある実顔・髪ポリゴン生成箇所を特定する。実頂点IDが存在しなければ識別子の生成規則を明示し、v047の出所識別と混同しない。二時刻以上の実フレームを採取し、行列の座標空間・乗算順序・髪の連続性を別々に検証する。**実フレーム0、実メッシュ0、動的毛髪・原画照合・実用合格はいずれも未検証**。今回は数値仮値・人体実測値を用いない。

## 参考・保全
OpenUSD UsdSkel公式資料（2026-12-16参照）https://openusd.org/release/api/_usd_skel__intro.html および https://openusd.org/release/api/_usd_skel__schemas.html 。joint-local / skeleton / world空間の区別と関節順序の扱いを参照。これはU4実動作の証拠ではない。
ミラの承認済み暗いダークブラウンを保持。正式素材・ゲーム・エディタ・保管庫・並行制作ソースは無変更、画像生成なし。
