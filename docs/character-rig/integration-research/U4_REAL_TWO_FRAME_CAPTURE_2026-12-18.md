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


## 2026-12-18 継続：既存実描画の再実行とPNG書出し導線
- GitHub mainのU1/U4/body/face/U2/hairの実原本6点をコネクタで取得し、同一V8内で実行。Git blob SHAは前節の固定値と全件一致。walk t=0 / 0.25 のRGBAは各491,520 byte、非透明画素22,704 / 23,129、triangles各69,376。描画戻り値には rgba / ids / depth / texIds / frame 等が存在することを実確認。
- 既存の [二時刻ライブプレビュー](u4-two-frame-live-preview.html) に透過PNG二枚と市松比較PNG一枚の保存操作を追加（変更前blob 8f937fa74cc705fda1650262bc157bed3ffdfd09、変更後blob 40df3056888570611105c2a02cc9430eee3f2119）。新規検査ランナーは作らず既存Canvasを利用。GitHubへのコード保存は成功。
- **検証境界**：V8での実RGBA生成は実行済み。追加したブラウザボタンの実クリック、PNGファイル生成、iPhone表示、原画一致は未検証。PNG実ファイルを取得した・合格したとは主張しない。ids/texIdsの部位意味論と個別頂点の保存も未確認。
- 作画側引渡し：技術プレビューをブラウザで開き実行成功後に透過PNG・市松比較を保存できる導線を追加。これは仮描画で原画代替には使わない。次の最短工程はブラウザでの保存操作の実検証と、実原画取得後のアトラス投影。承認済み髪色・正式素材・ゲーム・エディタ・保管庫は無変更。


## 2026-12-18 継続：実描画IDから可視顔・眼・髪の画素分離
- 既存6原本（U1/U4/body/face/U2/hair、上記固定blob SHAと一致）をGitHub mainから再取得し、同一V8で通し実行。walk 0/.25 の実RGBAと `ids` を利用し、**実画素**の可視分類を確認：t=0 は顔587・眼31・髪761・その他21325、t=.25 は顔594・眼33・髪750・その他21752（各合計22704/23129）。顔=ID5〜10、眼=1〜4、髪=11/12。これは描画後に見えている画素の分類であり、個別3D頂点の抽出ではない。
- 既存 [二時刻ライブプレビュー](u4-two-frame-live-preview.html) のみを変更し、描画済みRGBAをIDマスクで分けて顔・眼・髪それぞれを二時刻で透過PNG保存するボタンを追加。追加ランナーは作成しない。コードcommit `204222db0d447d71781f4b3a8c8bab7e30001f94`、保存後blob `844fe27e8b7477ff647076d64cf8b80922b3e77a` を再取得確認。
- **検証境界**：V8の実フレーム生成と画素分類は実行済み。新しいブラウザボタンのクリック・PNG実ファイル生成・iPhone表示は未実行。原画アトラスは未適用、仮描画であり実用外観合格ではない。可視画素は背面・隠面を含む頂点メッシュではない。正式素材・ゲーム・エディタ・保管庫・髪色は変更なし。
- **作画側へ**：研究プレビューで顔/眼/髪の可視画素を分ける経路を追加。原画部品の代替にはしない。次の最短工程はブラウザ上でPNG保存を実証し、原画の正規atlasが取得できた段階で投影・比較すること。頂点メッシュの分離は引き続き未達。


## 2026-12-18 23:46 継続：U4実フレームPNGの固定保存
- 前節固定6原本のblobを全件照合し、V8でwalk 0/.25の実FK・動的髪・U4描画を再実行。320×384の実RGBAを可逆の8-bit indexed PNG（PLTE/tRNS、zlib stored blocks）へ変換。透明画素100176/99751、非透明22704/23129、triangles各69376。640×384市松比較も実PNGとして生成し、画像デコーダによる表示を目視確認。再実行した3ファイルのCRC32は1992978071/2884007718/2056773139で一致。
- 固定成果物（研究専用）: [位相0](u4-capture-2026-12-18/u4-walk-0-test-only.png)、[位相0.25](u4-capture-2026-12-18/u4-walk-025-test-only.png)、[市松比較](u4-capture-2026-12-18/u4-two-frame-checker-test-only.png)。既存のライブプレビューや共通原本を変更せず、同一座標・同一キャンバスの実PNGを作画側へ渡す。
- **外観未合格**：顔・装備は簡素な試験ポリゴンで原画とは未照合、原画アトラス未適用。二時刻間で全身の姿勢差を確認したが、自然な歩行や髪形の合格を意味しない。個別頂点出力、部位別PNG実ファイル、既存ブラウザ保存ボタン実クリック、iPhone実機、Pages配信は未確認。コンテナからGitHubへの直接取得ができず、コネクタとV8で実PNG化した。追加検査ランナーは作らない。
- **次工程**：作画側の正規原画部品が得られ次第、同じFK座標・既存U4テクスチャ経路でまず顔または髪の一部を試験投影し、原画・縮小比較を行う。未承認部品を正式素材へ昇格しない。ミラ作画側の剣/握り作業、正式ゲーム、エディタ、保管庫、承認済み髪色は無変更。保存直前にmainが進んだため、差分2件が作画側文書のみであることを確認し、最新版を親として統合研究側のみ保存した。
