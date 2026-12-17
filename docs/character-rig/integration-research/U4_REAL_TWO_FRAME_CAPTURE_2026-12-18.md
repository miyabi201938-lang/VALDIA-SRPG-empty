# U4 実FK・動的髪・顔髪ラスタの二時刻実行（2026-12-18 JST）

## 今回の実成果（研究専用・正式採用不可）
GitHub main から以下の実ソースを取得し、同一の JavaScript V8 実行環境内で `new Function` により実行した。単なる静的検査や人工座標ではない。

- `unified-head-frame-u1-v001.js`（U4が参照する頭部FKアダプタ）
- `unified-character-mesh-u4-v008.js` blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad`
- `sprite-engine-bridge-v020.html` blob `85cfacb4f35ddab3fbe44d00c69c1f9d2cb8cb52`
- `face-art-engine-v007.html` blob `fe3cb03b93123e7f36fcbbb6a7e1dd906fc678db`
- `mira-character-art-master-u2-v001.json` blob `1da29fd9258a3e8400dcd1b87f60e71ab5a490aa`
- `hair/hair_tail_length_v019.js`（既存の動的毛髪長さモジュール）

実行経路：U1 + U4 を同一 Function スコープで評価 → `loadSharedMeshEngines(bodyHTML,faceHTML,master)` → `createSharedTailTrack(engines,lengthModule.exports,{mode:'walk',samples:16,period:1.1})` → 各時刻 `z=engines.body.pose(t,'walk')`, `hair=track.at(t)`, `renderUnifiedBody(engines,z,18,{hair})`。長さモジュールは `new Function('module','exports',source)` でロードした。U4のみの初回実行は `createUnifiedHeadFrame is not defined` で失敗し、既存U1の同一スコープ読み込みで解消した。

| 時刻 t | U4 実ラスタRGBA | 非透明画素 | 顔髪三角形数（render戻り値） |
|---|---:|---:|---:|
| walk 0 | 491,520 byte (320×384×4) | 22,704 | 69,376 |
| walk 0.25 | 491,520 byte (320×384×4) | 23,129 | 69,376 |

**実U4取得0フレームの障害は、実FK・動的髪を渡したU4の実描画呼出しについては二時刻で解消した。** ただし `triangles` は描画戻り値の集計であり、個別顔・髪頂点バッファを保存した証拠ではない。RGBA配列は実行中に取得したがPNG保存・目視・原画アトラス投影・iPhone動作・実メッシュ個別エクスポートは未実施。髪の時刻別形状差の数量評価も未実施。原画承認済み外観の証明ではない。

## 作画側への引き渡し
- **座標契約**：実FK姿勢 `body.pose(t,mode)` の `z.r.F` をU1頭部フレームと共用し、U4 `renderUnifiedBody` に同一 `z` と動的 `hair` を渡す。顔と髪を別々の独自姿勢で配置しない。描画はyaw=18°の320×384 RGBA、アルファを含む。
- **最小接続例**：`const z=engines.body.pose(.25,'walk'); const hair=track.at(.25); const frame=renderUnifiedBody(engines,z,18,{hair});`。上記6原本を同一環境へ読み込み、U1+U4を同一JSスコープで評価すること。実際に実行したV8経路を採用。
- **既知制約**：原画アトラス未読込、髪色はマスター既存の承認済み暗いダークブラウンを変更せず、現描画は試験用仮色。静止原画と見た目の一致・実用合格は未判定。個別頂点・実PNG・市松・縮小例・スマホプレビューは次工程。
- **次の最短工程**：同じU4二時刻のRGBAを実PNGと市松比較として書き出し、顔髪別の実頂点を抽出して作画側へ渡す。追加検査ランナーの作成は不要。原画が未確認の間は技術試験として扱う。

参考：OpenUSD UsdSkel 公式 https://openusd.org/release/api/class_usd_skel_skeleton_query.html （関節local/skel/worldの区別）。本工程ではU4既存FKをそのまま利用し、人体の寸法や毛髪物理定数を新規実測したわけではない。正式素材・ゲーム・エディタ・保管庫は変更しない。


## 2026-12-18 継続：実二時刻描画のブラウザ可視化
- 既存U1/U4 v008・body v020・face v007・U2 master・hair v019をGitHub mainから取得し、JavaScript V8上で**再度実行**。walk 0 / 0.25 ともRGBA 491520 byte、非透明画素22704 / 23129、描画三角形69376 / 69376。人工入力ではなく既存実FK＋動的毛髪を使用。画像の原画一致は未検証。
- [研究専用ライブプレビュー](u4-two-frame-live-preview.html) を追加。ブラウザでGitHub Pages上の既存ソースを取得して同じ描画をCanvasに表示し、実行時の画素数を表示する。**このHTMLのブラウザ実行・iPhone表示は今回未検証**。既存エンジン原本は無変更。ソース固定の参照blob: U1 420acd3310cf1677e42ceca05e1e5d8ba9d9bab7, U4 e7e4a6f520ab0726f8634da6a1012ea4f62d96ad, body 85cfacb4f35ddab3fbe44d00c69c1f9d2cb8cb52, face fe3cb03b93123e7f36fcbbb6a7e1dd906fc678db, U2 1da29fd9258a3e8400dcd1b87f60e71ab5a490aa, hair 238f2deafce9e2d425bfd18d76be3bb054429615。HTML自体はmainの同名ソースを相対参照するため、将来の改変時はblobを再照合すること。
- 作画側へ：上記HTMLは原画未投影の技術プレビューであり、採用画ではない。実RGBAをCanvasで可視化する入口として利用可能。次の最短工程は**実原画アトラス投影と部位別顔髪メッシュ抽出**。承認済み暗いダークブラウン設定・正式素材・ゲーム・エディタ・保管庫は変更なし。
- CG参照: OpenUSD公式 UsdSkel https://openusd.org/release/api/_usd_skel__schemas.html （2026-12-18確認）。FK座標系の区別のみ参照、人体・毛髪の実測値は追加していない。
