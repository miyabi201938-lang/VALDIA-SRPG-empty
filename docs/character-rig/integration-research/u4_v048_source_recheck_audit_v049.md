# U4 v049 — main原本の静的配線再照合（2026-12-16）

## 目的
v048の未解決事項である実行時メッシュ採取の前に、研究用捕捉入口が既存HTMLに存在するかを、現在のmain原本で再照合する。正式ソースは変更しない。

## mainから直接取得した参照
- 統合計画: `docs/character-rig/CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md` blob `02c74f3f1213d5add6732f7b028d8f853ace1afa`
- ミラ固定仕様: `docs/character-rig/MIRA_DESIGN_REFERENCE_LOCK_v001.md` blob `2013c95363f9976444af970911d56a21f48852fa`
- HTML: `docs/character-rig/unified-character-u4-v008.html` blob `e417a411579c542c77be366e57927ddabe737a4a`
- エンジン: `docs/character-rig/unified-character-mesh-u4-v008.js` blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad`
- v047: `docs/character-rig/integration-research/u4_capture_bundle_builder_v047.js` blob `66fee4cf1f7b4e5ef9b69d7ad98d9de4e1caf812`
- v048: `docs/character-rig/integration-research/u4_renderer_entrypoint_probe_v048.js` blob `b7c88a75a028421724b26db5f23d154413eb4538`

## 今回実行した検査
GitHub connectorで取得した3原本テキストに対し、v048 `inspect` の10個の `includes` 判定をV8で同一条件により再実行した。10/10真。個別: browserEntrypoint, pose, skullFK, dynamicHairTrack, hairAtTime, bodyRender, portraitRender, sharedMeshLoader, bundleBuilder, noCaptureInvocation = true。

追加の探索的文字列検査: HTMLの `export.*(vertices|mesh|topology)` 正規表現一致=false。これはエクスポート機能不存在の網羅的証明ではない。HTMLからの `buildCaptureBundle(` 呼び出しは見つからない。**v048保存版Nodeプログラムを直接実行したわけではない**。実U4連続フレーム=0、頂点ID/トポロジーの実取得=0、skull 4x4 FK実取得=0。

## 判定・次工程
静的配線10項目のみ合格。U4実用判定=未合格。次は研究専用アダプタから実レンダラーの同時刻FK・顔髪頂点・動的髪座標を採取し、実データをv047→v043に通す。取得不可能ならラスタ出力とメッシュ生成の境界を具体的に特定する。仮値・合成値・人体実測は今回なし。原画投影/外観は未検証。

OpenUSD UsdSkel: https://openusd.org/release/api/usd_skel_page_front.html および https://openusd.org/release/api/_usd_skel__schemas.html （2026-12-16参照）。座標空間と関節順序の区別を参考にしたもので、U4の実行動作の証拠ではない。

承認済み髪色（暗いダークブラウン）、原画、正式素材、ゲーム、エディタ、保管庫、並行制作領域を変更しない。画像生成なし。
