'use strict';const assert=require('assert'),fs=require('fs'),path=require('path');
const {roots}=require('./hair_root_v001'),{makeFrame,attach,scalpMask}=require('./hair_skull_adapter_v002');
const chain=JSON.parse(fs.readFileSync(path.join(__dirname,'../master-wholebody-chain-v001.json'),'utf8'));
const poses=[{angle:0,axis:[0,0,1],translation:[0,0,0]},{angle:Math.PI/6,axis:[0,0,1],translation:[30,-15,5]},{angle:-Math.PI/4,axis:[1,0,0],translation:[-10,20,8]},{angle:Math.PI/3,axis:[0,1,0],translation:[5,0,-25]}];
const results=[];const d=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const baseline=attach(chain,makeFrame(chain));assert.equal(baseline.length,48);
for(const p of poses){const frame=makeFrame(chain,p.angle,p.axis,p.translation),g=attach(chain,frame);let maxRoot=0,maxLength=0,maxSegment=0;
 for(let i=0;i<g.length;i++){assert(scalpMask(g[i].localRoot));assert.equal(g[i].parent,'skull');maxRoot=Math.max(maxRoot,d(g[i].worldGuide[0],g[i].worldRoot));maxLength=Math.max(maxLength,Math.abs(d(g[i].worldGuide[0],g[i].worldGuide.at(-1))-d(baseline[i].worldGuide[0],baseline[i].worldGuide.at(-1))));for(let j=1;j<g[i].worldGuide.length;j++)maxSegment=Math.max(maxSegment,Math.abs(d(g[i].worldGuide[j],g[i].worldGuide[j-1])-d(baseline[i].worldGuide[j],baseline[i].worldGuide[j-1])));}
 assert(maxRoot<1e-10&&maxLength<1e-10&&maxSegment<1e-10);results.push({angle:p.angle,rootError:maxRoot,lengthError:maxLength,segmentError:maxSegment,roots:g.length});}
assert.equal(roots().filter(x=>scalpMask(x.root)).length,48);
assert.throws(()=>makeFrame({nodes:[]}),/incompatible/);
console.log(JSON.stringify({pass:true,poses:results,coordinateSystem:'head-local normalized; skull pivot in chain units; adapter requires later scale calibration'}));
