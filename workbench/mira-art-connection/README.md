# ミラ原画の実部品骨格接続 v001（作業中・未採用）
2026-12-20 JST。ゲーム・公開入口・正式素材庫と未接続。原画・実画像はリポジトリに格納しない。

## 成果
承認済み暫定デザイン原画 v041（1025×1535 RGBA）から、頭部（顔と髪の可視画素）と胸当ての可視領域の一部をマスク分離し、既存 v001 field rig の skull と thoracic.T6 に、それぞれ既存 v037/v032 の剛体変換を使って接続した。アニメーション用の全身モデルではなく、同一視角の部分接続。この2パーツ以外の身体・肩・腕・剣・マント・脚は固定元画像。

実FK stand 0 と ready .5 を同じ既存エンジンから取得し、元原画の頭部と足首の位置に基づく仮の画素倍率で骨盤相対の移動を換算。静止の再合成は非ゼロalpha画素のRG​​BA差分0（alpha全画素一致）。ready .5で胸部は右11.79px・上1.26px、回転3.23°、頭部は右21.33px・下2.29px。この数値は仮投影較正によるもので原画の骨格寸法の確定ではない。

首と胸当ての境目に現れた穴は、可視原画由来の画素による首627画素・仮下地2558画素の限定補完を行った。出力は実変換結果だが、首・胸当ての継ぎ目、前後遮蔽、隠面、胸全体、独立髪・顔・武器は未完成。外観未承認、正式アニメ禁止。画像はユーザーへ非公開Libraryに提出した（PNG SHA256 f62d8b52eefb4c534d395f894ea954809c4a830247abe7407c091440b37761ca、透過0〜255、1025×1535）。

## 再現
リポジトリのルートで実行。Node 24.24.0、Pillow（PNGの復号・符号化のみ）。原画 v041 のPNG SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36。
```bash
SRC=/private/path/to/mira_static_v041.png
python3 - "$SRC" <<'PY'
from PIL import Image
from pathlib import Path
import sys
im=Image.open(sys.argv[1])
assert im.mode=='RGBA' and im.size==(1025,1535)
Path('/tmp/mira-source.rgba').write_bytes(im.tobytes())
PY
node workbench/mira-art-connection/capture-fk.cjs /tmp/mira-fk.json
node workbench/mira-art-connection/mira-visible-art-connection-v001.cjs "$SRC" /tmp/mira-source.rgba /tmp/mira-fk.json /tmp/mira-parts
python3 - <<'PY'
from PIL import Image
from pathlib import Path
for name in ('stand','ready-backed','ready-checker','head','chest','base','backing'):
 p=Path('/tmp/mira-parts')/(name+'.rgba')
 im=Image.frombytes('RGBA',(1025,1535),p.read_bytes())
 (im.convert('RGB') if name=='ready-checker' else im).save(p.with_suffix('.png'))
PY
```
入力のPNGと復号RGBAハッシュを照合。既存リグHTMLはblob SHA固定。実画像と一時ファイルは個人環境にのみ保管。

## 次工程
首の襟を頭部から独立、胸当てを隠面込みの部品へ拡張、肩板と上腕装甲を分離しそれぞれの骨格に接続。武器は既存の実画素分離成果を使い手のソケットへ独立剛体として接続する。全身の静止外観承認前に正式な動作・素材登録へ進まない。


## v002 継ぎ目修正（2026-12-20）
v001の硬い境界と穴埋めで首の襟、胸当て中央、金縁が切れる問題を改善。既存v037の逆剛体変換を中心部に適用し、首元・胸当て周囲には連続的な逆座標移動を使う。胸当ての左右に影響領域を広げ、剣・マント留め具の保護領域は元画素を維持。補間はpremultiplied alpha、原画再生成なし。v001は保全。
- 既存FK stand 0、ready 0/.25/.5/.75を再取得し以前のFK JSONとバイト一致。基準姿勢でRGBA全画素一致、4時点とも首・胸当て検査領域で新たな完全透過穴0、定義した剣・留め具保護領域のRGBA変更0。
- ready .5：頭部の芯は右21.33px・下2.29px、胸部の芯は右11.79px・上1.26px・3.23°回転。実画像を前後比較し、首と金縁の段差・継ぎ目が改善。出力RGBA SHA256 d5c187b3d6fba0414e03f880116b0cbbea381745f95746fed92fe97a0305128f。PNG 1025×1535、alpha 0〜255、再読込一致、SHA256 518bef1ac8ace41b32aec05f271f1c65209c2ca91dfd9db4368987f40a3c34fe。
- **暫定の固定視角・小変位境界補間。** 胸当て上部などの境界で金属線がわずかに曲がるため完全剛体ではない。独立した隠面・前後遮蔽・肩/腕/剣・髪顔の連動・全身アニメ・実機は未完成。正式素材登録なし。原画・ゲーム・共通エンジン・停止中タスクは無変更。
- 次は胸当てを完全な剛体部品にして、独立した襟・肩・布と剣の前後遮蔽を用意する。境界補間を金属全体の完成として扱わない。

### v002の再現
上記v001と同じ原画PNG/RGBAを入力。4時点を取得する場合：
```bash
node workbench/mira-art-connection/capture-fk.cjs /tmp/mira-fk.json --ready-grid
node workbench/mira-art-connection/mira-visible-art-seams-v002.cjs "$SRC" /tmp/mira-source.rgba /tmp/mira-fk.json /tmp/mira-seams
```
出力 `ready-0.5.rgba` と `ready-0.5-checker.rgba` を上記と同じ方法で1025×1535 PNGへ符号化。原画と試作PNGは個人環境のみに保管。

## v003 胸当て剛体接続・前後遮蔽試験（2026-12-20）
- 同じ承認済みv041原画・実FK JSONを入力。左右の見える胸当てを一枚のRGBA部品（実画素43,483、見えない領域の仮補完14,449画素）にし、既存thoracic.T6/v037で剛体移動。構え4時点の単位基底長・直交誤差最大5.69e-14、ready .5で右11.79px、上1.26px、回転3.23°。standは無変換時の直接コピーで原画RGBA一致（全パーツ再合成を証明するものではない）。
- 硬い境界の完全剛体合成は、剣の左右縁と左脇で段差・仮下地の粗さが発生するため外観不合格。独立部品試験は残し、閲覧用の合成はv002を下地に確実な胸中央の剛体サンプルを重ねる混合方式とした。ready .5の剛体ウエイト>.999は20,948画素、境界混合12,656画素。先の境界不良は軽減するが、金属全体が完全剛体に見えることや隠面の正しさはまだ未確認。マスク内の硬合成の元前景変化0、混合版のv002前景変化0、v002からの内部完全透過穴の追加0（構え4時点）。原画との首・胸指定範囲の新規完全透過穴も0。頭部はv002のまま。
- ready .5混合版RGBA SHA256 43f8a12e0425409394d39e172b2e072fe11607920c90adbac0497e2b55062950、透過PNG 1025×1535 SHA256 6b86c0897d72dd3ad5c1a66ec18d22b9c8791b88774f477e920b3e6cfa7c1d1e、PNG再読込一致。比較、透過、市松PNGを非公開Libraryに提出。原画・ゲーム・正式素材・既存エンジン・停止中タスク無変更。
- 次工程は剣とマントの実輪郭分離（仮の前景包絡線を置換）、装甲裏・脇の下地を描き足すこと。硬い合成の見え方が改善してから肩・腕接続へ進む。未承認の全身アニメとして登録しない。

### v003再現
v002と同じ入力・FK取得後:
```bash
node workbench/mira-art-connection/mira-chest-rigid-v003.cjs "$SRC" /tmp/mira-source.rgba /tmp/mira-fk.json /tmp/mira-rigid
```
`ready-0.5.rgba` が混合候補、`ready-0.5-hard.rgba` が硬合成（不合格）、`chest-texture.rgba` が仮隠面込みの独立部品、`ready-0.5-layer.rgba` は前景マスク適用済み剛体層。

## v004 刀身・鍔分離、胸当ての剣画素混入修正（2026-12-20）
- ユーザー指摘：v003独立胸当て右側に剣の長い灰色斜線。承認済み原画v041の輝度エッジを概ね10px間隔で測り、刀身左右の輪郭を更新（例 y500の右縁はx652付近で旧x642より約10px外側）。鍔・見える上柄金具の輪郭は手動でトレース。刀身と鍔の分離RGBAを出力、非ゼロ画素29,253。握りに隠れる柄・露出下柄と柄頭の接続、マント分離は未実施。鍔の縁の微小な異物は未精査。
- 胸当ての分離では剣の輪郭+4pxを除外し、剣の隠面では境界からさらに3〜9px離れた可視画素の水平両側平均を用いて仮補完。可視胸当て41,256画素、仮隠面16,676画素。刀身・鍔マスクと胸の可視サンプルの重複0。これは定義済みマスクの検査であり全画素の意味的完全分割を保証しない。比較画像でv003の灰色斜線が解消されたことを照合。ただし隠面の横筋・マント下の縦筋・金縁の断絶が残る。胸部を見えないところまで完成と扱わない。
- 実FK stand/ready 4時点を同じ入力で試験。stand直接コピー一致、最大剛体誤差5.69e-14、硬合成前景マスク元画素変化0、混合候補のv002前景変化0、新規内部完全透過穴0。ready .5混合版の剛体ウエイト>.999 20,337画素、境界混合12,005画素、RGBA SHA256 f5c29c1cabac8d022c430a91837db03890a6f53490b212de3527084561f36544。混合版は剣を独立武器骨格で動かしていない。前景固定の小変位構え試験のみ。PNG 3枚と比較をLibraryへ出力、再読込一致。剣のPNG SHA256 da8f3284a289647463aca398e645171d7c6eac92655f9b47a6e985733d1008c6。
- 次工程：胸当ての隠面に金縁・装甲面の連続性を再構成し、剣の露出下柄・柄頭を統合、握りの前後関係を独立マスク化。マント・肩・脇の境界も続ける。原画・既存ゲーム・正式素材・共通エンジン・停止中定期研究は無変更。

### v004再現
v003と同じ原画RGBA・FK入力：
```bash
node workbench/mira-art-connection/mira-blade-separation-v004.cjs "$SRC" /tmp/mira-source.rgba /tmp/mira-fk.json /tmp/mira-v004
```
`blade-guard.rgba` は独立刀身・鍔、`chest-texture.rgba` は仮隠面付き胸部、`ready-0.5.rgba` は混合試験候補。1025×1535 RGBA、私的入力原画はSHA照合。

## v005 剣全体・握り手の独立接続、胸当て隠面の仮修正（2026-12-20）
- 原画v041をSHA照合。v004刀身・鍔RGBA SHA256 0e4eb13f36c148958e340764079abca6f1053893c8972ecc9b0cbbb935e1fa26 を照合して再利用。原画の下柄・柄頭可視領域2,868画素、握り手6,406画素を手動輪郭から別RGBAへ分離。両マスクのalpha>127重複9画素（境界の微小混入を残す）。隠れた柄は原画下柄の革巻き画素を同軸で反復して補完（仮サンプル2,632）。刀身〜柄頭が一枚の剛体になったが、柄中間の革巻きは仮補完かつ手縁の精密分離は未完。公式素材ではない。
- 握り中心の仮原画座標[474,714]に、既存実FK wrist.Rの骨盤相対位置差と投影方向差をv037 attachで適用。剣と握り手を独立RGBAとして変換し手を前に合成。standとready 4時点で剛体基底誤差最大5.69e-14、共通の仮握りアンカーの位置差0（同じ変換を与えた実装上の拘束確認であり、物理的な握りや指関節の完成ではない）。ready .5の変位[-8.11094,+6.64143]px、回転3.2422度。前腕・肩・体幹や武器裏の背景を再構成していないので、全身合成や大角度動作は未確認。手と剣の独立した画素合成の試験に限定。
- 胸当てはv004の可視サンプルを固定。隠面のみ方向重み付き拡散125回と近傍の斜め装飾ディテールを短距離伝播、隠面16,636画素修正、可視原画変更0。比較では横筋・縦筋が軽減したが金縁と装甲面はぼけており外観未合格。隠面の意匠は推定で、原画の隠れ部分の復元を保証しない。v005胸部を全身へ合成する試験はまだ行っていない。
- 個人Libraryへ独立剣・手・構え試験・胸当てRGBA、比較PNGを保存、PNG再読込一致。剣PNG SHA256 9af24d39d5e4f90bb94a6629fd073b8d4510db91504d65dd3b4d01226d14c7eb、構え試験PNG SHA256 8baf36175564544ecd58ae878ec06c33ec70b89185491f020084fcb64221715b。
- 次工程：マント・肩・前腕を独立分離し手首の継ぎ目を接続、剣に隠れた装甲の金縁/板境界を明瞭な形として補完する。前腕・剣・胸の前後順を実証した全身1姿勢を試す。原画・ゲーム・正式素材・共通エンジン・停止中定期研究は変更なし。

### v005再現
v004の原画・FK入力と `blade-guard.rgba` を用いる：
```bash
node workbench/mira-art-connection/mira-grip-hidden-repair-v005.cjs "$SRC" /tmp/mira-source.rgba /tmp/mira-fk.json /tmp/mira-v004/blade-guard.rgba /tmp/mira-v005
```
出力 `weapon.rgba`、`hand.rgba`、`assembled-ready-0.5.rgba`、`chest-texture.rgba` は1025×1535 RGBA。各時点の数値をstdoutに出力。
