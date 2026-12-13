#!/usr/bin/env python3
"""Independent external verification for v020 test exports; requires Node.js and Pillow.
Run: python3 verify_sprite_exports_v020.py [--engine path/to/engine.html] [--out folder]
Never registers or approves official assets. Writes actual ZIPs, frames and SHA256 report.
"""
import argparse, hashlib, io, json, subprocess, zipfile
from pathlib import Path
from PIL import Image, ImageSequence, ImageChops
MODES = ("stand", "ready", "injured", "walk", "run")
NODE = r"""
const fs=require("node:fs"),path=require("node:path");
const [src,dest,mode]=process.argv.slice(1);
const html=fs.readFileSync(src,"utf8");
const js=html.split("<script>")[1].split('const c=document.getElementById("c")')[0];
const result=new Function(js+"\nreturn package46("+JSON.stringify(mode)+");")();
fs.mkdirSync(dest,{recursive:true});
fs.writeFileSync(path.join(dest,"actual.zip"),result.zip);
result.frames.forEach((f,i)=>fs.writeFileSync(path.join(dest,"rgba"+i+".bin"),Buffer.from(f)));
"""
def sha(b): return hashlib.sha256(b).hexdigest()
def rgba_normalized(im):
    raw=bytearray(im.convert("RGBA").tobytes())
    for i in range(0,len(raw),4):
        if raw[i+3]==0: raw[i:i+3]=b"\0\0\0"
    return bytes(raw)
def check(cond,msg):
    if not cond: raise RuntimeError(msg)
def run_mode(engine, dest, mode):
    dest.mkdir(parents=True,exist_ok=True)
    subprocess.run(["node","-e",NODE,str(engine),str(dest),mode],check=True)
    with zipfile.ZipFile(dest/"actual.zip") as z:
        check(z.testzip() is None, f"{mode}: ZIP CRC")
        names=z.namelist()
        expected=[f"frame{i:02}.png" for i in range(1,5)]+["check.png","preview.gif","manifest.json"]
        if mode in ("walk","run"): expected+=["root-motion.json"]
        check(len(names)==len(set(names)) and set(names)==set(expected), f"{mode}: ZIP contents")
        data={n:z.read(n) for n in names}
    manifest=json.loads(data["manifest.json"])
    check(manifest["status"]=="test-only" and not manifest["formalReleaseAllowed"],"release gate")
    check(manifest["mode"]==mode and [manifest["width"],manifest["height"]]==[320,384],"manifest shape")
    frames=[]; records=[]
    for i in range(4):
        name=f"frame{i+1:02}.png"
        with Image.open(io.BytesIO(data[name])) as im:
            check(im.format=="PNG" and im.mode=="RGBA" and im.size==(320,384),name+" format")
            im.load(); frame=im.copy()
        raw=(dest/f"rgba{i}.bin").read_bytes()
        check(frame.tobytes()==raw,name+" renderer pixel equality")
        alpha=frame.getchannel("A")
        check(set(alpha.getdata())=={0,255},name+" alpha")
        bbox=alpha.getbbox()
        check(bbox and bbox[0]>0 and bbox[1]>0 and bbox[2]<320 and bbox[3]<384,name+" clipped edge")
        records.append({"name":name,"png_sha256":sha(data[name]),"rgba_sha256":sha(raw),"bbox":bbox})
        frames.append(frame)
    check(len(set(x["rgba_sha256"] for x in records))==(1 if mode=="stand" else 4),"distinct frame requirement")
    with Image.open(io.BytesIO(data["preview.gif"])) as gif:
        check(gif.format=="GIF" and gif.size==(320,384) and gif.n_frames==4,"GIF frame count")
        for i,im in enumerate(ImageSequence.Iterator(gif)):
            check(rgba_normalized(im)==rgba_normalized(frames[i]),f"GIF pixel difference {i}")
    with Image.open(io.BytesIO(data["check.png"])) as im:
        check(im.format=="PNG" and im.mode=="RGBA" and im.size==(640,768),"checker dimensions")
        expected=Image.new("RGBA",(640,768))
        for i,f in enumerate(frames):
            tile=Image.new("RGBA",f.size)
            tile.putdata([(208 if (x//12+y//12)%2 else 160,)*3+(255,) for y in range(384) for x in range(320)])
            tile.alpha_composite(f)
            expected.paste(tile,((i%2)*320,(i//2)*384))
        check(im.tobytes()==expected.tobytes(),"checker pixel equality")
    if mode in ("stand","ready","injured"):
        check(all(x["bbox"][3]==records[0]["bbox"][3] for x in records),"fixed bottom row")
    if mode in ("walk","run"):
        motion=json.loads(data["root-motion.json"]);track=motion["track"]
        check(all(b[1]>=a[1]-1e-8 for a,b in zip(track,track[1:])),"root reverse")
        check(abs(track[-1][0])<1e-6,"lateral loop")
    for n,b in data.items(): (dest/n).write_bytes(b)
    return {"mode":mode,"frames":records,"file_sha256":{n:sha(b) for n,b in data.items()},"zip_sha256":sha((dest/"actual.zip").read_bytes()),"pillow_png_gif_checker":"pass","zip_crc":"pass"}
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--engine",type=Path,default=Path(__file__).with_name("sprite-engine-bridge-v020.html"))
    p.add_argument("--out",type=Path,default=Path("sprite-export-v020-external-test"))
    a=p.parse_args();engine=a.engine.resolve();out=a.out.resolve()
    out.mkdir(parents=True,exist_ok=True)
    report={"status":"test-only","engine_sha256":sha(engine.read_bytes()),"modes":[]}
    for m in MODES:
        report["modes"].append(run_mode(engine,out/m,m))
    (out/"external-audit.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print("PASS: five modes, 20 PNG frames, GIF, checker, ZIP, SHA256; not official art approval")
if __name__=="__main__": main()
