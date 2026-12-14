'use strict';
// Research-only FK sampling gate. Does not modify the renderer.
const finite = v => typeof v === 'number' && Number.isFinite(v);
const vec = v => Array.isArray(v) && v.length === 3 && v.every(finite);
const dist = (a,b) => Math.hypot(...a.map((x,i)=>x-b[i]));
function sampleSkull(renderer, tolerance=1e-6) {
  if (!renderer?.F?.skull || typeof renderer.F.skull.apply !== 'function') throw Error('missing skull FK');
  if (!finite(tolerance) || tolerance <= 0) throw Error('invalid tolerance');
  const apply = p => { const q=renderer.F.skull.apply(p.slice()); if(!vec(q)) throw Error('nonfinite FK'); return q.slice(); };
  const origin=apply([0,0,0]);
  const axes=[[1,0,0],[0,1,0],[0,0,1]].map(p=>apply(p).map((x,i)=>x-origin[i]));
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)
    if(Math.abs(dot(axes[i],axes[j])-(i===j?1:0))>tolerance)throw Error('nonrigid FK');
  const cross=[axes[0][1]*axes[1][2]-axes[0][2]*axes[1][1],axes[0][2]*axes[1][0]-axes[0][0]*axes[1][2],axes[0][0]*axes[1][1]-axes[0][1]*axes[1][0]];
  if(dot(cross,axes[2])<1-tolerance)throw Error('reflected FK');
  const p=[0.37,-0.22,0.41], actual=apply(p);
  const predicted=origin.map((x,i)=>x+p.reduce((s,v,j)=>s+v*axes[j][i],0));
  const affineError=dist(actual,predicted);
  if(affineError>tolerance)throw Error('nonaffine FK');
  return {origin,axes,affineError,source:'renderer.F.skull.apply',anatomicalMeasurement:false};
}
module.exports={sampleSkull};
if(require.main===module){
 const assert=require('node:assert/strict'); let n=0;
 const test=f=>{f();n++};
 const rigid={F:{skull:{apply:([x,y,z])=>[5-y,3+x,z-2]}}};
 test(()=>assert.deepEqual(sampleSkull(rigid).origin,[5,3,-2]));
 test(()=>assert.equal(sampleSkull(rigid).affineError<1e-12,true));
 test(()=>assert.throws(()=>sampleSkull({}),/missing skull/));
 test(()=>assert.throws(()=>sampleSkull({F:{skull:{apply:([x,y,z])=>[2*x,y,z]}}}),/nonrigid/));
 test(()=>assert.throws(()=>sampleSkull({F:{skull:{apply:([x,y,z])=>[-x,y,z]}}}),/reflected/));
 test(()=>assert.throws(()=>sampleSkull({F:{skull:{apply:([x,y,z])=>[x*x,y,z]}}}),/nonaffine/));
 test(()=>assert.throws(()=>sampleSkull(rigid,0),/invalid tolerance/));
 test(()=>assert.throws(()=>sampleSkull({F:{skull:{apply:()=>[NaN,0,0]}}}),/nonfinite/));
 console.log(JSON.stringify({stage:'v007',passed:n,total:8,scope:'synthetic FK; live renderer not tested'}));
}