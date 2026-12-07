"use strict";
const fs=require("node:fs");
const path=require("node:path");
const zlib=require("node:zlib");
const out=__dirname,W=1027,H=1186;
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),body=Buffer.concat([t,data]),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([len,body,crc]);}
function png(w,h,ch,pixel){const rows=Buffer.alloc((w*ch+1)*h);for(let y=0;y<h;y++){const off=y*(w*ch+1);rows[off]=0;for(let x=0;x<w;x++){const p=pixel(x,y);for(let c=0;c<ch;c++)rows[off+1+x*ch+c]=p[c];}}const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=ch===4?6:2;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ih),chunk("IDAT",zlib.deflateSync(rows,{level:9})),chunk("IEND",Buffer.alloc(0))]);}
const ground=png(W,H,3,(x,y)=>{const n=((x>>4)+(y>>4))%2?5:0,s=(x%128===0||y%128===0)?-5:0;return[92+n+s,119+n+s,72+n+s];});
const road=png(W,H,4,(x,y)=>{const d=Math.abs((y-H/2)-(x-W/2)*.28),a=d<30?220:d<40?90:0;return[125,96,62,a];});
fs.writeFileSync(path.join(out,"raster-2x-ground-sample.png"),ground);
fs.writeFileSync(path.join(out,"raster-2x-road-sample.png"),road);
const data=ground.toString("base64"),tiles=[];
for(let r=0;r<5;r++)for(let c=0;c<5;c++){const x=c*W+(r%2)*(W/2),y=r*(H*.75);tiles.push('<image href="data:image/png;base64,'+data+'" x="'+x+'" y="'+y+'" width="'+W+'" height="'+H+'"/>');}
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W*5+'" height="'+H*4+'" viewBox="0 0 '+W*5+' '+H*4+'"><rect width="100%" height="100%" fill="#202020"/>'+tiles.join("")+'</svg>';
fs.writeFileSync(path.join(out,"raster-2x-5x5-preview.svg"),svg);
const report=["# 2x raster sample QA","", "- Canvas: "+W+"×"+H+" px (2x candidate; RGB ground and RGBA transparent road).","- Ground PNG: "+ground.length+" bytes ("+(ground.length/1e6).toFixed(3)+" MB).","- Road PNG: "+road.length+" bytes ("+(road.length/1e6).toFixed(3)+" MB).","- Decoded ground RGB: "+(W*H*3/1e6).toFixed(3)+" MB.","- Decoded road RGBA: "+(W*H*4/1e6).toFixed(3)+" MB.","- 5×5 preview repeats one ground PNG data source; visual layout test only.","- Synthetic placeholder pixels only; not approved art or production assets.","- Official editor, game runtime, existing master PNGs and shared library are unchanged."].join("\n")+"\n";
fs.writeFileSync(path.join(out,"raster-scale-qa.txt"),report);process.stdout.write(report);
