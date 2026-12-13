"""Mira four-frame export preflight. Requires Pillow, optionally ffmpeg.
Usage: python mira_sprite_export_gate.py INPUT_DIR OUTPUT_DIR
INPUT_DIR: master.png, weapon.png, rig.json, frame01.png..frame04.png,
render_manifest.json (renderer output, see MIRA_SPRITE_RELEASE_GATE.md).
This validates supplied metadata, not the truth of renderer provenance.
"""
import hashlib, json, math, shutil, subprocess, sys, zipfile
from pathlib import Path
from PIL import Image, ImageDraw
MASTER = "2b33c2e3d202d890d56027f9c1a925409b7631cfb11645e3a1662e8f6a7380ea"
WEAPON = "cfcf222b1de8949be7d7df9f4f70ada1456ceb979bb011dd8467b80751b47859"
RIG = "85e95c000a97e1358f2367571a7323de19ba796e598b5a5f08196d2f1ebb2d8c"
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def need(ok, message):
    if not ok: raise ValueError(message)
def mat(v):
    need(isinstance(v,list) and len(v)==2 and all(len(r)==3 for r in v),"matrix shape")
    a,b,x=v[0]; c,d,y=v[1]
    need(all(math.isfinite(t) for t in (a,b,c,d,x,y)),"nonfinite matrix")
    s=math.hypot(a,c)
    need(s>0 and abs(a-d)<1e-6 and abs(b+c)<1e-6,"non-rigid sword transform")
    return s
def main(src,dst):
    manifest=json.loads((src/"render_manifest.json").read_text())
    need(manifest.get("renderer")=="mira-rig","missing rig renderer")
    for f,h in (("master.png",MASTER),("weapon.png",WEAPON),("rig.json",RIG)):
        need(sha(src/f)==h,"source mismatch: "+f)
    entries=manifest["frames"]
    need(len(entries)==4,"exactly four frames required")
    imgs=[]; hashes=[]; scales=[]; durations=[]; raw=[]
    for i,e in enumerate(entries,1):
        p=src/f"frame{i:02}.png"
        need(sha(p)==e["sha256"],"frame hash mismatch")
        im=Image.open(p)
        need(im.format=="PNG" and im.mode=="RGBA" and im.size==(1254,1254),"PNG/RGBA/size mismatch")
        need(im.getchannel("A").getextrema()==(0,255),"no transparent/opaque pixels")
        need(all(im.getpixel(q)[3]==0 for q in [(0,0),(1253,0),(0,1253),(1253,1253)]),"background corner not transparent")
        im.load(); imgs.append(im)
        hashes.append(hashlib.sha256(im.tobytes()).hexdigest())
        scales.append(mat(e["hilt_matrix"]))
        mat(e["sheath_matrix"])
        need(all(abs(a-b)<1e-6 for r,s in zip(e["hilt_matrix"],e["sheath_matrix"]) for a,b in zip(r,s)),"hilt/sheath transforms differ")
        ms=e["duration_ms"]
        need(isinstance(ms,int) and 80<=ms<=1000,"invalid frame duration")
        durations.append(ms); raw.append(p)
    need(len(set(hashes))==4,"duplicate pixel frames")
    need(max(scales)-min(scales)<1e-6,"sword scale changed")
    need(all(im.crop((0,1135,1254,1254)).tobytes()==imgs[0].crop((0,1135,1254,1254)).tobytes() for im in imgs),"feet moved")
    need(not dst.exists(),"output directory must be new")
    dst.mkdir(parents=True)
    for p in raw: shutil.copy2(p,dst/p.name)
    shutil.copy2(src/"render_manifest.json",dst/"render_manifest.json")
    size=360
    bg=Image.new("RGB",(size,size))
    d=ImageDraw.Draw(bg)
    for y in range(0,size,18):
        for x in range(0,size,18):
            c=210 if (x//18+y//18)%2 else 160
            d.rectangle((x,y,x+17,y+17),fill=(c,c,c))
    previews=[]
    sheet=Image.new("RGB",(2*size,2*(size+24)),(30,34,38))
    for i,im in enumerate(imgs):
        fg=im.resize((size,size),Image.Resampling.LANCZOS)
        p=bg.copy(); p.paste(fg,(0,0),fg); previews.append(p)
        x=i%2*size; y=i//2*(size+24)
        sheet.paste(p,(x,y+24))
        ImageDraw.Draw(sheet).text((x+8,y+5),f"FRAME {i+1:02}",fill="white")
    sheet.save(dst/"check.png")
    previews[0].save(dst/"preview.gif",save_all=True,append_images=previews[1:],duration=durations,loop=0,disposal=2,optimize=False)
    if shutil.which("ffmpeg"):
        # Repeat the actual four decoded PNGs on checkerboard at 100fps.
        cmd=["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{size}x{size}","-r","100","-i","-","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",str(dst/"preview.mp4")]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            for _ in range(8):
                for p,ms in zip(previews,durations):
                    proc.stdin.write(p.tobytes()*max(1,round(ms/10)))
            proc.stdin.close()
            need(proc.wait()==0,"ffmpeg failed")
    report={"technical_preflight":"pass","source_provenance":"metadata only; inspect renderer","visual_review":"pending","frame_pixel_sha256":hashes,"timing_ms":durations}
    (dst/"preflight.json").write_text(json.dumps(report,indent=2))
    with zipfile.ZipFile(dst/"frames_and_preview.zip","w",zipfile.ZIP_DEFLATED) as z:
        for p in sorted(dst.iterdir()):
            if p.suffix!=".zip": z.write(p,p.name)
    print("Technical preflight passed; visual review still required.")
if __name__=="__main__":
    main(Path(sys.argv[1]),Path(sys.argv[2]))
