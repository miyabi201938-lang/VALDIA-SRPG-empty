"use strict";
const fs=require("node:fs");
const path=require("node:path");
const zlib=require("node:zlib");
const root=path.resolve(__dirname,"../../..");
const sourcePath=path.join(root,"workbench/hex-engine/reference-assets/road/valdia-road-rotated-90-hex-440x560.json");
const outDir=path.join(__dirname,"road-reference-derived");
const outPng=path.join(outDir,"road-texture-strip-440x314.png");
const outReport=path.join(__dirname,"road-reference-image-qa.txt");
const fail=[];
const pkg=JSON.parse(fs.readFileSync(sourcePath,"utf8"));
if(pkg.format!=="valdia-master-decal-transfer")fail.push("source package format");
if(pkg.decal?.type!=="road"||pkg.decal?.kind!=="decal")fail.push("source decal metadata");
if(pkg.decal?.width!==440||pkg.decal?.height!==560)fail.push("source declared dimensions");
if(typeof pkg.imageDataUrl!=="string"||!pkg.imageDataUrl.startsWith("data:image/png;base64,"))fail.push("source PNG data URL");
if(fail.length){console.error(fail.join("\n"));process.exit(1)}
const png=Buffer.from(pkg.imageDataUrl.slice(pkg.imageDataUrl.indexOf(",")+1),"base64");
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
if(!png.subarray(0,8).equals(signature))throw new Error("PNG signature mismatch");
let offset=8,width=0,height=0,bitDepth=0,colorType=0,interlace=0;
const idats=[];
while(offset<png.length){
 const len=png.readUInt32BE(offset);offset+=4;
 const type=png.toString("ascii",offset,offset+4);offset+=4;
 const data=png.subarray(offset,offset+len);offset+=len;
 offset+=4;
 if(type==="IHDR"){width=data.readUInt32BE(0);height=data.readUInt32BE(4);bitDepth=data[8];colorType=data[9];interlace=data[12]}
 if(type==="IDAT")idats.push(data);
 if(type==="IEND")break;
}
if(width!==440||height!==560||bitDepth!==8||colorType!==6||interlace!==0)
 throw new Error("Expected 440x560 non-interlaced 8-bit RGBA PNG");
const raw=zlib.inflateSync(Buffer.concat(idats));
const stride=width*4,bpp=4;
if(raw.length!==(stride+1)*height)throw new Error("Unexpected decoded PNG byte length");
const pixels=Buffer.alloc(stride*height);
const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c};
for(let y=0;y<height;y++){
 const filter=raw[y*(stride+1)],src=y*(stride+1)+1,dst=y*stride;
 for(let x=0;x<stride;x++){
  const value=raw[src+x],left=x>=bpp?pixels[dst+x-bpp]:0,up=y>0?pixels[dst-stride+x]:0,ul=y>0&&x>=bpp?pixels[dst-stride+x-bpp]:0;
  let predictor=0;
  if(filter===1)predictor=left;
  else if(filter===2)predictor=up;
  else if(filter===3)predictor=Math.floor((left+up)/2);
  else if(filter===4)predictor=paeth(left,up,ul);
  else if(filter!==0)throw new Error("Unsupported PNG filter "+filter);
  pixels[dst+x]=(value+predictor)&255;
 }
}
let minX=width,minY=height,maxX=-1,maxY=-1,nonzero=0,partial=0;
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const a=pixels[(y*width+x)*4+3];
 if(a){nonzero++;if(a<255)partial++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}
}
if(maxX<minX||maxY<minY)throw new Error("Reference image has no visible pixels");
const pad=16,left=Math.max(0,minX-pad),top=Math.max(0,minY-pad),right=Math.min(width,maxX+1+pad),bottom=Math.min(height,maxY+1+pad);
const cw=right-left,ch=bottom-top,cropped=Buffer.alloc(cw*ch*4);
for(let y=0;y<ch;y++)pixels.copy(cropped,y*cw*4,((top+y)*width+left)*4,((top+y)*width+right)*4);
const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=buf=>{let c=0xffffffff;for(const b of buf)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0};
const chunk=(type,data)=>{const name=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([len,name,data,crc])};
const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(cw,0);ihdr.writeUInt32BE(ch,4);ihdr[8]=8;ihdr[9]=6;
const scan=Buffer.alloc((cw*4+1)*ch);
for(let y=0;y<ch;y++){const row=y*(cw*4+1);scan[row]=0;cropped.copy(scan,row+1,y*cw*4,(y+1)*cw*4)}
const encoded=Buffer.concat([signature,chunk("IHDR",ihdr),chunk("IDAT",zlib.deflateSync(scan,{level:9})),chunk("IEND",Buffer.alloc(0))]);
fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(outPng,encoded);
const roundTrip=zlib.inflateSync(Buffer.concat([(()=>{let o=8,a=[];while(o<encoded.length){const n=encoded.readUInt32BE(o);o+=4;const t=encoded.toString("ascii",o,o+4);o+=4;const b=encoded.subarray(o,o+n);o+=n+4;if(t==="IDAT")a.push(b);if(t==="IEND")break}return Buffer.concat(a)})()]));
for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)for(let k=0;k<4;k++){
 const actual=roundTrip[y*(cw*4+1)+1+x*4+k],expected=cropped[(y*cw+x)*4+k];
 if(actual!==expected){fail.push("RGBA pixel mismatch after PNG encode");y=ch;break}
}
const report=[
"# Road reference image QA","",
"- Source package: workbench/hex-engine/reference-assets/road/valdia-road-rotated-90-hex-440x560.json",
"- Source image: "+width+" × "+height+" px, RGBA 8-bit, PNG alpha retained.",
"- Visible alpha bounds: ("+minX+","+minY+")–("+maxX+","+maxY+").",
"- Nontransparent pixels: "+nonzero+".",
"- Partially transparent pixels: "+partial+".",
"- Derived crop: "+cw+" × "+ch+" px (alpha bounds + "+pad+" px transparent margin where available).",
"- Pixel fidelity: "+(fail.length?"FAIL":"PASS")+"; all RGBA samples preserved exactly inside crop.",
"- Output: workbench/hex-engine/qa/road-reference-derived/road-texture-strip-440x314.png",
"- Purpose: editable workbench texture-strip candidate for road centerline rendering; not yet a registered master.",
"- Original reference JSON remains unchanged.",
"- Failures: "+(fail.length?fail.join("; "):"none")
].join("\n")+"\n";
fs.writeFileSync(outReport,report);
if(fail.length){console.error(report);process.exit(1)}
console.log(report);
