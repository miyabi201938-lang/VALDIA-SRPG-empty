'use strict';
const assert=require('node:assert/strict');
const {preserveTailLengths}=require('./hair_tail_length_v019');
const base=Array.from({length:5},(_,i)=>{const t=i/4;return [0,43*t,13*t*t]});
let maxError=0,maxTipMotion=0;
for(let frame=0;frame<360;frame++){
 const offset=[8*Math.sin(frame/27),3*Math.cos(frame/39),5*Math.sin(frame/31)];
 const result=preserveTailLengths(base,offset);
 assert.deepEqual(result[0],base[0]);
 for(let i=1;i<base.length;i++){
  const dist=a=>Math.hypot(...a[i].map((v,k)=>v-a[i-1][k]));
  maxError=Math.max(maxError,Math.abs(dist(result)-dist(base)));
 }
 maxTipMotion=Math.max(maxTipMotion,Math.hypot(...result.at(-1).map((v,k)=>v-base.at(-1)[k])));
}
assert(maxError<1e-10);assert(maxTipMotion>0);
assert.throws(()=>preserveTailLengths([[0,0,0],[0,0,0]],[1,0,0]));
console.log(JSON.stringify({status:'PASS',frames:360,maxSegmentLengthError:maxError,maxTipMotion,visual:false,collision:false}));
