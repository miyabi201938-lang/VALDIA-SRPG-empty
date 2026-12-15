'use strict';
// Research only. U4 v008 exposes face.mesh(open), face.hairMesh(hair), and a skull frame.
// This bridge reads those triangle vertices, never raster pixels or synthetic landmark positions.
function capture(engines,z,frame,phase,mode='stand'){
 if(!engines?.face||typeof engines.face.mesh!=='function'||typeof engines.face.hairMesh!=='function'||typeof frame?.world!=='function')throw Error('missing actual mesh/frame interfaces');
 if(!Number.isFinite(phase)||!z?.r?.F)throw Error('missing FK provenance');
 const parts=[['face',engines.face.mesh(1)],['hair',engines.face.hairMesh(engines.face.hair)]];
 const out={phase,mode,source:'U4 face.mesh + face.hairMesh',frameSource:'provided skull frame; caller must prove FK lineage',anchors:{}};
 for(const [name,tris] of parts){
  if(!Array.isArray(tris)||!tris.length)throw Error(name+' geometry absent');
  let sum=[0,0,0],n=0;
  for(const tri of tris){
   if(!Array.isArray(tri.v)||tri.v.length!==3)throw Error('triangle invalid');
   for(const v of tri.v){
    if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw Error('vertex invalid');
    const p=frame.world(v);
    if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))throw Error('world vertex invalid');
    for(let k=0;k<3;k++)sum[k]+=p[k];
    n++;
   }
  }
  out.anchors[name]={world:sum.map(x=>x/n),vertexSamples:n,triangleCount:tris.length,geometrySource:name==='face'?'face.mesh':'face.hairMesh'};
 }
 return out;
}
function selfTest(){
 const tri={v:[[0,0,0],[3,0,0],[0,3,0]]},f={world:v=>v.map((x,i)=>x+[10,20,30][i])};
 const e={face:{mesh:()=>[tri],hairMesh:()=>[tri],hair:[]}},z={r:{F:{skull:{}}}};
 const a=capture(e,z,f,0);let passed=0;
 const check=(ok)=>{if(!ok)throw Error('self-test failed');passed++;};
 check(a.anchors.face.world[0]===11&&a.anchors.face.world[1]===21);
 check(a.anchors.hair.vertexSamples===3);
 check(a.source.includes('U4'));
 const reject=(fn)=>{let bad=false;try{fn()}catch{bad=true}check(bad)};
 reject(()=>capture(e,z,{world:()=>[NaN,0,0]},0));
 reject(()=>capture({face:{...e.face,mesh:()=>[]}},z,f,0));
 reject(()=>capture(e,{r:{}},f,0));
 reject(()=>capture(e,z,f,NaN));
 return {passed,total:7,synthetic:true,actualU4Frames:0,practicalPass:false};
}
if(typeof module!=='undefined')module.exports={capture,selfTest};
if(typeof require!=='undefined'&&typeof module!=='undefined'&&require.main===module)console.log(JSON.stringify(selfTest(),null,2));
