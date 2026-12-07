"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const bay=[{x:0,y:0},{x:12,y:0},{x:12,y:10},{x:9,y:10},{x:9,y:4},{x:7,y:4},{x:7,y:10},{x:5,y:10},{x:5,y:4},{x:3,y:4},{x:3,y:10},{x:0,y:10}];
const strip=[{x:-1,y:6},{x:13,y:6},{x:13,y:8},{x:-1,y:8}];
const fragments=E.clipPolygonToPolygon(strip,bay);
const acute=[{x:0,y:0},{x:12,y:0},{x:12,y:10},{x:8,y:10},{x:6,y:2},{x:4,y:10},{x:0,y:10}];
const acuteStrip=[{x:0,y:4},{x:12,y:4},{x:12,y:6},{x:0,y:6}];
const acuteFragments=E.clipPolygonToPolygon(acuteStrip,acute);
const W=1100,H=650,scale=36;
const polygon=(pts,ox,oy)=>pts.map(p=>(ox+p.x*scale).toFixed(1)+","+(oy+(10-p.y)*scale).toFixed(1)).join(" ");
const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
'<rect width="100%" height="100%" fill="#eee9dc"/>',
'<style>text{font-family:Arial,sans-serif;fill:#29251f}.water{fill:#80b4c7;stroke:#477f94;stroke-width:2}.strip{fill:#347d9e;stroke:#235a73;stroke-width:1}.acute{fill:#a7cbd3;stroke:#477f94;stroke-width:2}</style>',
'<text x="35" y="38" font-size="26" font-weight="bold">Multi-inlet and acute shoreline clipping QA</text>',
'<text x="35" y="72" font-size="18">Two sharp notches · expected 3 water fragments · area 16</text>',
'<polygon class="water" points="'+polygon(bay,90,105)+'"/>',
'<polygon points="'+polygon(strip,90,105)+'" fill="none" stroke="#b44" stroke-width="2" stroke-dasharray="8 6"/>'];
fragments.forEach(p=>parts.push('<polygon class="strip" points="'+polygon(p,90,105)+'"/>'));
parts.push('<text x="35" y="510" font-size="17">Actual fragments: '+fragments.length+' · total area: '+fragments.reduce((s,p)=>s+Math.abs(p.reduce((a,v,i)=>{const q=p[(i+1)%p.length];return a+v.x*q.y-q.x*v.y;},0))/2,0).toFixed(2)+'</text>',
'<text x="610" y="72" font-size="18">Acute headland · expected 2 separated fragments</text>',
'<polygon class="acute" points="'+polygon(acute,610,105)+'"/>',
'<polygon points="'+polygon(acuteStrip,610,105)+'" fill="none" stroke="#b44" stroke-width="2" stroke-dasharray="8 6"/>');
acuteFragments.forEach(p=>parts.push('<polygon class="strip" points="'+polygon(p,610,105)+'"/>'));
parts.push('<text x="610" y="510" font-size="17">Actual fragments: '+acuteFragments.length+'</text>',
'<text x="35" y="590" font-size="15">Blue: clipped water fragments · Red dashed: crossing geometry before clipping</text>',
'</svg>');
const out=path.join(__dirname,"multi-inlet-preview.svg");
fs.writeFileSync(out,parts.join("\\n"),"utf8");
process.stdout.write(out+"\\n");
