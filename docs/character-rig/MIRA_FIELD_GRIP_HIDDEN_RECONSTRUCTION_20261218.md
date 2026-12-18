# ミラ v041 剣の隠れた握りの補完候補（2026-12-18 23:46 JST）

## 実行結果
main開始時・記録直前ともに 46da5482e036b3beb82e5b3c612196f6a2b988c3。共同完成運用、原画固定・静止承認、制作主記録、最新剣静止合成（c510daee）、三系統統合計画とU4 v067を確認。U4実メッシュ0フレームの未達は変更せず、今回は独立した作画工程を選択した。
Library原本 mira_static_v041(4).png の実バイトを取得し、1025×1535 RGBA、SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36 一致を確認。露出柄の実革画素を局所座標で複製して隠面を補完。原画は変更しない。Python/Pillow/NumPyで実出力し拡大市松比較を目視した。連続する革巻き形状は得られたが、反復模様、露出端の継ぎ目、鍔との接合、手の遮蔽は未承認。復元部分は未知の原画画素ではなく補完候補。
- mira_grip_hidden_candidate.png: 1025×1535 RGBA、bbox (440,672,514,757)、非ゼロalpha 2453、SHA256 567d678d511efd94554407fb2f7eeed0d3e1ab8cfd53c5e5bcbd312109f262b7
- mira_grip_continuous_candidate.png: 同寸RGBA、bbox (422,669,514,784)、非ゼロalpha 3591、SHA256 8e6137ef5646c149b3f5c625060c345dcd6797d01c62a8aeb41237a239ce586b
- mira_grip_candidate_comparison.png: 原画・市松の単独柄・隠面位置（手袋上の表示は診断専用）の3面。実出力はチャット提出用、PNG本体はGitHub未登録。
- 以下の再現レシピは実行した生成処理と同じ座標・画素処理。実原画を入力して再生成可能。比較用の文字入り画像の生成部分は省略。

## 再現コード
```python
from PIL import Image
import numpy as np, hashlib, sys
from pathlib import Path
src=Path(sys.argv[1]); out=Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
assert hashlib.sha256(src.read_bytes()).hexdigest()=='790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36'
im=Image.open(src).convert('RGBA'); assert im.size==(1025,1535)
u=np.array([.82,.572]); v=np.array([-.572,.82]); origin=np.array([499.,674.])-50*u-15*v
A=np.column_stack((u,v)); B=np.linalg.inv(A)
local=im.transform((100,145),Image.Transform.AFFINE,(*A[0],origin[0],*A[1],origin[1]),Image.Resampling.BICUBIC)
a=np.asarray(local); patch=np.zeros_like(a); whole=np.zeros_like(a)
for y in range(16,136):
    hidden=22<=y<102
    left=40.0+(y-16)/120*1.0; right=70.0-(y-16)/120*2.6
    for x in range(39,72):
        alpha=int(255*max(0,min(1,x+0.5-left,right-x+0.5)))
        if not alpha: continue
        if hidden:
            sy=108+(y-22+5)%13
            sx=round(42+(x-left)/(right-left)*24)
            rgb=a[sy,max(42,min(66,sx)),:3]
            patch[y,x]=(*rgb,alpha)
            whole[y,x]=(*rgb,alpha)
        else:
            if y<19 and (x<43 or x>66): continue
            if y<22 and (x<41 or x>68): continue
            whole[y,x]=(*a[y,x,:3],alpha)
M=(*B[0],float(-B[0]@origin),*B[1],float(-B[1]@origin))
for name,arr in [('mira_grip_hidden_candidate',patch),('mira_grip_continuous_candidate',whole)]:
    layer=Image.fromarray(arr,'RGBA').transform(im.size,Image.Transform.AFFINE,M,Image.Resampling.BICUBIC)
    layer.save(out/(name+'.png'))
```

## 次工程
既存の刀身・鍔・柄頭抽出と合わせて連続した剣の剛体候補を作り、鍔根元の欠け・黒縁と継ぎ目を修正。原画と縮小比較して静止全身の部品接続へ。既存FKの握り位置は仮支点のまま。実用静止外観承認前に正式アニメーションへ進まない。v041暫定、v004脚衣部分承認、v005膝未承認を維持。ゲーム、エディタ、原画、正式素材、保管庫、並行研究は変更なし。三系統への新規要求なし。数値だけの新規検査ゲートは追加しない。
