"use strict";
const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
const out=__dirname,BASE={width:513.4,height:592.777};
const SCALES=[2,3];
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),body=Buffer.concat([t,data]),len=Buffer.alloc(4),crc=Buffer.alloc(4);len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([len,body,crc]);}
function png(w,h,ch,pixel){const rows=Buffer.alloc((w*ch+1)*h);for(let y=0;y<h;y++){const off=y*(w*ch+1);rows[off]=0;for(let x=0;x<w;x++){const p=pixel(x,y);for(let c=0;c<ch;c++)rows[off+1+x*ch+c]=p[c];}}const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=ch===4?6:2;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ih),chunk("IDAT",zlib.deflateSync(rows,{level:9})),chunk("IEND",Buffer.alloc(0))]);}
function makeScale(scale){
 const w=Math.round(BASE.width*scale),h=Math.round(BASE.height*scale);
 // Both raster scales sample the same logical-coordinate source functions.
 const ground=png(w,h,3,(x,y)=>{const lx=x/scale,ly=y/scale,n=(Math.floor(lx/8)+Math.floor(ly/8))%2?5:0,s=(Math.floor(lx)%64===0||Math.floor(ly)%64===0)?-5:0;return[92+n+s,119+n+s,72+n+s];});
 const road=png(w,h,4,(x,y)=>{const lx=x/scale,ly=y/scale,d=Math.abs((ly-BASE.height/2)-(lx-BASE.width/2)*.28),a=d<15?220:d<20?90:0;return[125,96,62,a];});
 fs.writeFileSync(path.join(out,`raster-${scale}x-ground-sample.png`),ground);
 fs.writeFileSync(path.join(out,`raster-${scale}x-road-sample.png`),road);
 const data=ground.toString("base64"),tiles=[];
 for(let r=0;r<5;r++)for(let col=0;col<5;col++){const x=col*w+(r%2)*(w/2),y=r*(h*.75);tiles.push(`<image href="data:image/png;base64,${data}" x="${x}" y="${y}" width="${w}" height="${h}"/>`);}
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(w*5+w/2)}" height="${Math.ceil(h*4)}" viewBox="0 0 ${Math.ceil(w*5+w/2)} ${Math.ceil(h*4)}"><rect width="100%" height="100%" fill="#202020"/>${tiles.join("")}</svg>`;
 fs.writeFileSync(path.join(out,`raster-${scale}x-5x5-preview.svg`),svg);
 return {scale,width:w,height:h,pixels:w*h,groundBytes:ground.length,roadBytes:road.length,decodedGroundBytes:w*h*3,decodedRoadBytes:w*h*4,groundRatioErrorPercent:Math.abs((w/h)/(BASE.width/BASE.height)-1)*100};
}
const results=SCALES.map(makeScale);
const rows=results.map(x=>`| ${x.scale}x | ${x.width}×${x.height} | ${x.groundBytes.toLocaleString("en-US")} | ${x.roadBytes.toLocaleString("en-US")} | ${(x.decodedGroundBytes/1e6).toFixed(3)} MB | ${(x.decodedRoadBytes/1e6).toFixed(3)} MB | ${x.groundRatioErrorPercent.toFixed(8)}% |`);
const lines=["# Pointy-top raster scale comparison QA","","- Both scales use identical synthetic source functions in logical coordinates (513.4×592.777); only raster sampling density changes.","- Ground is RGB opaque; road overlay is RGBA with transparent exterior.","- PNG byte counts are measured from generated files; decoded memory is uncompressed pixel storage (not browser/GPU peak memory).","","| Scale | PNG dimensions | Ground PNG bytes | Road PNG bytes | Decoded ground | Decoded road | Ratio error |","|---:|---:|---:|---:|---:|---:|---:|",...rows,"","- Samples are synthetic diagnostics, not approved artwork. Their compression ratios do not predict final art file sizes.","- 3x is the closest integer aspect-ratio candidate from the previous calculation; 2x uses fewer pixels and is the lighter mobile candidate.","- No production raster scale is approved by this QA.","- Official editor, game runtime, existing master PNGs, shared library, and user maps are unchanged."];
const report=lines.join("\n")+"\n";fs.writeFileSync(path.join(out,"raster-scale-qa.txt"),report);process.stdout.write(report);
