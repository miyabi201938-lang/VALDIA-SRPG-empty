#!/usr/bin/env python3
"""Register or archive ADV portrait requests; originals are immutable."""
import base64, hashlib, io, json, re
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[3]
LIB=ROOT/"assets/character-library"
REQUESTS=LIB/"portrait-requests"
INDEX=LIB/"index.json"
AUDIT=LIB/"hash-audit.json"
ID=re.compile(r"adv-[0-9a-f]{64}")
FORMATS={"PNG":"png","JPEG":"jpg","WEBP":"webp"}
def read(p): return json.loads(p.read_text(encoding="utf-8"))
def write(p,obj): p.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
def name(s):
    if not isinstance(s,str) or not s.strip() or len(s)>100: raise ValueError("Invalid name")
    return s.strip()
def main():
    index,audit=read(INDEX),read(AUDIT)
    assets=index["assets"]
    archived=index.setdefault("archivedAssets",[])
    hashes=audit["assets"]
    known={a["id"] for a in assets+archived}
    by_hash={a.get("sha256"):a for a in hashes if a.get("hashStatus")=="verified"}
    archives=[]
    for file in sorted(REQUESTS.glob("*.json")):
        r=read(file)
        if r.get("schema")!="valdia-shared-portrait-request" or r.get("version")!=1: raise ValueError(f"Bad request: {file.name}")
        if r.get("action")=="archive":
            if not ID.fullmatch(r.get("id","")): raise ValueError("Invalid archive ID")
            archives.append(r["id"]);continue
        if r.get("action")!="register": raise ValueError("Unknown action")
        character,expression=name(r.get("character")),name(r.get("expression"))
        if len(r.get("base64",""))>21_000_000: raise ValueError("Image too large")
        data=base64.b64decode(r["base64"],validate=True)
        if not data or len(data)>15*1024*1024: raise ValueError("Image size invalid")
        digest=hashlib.sha256(data).hexdigest()
        if digest!=r.get("sha256"): raise ValueError("Hash mismatch")
        asset_id="adv-"+digest
        if asset_id in known: continue
        with Image.open(io.BytesIO(data)) as im:
            fmt=im.format
            if fmt not in FORMATS or im.width*im.height>40_000_000: raise ValueError("Unsupported image")
            im.verify()
        previous=by_hash.get(digest)
        if previous:
            path=previous["path"]
            p=(ROOT/path).resolve()
            if not p.is_relative_to(ROOT/"characters") or hashlib.sha256(p.read_bytes()).hexdigest()!=digest: raise ValueError("Existing audit mismatch")
        else:
            path=f"characters/shared-adv/bustup/{digest}.{FORMATS[fmt]}"
            p=ROOT/path
            if p.exists() and p.read_bytes()!=data: raise ValueError("Immutable path conflict")
            p.parent.mkdir(parents=True,exist_ok=True)
            if not p.exists(): p.write_bytes(data)
            entry={"id":asset_id,"path":path,"hashStatus":"verified","sha256":digest,"bytes":len(data),"registrationMethod":"adv-portrait-request"}
            hashes.append(entry);by_hash[digest]=entry
        assets.append({"id":asset_id,"character":character,"characterName":character,"category":"bustup","categoryLabel":"バストアップ","name":expression,"angle":"","status":"ADV共通登録","path":path})
        known.add(asset_id)
    for asset_id in archives:
        for a in list(assets):
            if a["id"]==asset_id:
                assets.remove(a);archived.append(a)
    write(INDEX,index);write(AUDIT,audit)
if __name__=="__main__": main()
