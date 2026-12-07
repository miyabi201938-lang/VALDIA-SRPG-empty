"use strict";
const fs=require("node:fs");
const zlib=require("node:zlib");
const path=require("node:path");
const file=path.resolve(__dirname,"../../../maps/terrain/masters/ground/plain-grass-day-master-no-tufts-560x440.png");
const data=fs.readFileSync(file);
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
if(!data.subarray(0,8).equals(sig))throw new Error("Not a PNG: "+file);
let offset=8,ihdr=null,palette=null,transparency=null,idat=[],hasAlphaChunk=false;
while(offset<data.length){
 const len=data.readUInt32BE(offset),type=data.toString("ascii",offset+4,offset+8);
 const chunk=data.subarray(offset+8,offset+8+len);
 if(type==="IHDR")ihdr={width:chunk.readUInt32BE(0),height:chunk.readUInt32BE(4),bitDepth:chunk[8],colorType:chunk[9],compression:chunk[10],filter:chunk[11],interlace:chunk[12]};
 if(type==="PLTE")palette=chunk;
 if(type==="tRNS"){transparency=chunk;hasAlphaChunk=true;}
 if(type==="IDAT")idat.push(chunk);
 if(type==="IEND")break;
 offset+=12+len;
}
if(!ihdr)throw new Error("PNG missing IHDR");
const names={0:"grayscale",2:"RGB",3:"indexed/palette",4:"grayscale+alpha",6:"RGBA"};
const report={file:path.relative(process.cwd(),file),bytes:data.length,width:ihdr.width,height:ihdr.height,bitDepth:ihdr.bitDepth,colorType:ihdr.colorType,colorMode:names[ihdr.colorType]||"unknown",alphaChannel:ihdr.colorType===4||ihdr.colorType===6,transparencyChunk:hasAlphaChunk,decodedPixelAlpha:null,fullyTransparentPixels:null,partiallyTransparentPixels:null,opaquePixels:null,notes:[]};
if(ihdr.interlace!==0)report.notes.push("Interlaced PNG: pixel alpha scan skipped.");
else if(ihdr.bitDepth!==8)report.notes.push("Non-8-bit PNG: pixel alpha scan skipped.");
else {
 const channels={0:1,2:3,3:1,4:2,6:4}[ihdr.colorType];
 if(!channels)report.notes.push("Unsupported PNG color type for pixel scan.");
 else{
  const raw=zlib.inflateSync(Buffer.concat(idat)),stride=ihdr.width*channels,bpp=channels;
  if(raw.length!==(stride+1)*ihdr.height)throw new Error("Unexpected decompressed scanline length");
  let prev=Buffer.alloc(stride),pos=0,zero=0,partial=0,opaque=0;
  const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
  for(let y=0;y<ihdr.height;y++){
   const filter=raw[pos++],scan=Buffer.from(raw.subarray(pos,pos+stride));pos+=stride;
   for(let x=0;x<stride;x++){
    const a=x>=bpp?scan[x-bpp]:0,b=prev[x],c=x>=bpp?prev[x-bpp]:0;
    if(filter===1)scan[x]=(scan[x]+a)&255;
    else if(filter===2)scan[x]=(scan[x]+b)&255;
    else if(filter===3)scan[x]=(scan[x]+Math.floor((a+b)/2))&255;
    else if(filter===4)scan[x]=(scan[x]+paeth(a,b,c))&255;
    else if(filter!==0)throw new Error("Unknown PNG filter "+filter);
   }
   for(let x=0;x<ihdr.width;x++){
    let alpha=255;
    if(ihdr.colorType===6)alpha=scan[x*4+3];
    else if(ihdr.colorType===4)alpha=scan[x*2+1];
    else if(ihdr.colorType===3&&transparency&&x>=0){const idx=scan[x];alpha=idx<transparency.length?transparency[idx]:255;}
    if(alpha===0)zero++;else if(alpha<255)partial++;else opaque++;
   }
   prev=scan;
  }
  report.decodedPixelAlpha=true;report.fullyTransparentPixels=zero;report.partiallyTransparentPixels=partial;report.opaquePixels=opaque;
 }
}
if(ihdr.colorType===3&&!palette)throw new Error("Indexed PNG missing PLTE");
const lines=["# Ground master PNG inspection","","- File: "+report.file,"- File size: "+report.bytes+" bytes","- Dimensions: "+report.width+" × "+report.height+" px","- Bit depth: "+report.bitDepth,"- Color mode: "+report.colorMode+" (PNG color type "+report.colorType+")","- Alpha channel: "+report.alphaChannel,"- Transparency chunk (tRNS): "+report.transparencyChunk];
if(report.decodedPixelAlpha)lines.push("- Fully transparent pixels: "+report.fullyTransparentPixels,"- Partially transparent pixels: "+report.partiallyTransparentPixels,"- Opaque pixels: "+report.opaquePixels);
for(const note of report.notes)lines.push("- Note: "+note);
lines.push("- Source file was read only; no image bytes were changed.","");
const output=lines.join("\n");
fs.writeFileSync(path.join(__dirname,"ground-master-png-inspection.txt"),output);
process.stdout.write(output);
