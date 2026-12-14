'use strict';
// Research-only: rigid local attachments preserve pairwise distances over time.
// Not a live renderer, anatomical measurement, or visual validation.
const finite=v=>Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='number'&&Number.isFinite(x));
const norm=v=>Math.hypot(...v);
function inspect(frames,anchors,tolerance=1e-7){
 if(!Array.isArray(frames)||frames.length<2||!Array.isArray(anchors)||anchors.length<2||!anchors.every(finite)||!Number.isFinite(tolerance)||tolerance<0)throw Error('invalid input');
 let maxError=0,maxJump=0,previous=null,lastT=-Infinity;
 for(const f of frames){
  if(!Number.isFinite(f?.t)||f.t<=lastT||!finite(f.origin)||!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(finite))throw Error('invalid frame');
  lastT=f.t;
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(Math.abs(dot(f.axes[i],f.axes[j])-(i===j?1:0))>1e-5)throw Error('nonrigid');
  const cross=[f.axes[0][1]*f.axes[1][2]-f.axes[0][2]*f.axes[1][1],f.axes[0][2]*f.axes[1][0]-f.axes[0][0]*f.axes[1][2],f.axes[0][0]*f.axes[1][1]-f.axes[0][1]*f.axes[1][0]];
  if(dot(cross,f.axes[2])<1-1e-5)throw Error('reflected');
  const world=anchors.map(a=>f.origin.map((v,k)=>v+a.reduce((s,x,i)=>s+x*f.axes[i][k],0)));
  for(let i=0;i<anchors.length;i++)for(let j=i+1;j<anchors.length;j++)maxError=Math.max(maxError,Math.abs(norm(world[i].map((v,k)=>v-world[j][k]))-norm(anchors[i].map((v,k)=>v-anchors[j][k]))));
  if(previous)for(let i=0;i<world.length;i++)maxJump=Math.max(maxJump,norm(world[i].map((v,k)=>v-previous[i][k])));
  previous=world;
 }
 return {pass:maxError<=tolerance,maxPairDistanceError:maxError,maxFrameDisplacement:maxJump,frameCount:frames.length,anchorCount:anchors.length,units:'synthetic renderer units; no anatomical measurement'};
}
module.exports={inspect};
if(require.main===module){
 const assert=require('node:assert/strict'),I=[[1,0,0],[0,1,0],[0,0,1]],R=[[0,1,0],[-1,0,0],[0,0,1]];
 const f=(t,origin,axes=I)=>({t,origin,axes}),a=[[0,0,0],[1,2,3],[-2,0,1]];let n=0;const test=fn=>{fn();n++};
 test(()=>assert.equal(inspect([f(0,[0,0,0]),f(1,[10,0,0])],a).pass,true));
 test(()=>assert.equal(inspect([f(0,[0,0,0]),f(1,[0,0,0],R)],a).pass,true));
 test(()=>assert.equal(inspect([f(0,[0,0,0]),f(1,[10,0,0])],a).maxFrameDisplacement,10));
 test(()=>assert.throws(()=>inspect([f(0,[0,0,0]),f(0,[0,0,0])],a),/invalid frame/));
 test(()=>assert.throws(()=>inspect([f(0,[0,0,0]),f(1,[0,0,0],[[-1,0,0],[0,1,0],[0,0,1]])],a),/reflected/));
 test(()=>assert.throws(()=>inspect([f(0,[0,0,0]),f(1,[0,0,0],[[2,0,0],[0,1,0],[0,0,1]])],a),/nonrigid/));
 test(()=>assert.throws(()=>inspect([f(0,[0,0,0]),f(1,[NaN,0,0])],a),/invalid frame/));
 test(()=>assert.throws(()=>inspect([f(0,[0,0,0]),f(1,[0,0,0])],[[0,0,0]]),/invalid input/));
 console.log(JSON.stringify({stage:'v005',passed:n,total:8,example:inspect([f(0,[0,0,0]),f(1,[0,0,0],R)],a)}));
}