'use strict';
// Research-only: read-only runtime FK capture from renderer transform(...).F.skull.apply.
// Synthetic tests; no anatomy measurement or renderer mutation.
const finite3=p=>Array.isArray(p)&&p.length===3&&p.every(v=>typeof v==='number'&&Number.isFinite(v));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function captureSkullFrame(rendererResult){
 const skull=rendererResult?.F?.skull,apply=skull?.apply;
 if(typeof apply!=='function')throw Error('missing renderer skull FK');
 const p=apply.call(skull,[0,0,0]);
 const tips=[[1,0,0],[0,1,0],[0,0,1]].map(v=>apply.call(skull,v));
 if(![p,...tips].every(finite3))throw Error('nonfinite skull FK');
 const axes=tips.map(q=>q.map((v,i)=>v-p[i]));
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(Math.abs(dot(axes[i],axes[j])-(i===j?1:0))>1e-5)throw Error('nonrigid skull FK');
 const cross=[axes[0][1]*axes[1][2]-axes[0][2]*axes[1][1],axes[0][2]*axes[1][0]-axes[0][0]*axes[1][2],axes[0][0]*axes[1][1]-axes[0][1]*axes[1][0]];
 if(dot(cross,axes[2])<1-1e-5)throw Error('reflected skull FK');
 return {parent:'skull',origin:[...p],axes:axes.map(a=>[...a])};
}
function attachThree(frame,local){
 if(frame?.parent!=='skull'||!finite3(local))throw Error('invalid skull attachment');
 const p=frame.origin.map((v,i)=>v+frame.axes.reduce((s,a,j)=>s+a[i]*local[j],0));
 return {face:[...p],hair:[...p],bone:[...p]};
}
module.exports={captureSkullFrame,attachThree};
if(require.main===module){
 const assert=require('node:assert/strict');let count=0;
 const check=fn=>{fn();count++;};
 const make=f=>({F:{skull:{apply:f}}});
 const f=make(([x,y,z])=>[10-y,20+x,30+z]);
 check(()=>{const a=captureSkullFrame(f);assert.deepEqual(a.origin,[10,20,30]);assert.deepEqual(a.axes,[[0,1,0],[-1,0,0],[0,0,1]]);});
 check(()=>{const r=attachThree(captureSkullFrame(f),[2,3,4]);assert.deepEqual(r.face,[7,22,34]);assert.deepEqual(r.face,r.hair);assert.deepEqual(r.hair,r.bone);});
 check(()=>assert.throws(()=>captureSkullFrame({}),/missing/));
 check(()=>assert.throws(()=>captureSkullFrame(make(([x,y,z])=>[2*x,y,z])),/nonrigid/));
 check(()=>assert.throws(()=>captureSkullFrame(make(([x,y,z])=>[-x,y,z])),/reflected/));
 check(()=>assert.throws(()=>captureSkullFrame(make(()=>[NaN,0,0])),/nonfinite/));
 check(()=>assert.throws(()=>attachThree(captureSkullFrame(f),[0,Infinity,0]),/invalid/));
 check(()=>{const a=captureSkullFrame(f);a.origin[0]=999;assert.equal(captureSkullFrame(f).origin[0],10);});
 console.log(JSON.stringify({stage:'v003',passed:count,total:8,scope:'synthetic FK only; no live renderer or visual test'}));
}