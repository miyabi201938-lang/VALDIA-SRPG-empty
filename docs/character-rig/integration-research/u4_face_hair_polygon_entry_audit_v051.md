# U4 v051 — 顔・髪ポリゴン生成の実ソース静的追跡（2026-12-16）

対象 main の `docs/character-rig/unified-character-mesh-u4-v008.js`、Git blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad`。v050 の「顔・髪ポリゴン生成箇所を特定」を実施。GitHub connector から取得した原文に対し JavaScript 正規表現・文字列検査を実行。

検査結果 9/10：
- faceMeshExport: PASS
- hairMeshExport: PASS
- faceMeshConsumed: PASS
- hairMeshConsumed: PASS
- triangleVertices: PASS
- headFrame: FAIL
- poseFK: PASS
- hairTimeSampling: PASS
- noCaptureBundle: PASS
- masterPalette: PASS

## 発見
`loadSharedMeshEngines` は顔ソースを `new Function(...)` でロードし、`face.mesh=faceMesh`、`face.hairMesh=Hmesh` を外部に公開している。`inspectUnifiedHeadContacts` は実際に `[...face.mesh(1),...face.hairMesh(hair)]` を取得し、各三角形 `q.v` を `A.world` で頭部ローカルから変換している。従って、描画結果のRGBAから逆算する必要はなく、**研究用ハーネスから既存の公開メッシュ関数を直接呼ぶ経路がある**。ただし各三角形の頂点ID、トポロジー共有、頂点の同一性保証は未確認。三角形の `q.v` は頂点配列と同義ではない。頭部フレーム `A` は16要素のskullFK行列と同義ではない。

## 検証範囲
静的ソース契約のみ。ブラウザ実行、GitHub保存版のNode直接実行、実U4のメッシュ収集、二時刻連続性、FK行列構築、原画一致は**未検証**。実フレーム0件、人体実測0件、実用合格=false。次は研究専用コードで実エンジンをロードし、`face.mesh(1)` と `face.hairMesh(hair)` の三角形構造を二時刻で採取し、IDが存在するか調べる。存在しない場合は合成IDと明記し、実頂点IDと混同しない。

参考: OpenUSD UsdSkel https://openusd.org/release/api/usd_skel_page_front.html （2026-12-16参照）。座標空間・ジョイント変換とジオメトリの区別の参考でありU4実測の根拠ではない。

原画固定仕様 `MIRA_DESIGN_REFERENCE_LOCK_v001.md` を確認。ミラの暗いダークブラウンは維持。正式素材・ゲーム・エディタ・保管庫・並行制作ファイル変更なし。画像生成なし。
