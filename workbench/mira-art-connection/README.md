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
