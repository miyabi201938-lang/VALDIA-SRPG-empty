# U4 v048 — 実レンダラー入口の特定と静的接続監査 (2026-12-16)

## 対象と参照固定
- 統合計画 `docs/character-rig/CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md` と共同完成運用、原画固定仕様、ミラ制作記録、v043/v046/v047をmainから確認。
- `unified-character-u4-v008.html` Git blob `e417a411579c542c77be366e57927ddabe737a4a`
- `unified-character-mesh-u4-v008.js` Git blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad`
- `u4_capture_bundle_builder_v047.js` Git blob `66fee4cf1f7b4e5ef9b69d7ad98d9de4e1caf812`
- v048 probe Git blob `b7c88a75a028421724b26db5f23d154413eb4538`（GitHub mainから再取得済み）

## 今回の実行結果
GitHubから取得した上記3ファイルの**実テキスト**に対し、V8 JavaScript実行環境で10項目の静的文字列契約検査を実行し、10/10一致。
検査項目: HTMLからU4 v008スクリプト参照、body.pose(t,mode)、z.r.Fを渡すcreateUnifiedHeadFrame、createSharedTailTrack、.at(t)、全身・顔アップ両render、共有メッシュloader、v047 bundle builder存在、HTMLからbuilder未呼出し。
これは**静的ソース配線の確認**であり、保存したv048 Node.jsプログラムを直接実行した結果ではない。新規probeは同じ10条件を検査するための再実行可能コードで、保存版のNode実行は未実施。

## 実際の取得入口
- ブラウザ試験入口: `docs/character-rig/unified-character-u4-v008.html` 内の `draw()`。
- 実FK: `z=body.pose(t,mode)` の `z.r.F` を `createUnifiedHeadFrame` に渡す。**skullFK 4×4の実行時抽出方法は未特定**。
- 毛髪: `createSharedTailTrack(...).at(t)`。**毛束頂点ID/三角形インデックスのエクスポートは未実装**。
- 顔/全身: `renderUnifiedPortrait` / `renderUnifiedBody` はラスタ出力経路。ラスタRGBAはメッシュの安定頂点IDを証明しない。
- v047 bundle builderはHTMLから呼ばれていない。現時点で実フレーム収集は**0**。メッシュ出所を文字列で自己申告しても認証とはならない。

## 次の一工程（実用性優先）
既存HTML/エンジンを変更せず研究専用の読込アダプタから、実行時に `z.r.F`、顔/髪の三角形・頂点配列、動的hair.at(t)を同じtで取得する。座標空間（頭蓋ローカル/ワールド）を記録し、実際に同一の安定頂点IDを付与できるか確認。v047→v043を保存版で直接実行し、少なくとも2フレームの出所・トポロジー・変位を監査する。もしレンダラーがラスタ専用ならメッシュ生成前の関数を特定する。原画照合・自然な動き・外観承認なしに実用合格としない。

## 境界
今回の10/10は**静的契約の合格のみ**。実U4連続フレーム、毛髪の実変形、頭蓋FKの4×4行列、原画同一性、ゲーム縮小描画は未検証。合成の座標値も人体実測値も使用していない。承認済みダークブラウンの髪色は不変。画像生成なし。正式素材、ゲーム、エディタ、保管庫、並行制作記録を変更せず、研究専用ファイルのみ新設。

参考: OpenUSD UsdSkel https://openusd.org/release/api/usd_skel_page_front.html および https://openusd.org/release/api/_usd_skel__schemas.html （2026-12-16閲覧）。関節順序、変換空間、スキニングの区別を参考にしたもので、U4固有APIの保証ではない。
