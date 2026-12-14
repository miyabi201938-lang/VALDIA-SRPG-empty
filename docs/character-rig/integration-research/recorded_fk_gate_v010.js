'use strict';
// Research-only offline gate for recorded skull FK; all limits synthetic.
const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='number'&&Number.isFinite(x));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const norm=a=>Math.hypot(...a);
function auditRecorded(frames,limits={linear:1000,angular:20,orthogonal:1e-6}){
 if(!Array.isArray(frames)||frames.length<2)throw Error('need at least two frames');
 for(const k of ['linear','angular','orthogonal'])if(!Number.isFinite(limits[k])||limits[k]<=0)throw Error('invalid limit '+k);
 let maxSpeed=0,maxAngular=0,maxOrthogonal=0,prev=null;
 for(const [i,f] of frames.entries()){
  if(!f||!Number.isFinite(f.t)||!finite3(f.origin)||!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(finite3))throw Error('invalid frame '+i);
  if(prev&&f.t<=prev.t)throw Error('nonincreasing time '+i);
  const a=f.axes;
  for(let j=0;j<3;j++)for(let k=0;k<3;k++)maxOrthogonal=Math.max(maxOrthogonal,Math.abs(dot(a[j],a[k])-(j===k?1:0)));
  const cross=[a[1][1]*a[2][2]-a[1][2]*a[2][1],a[1][2]*a[2][0]-a[1][0]*a[2][2],a[1][0]*a[2][1]-a[1][1]*a[2][0]];
  if(dot(a[0],cross)<=0)throw Error('reflected or degenerate frame '+i);
  if(prev){
   const dt=f.t-prev.t;
   maxSpeed=Math.max(maxSpeed,norm(f.origin.map((x,j)=>x-prev.origin[j]))/dt);
   const trace=a.reduce((s,axis,j)=>s+dot(axis,prev.axes[j]),0);
   maxAngular=Math.max(maxAngular,Math.acos(Math.max(-1,Math.min(1,(trace-1)/2)))/dt);
  }
  prev=f;
 }
 return {pass:maxSpeed<=limits.linear&&maxAngular<=limits.angular&&maxOrthogonal<=limits.orthogonal,frames:frames.length,maxSpeed,maxAngular,maxOrthogonal,limits,liveRendererValidated:false,visualValidated:false,anatomicalMeasurement:false};
}
module.exports={auditRecorded};
if(require.main===module){
 const assert=require('node:assert/strict'),I=[[1,0,0],[0,1,0],[0,0,1]],f=(t,x,axes=I)=>({t,origin:[x,0,0],axes});
 let n=0;const test=fn=>{fn();n++};
 test(()=>assert.equal(auditRecorded([f(0,0),f(.1,1)]).pass,true));
 test(()=>assert.equal(auditRecorded([f(0,0),f(.1,200)]).pass,false));
 test(()=>assert.equal(auditRecorded([f(0,0),f(.1,0,[[0,1,0],[-1,0,0],[0,0,1]])],{linear:1000,angular:10,orthogonal:1e-6}).pass,false));
 test(()=>assert.equal(auditRecorded([f(0,0),f(.1,0,[[1.01,0,0],[0,1,0],[0,0,1]])]).pass,false));
 test(()=>assert.throws(()=>auditRecorded([f(0,0),f(.1,0,[[-1,0,0],[0,1,0],[0,0,1]])]),/reflected/));
 test(()=>assert.throws(()=>auditRecorded([f(0,0),f(0,1)]),/nonincreasing/));
 test(()=>assert.throws(()=>auditRecorded([f(0,0),{t:1,origin:[NaN,0,0],axes:I}]),/invalid frame/));
 test(()=>assert.throws(()=>auditRecorded([f(0,0)]),/at least two/));
 console.log(JSON.stringify({stage:'v010',passed:n,total:8,scope:'synthetic only'}));
}