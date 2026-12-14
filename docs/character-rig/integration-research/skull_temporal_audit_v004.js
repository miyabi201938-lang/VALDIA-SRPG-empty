'use strict';
// v004 research-only: temporal FK sanity gate, synthetic thresholds, no renderer writes.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const v3=x=>Array.isArray(x)&&x.length===3&&x.every(finite);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function audit(frames,limits={linear:1000,angular:20}){
 if(!Array.isArray(frames)||frames.length<2||!finite(limits.linear)||!finite(limits.angular)||limits.linear<=0||limits.angular<=0)throw Error('invalid input');
 const results=[];
 frames.forEach((f,i)=>{
  if(!finite(f?.t)||!v3(f.origin)||!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(v3))throw Error('invalid frame');
  for(let a=0;a<3;a++)for(let b=0;b<3;b++)if(Math.abs(dot(f.axes[a],f.axes[b])-(a===b?1:0))>1e-5)throw Error('nonrigid');
  const [a,b,c]=f.axes;const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  if(dot(cross,c)<1-1e-5)throw Error('reflected');
  if(!i)return;
  const prev=frames[i-1],dt=f.t-prev.t;if(dt<=0)throw Error('time order');
  const linear=Math.hypot(...f.origin.map((x,k)=>x-prev.origin[k]))/dt;
  const trace=f.axes.reduce((s,x,k)=>s+dot(x,prev.axes[k]),0);
  const angular=Math.acos(Math.max(-1,Math.min(1,(trace-1)/2)))/dt;
  results.push({linear,angular,pass:linear<=limits.linear&&angular<=limits.angular});
 });
 return {passed:results.every(x=>x.pass),results,limits,units:'renderer units/s and rad/s; thresholds hypothetical'};
}
module.exports={audit};
if(require.main===module){
 const assert=require('node:assert/strict'),I=[[1,0,0],[0,1,0],[0,0,1]],f=(t,x,axes=I)=>({t,origin:[x,0,0],axes});let n=0;
 const t=fn=>{fn();n++};
 t(()=>assert.equal(audit([f(0,0),f(.1,1)]).passed,true));
 t(()=>assert.equal(audit([f(0,0),f(.1,200)]).passed,false));
 t(()=>assert.throws(()=>audit([f(0,0),f(0,1)]),/time order/));
 t(()=>assert.throws(()=>audit([f(0,0),f(.1,1,[[-1,0,0],[0,1,0],[0,0,1]])]),/reflected/));
 t(()=>assert.throws(()=>audit([f(0,0),f(.1,1,[[2,0,0],[0,1,0],[0,0,1]])]),/nonrigid/));
 t(()=>assert.throws(()=>audit([f(0,0),f(.1,NaN)]),/invalid frame/));
 const R=[[0,1,0],[-1,0,0],[0,0,1]];
 t(()=>assert.equal(audit([f(0,0),f(.1,0,R)],{linear:1000,angular:10}).passed,false));
 t(()=>assert.equal(audit([f(0,0),f(.1,0,R)],{linear:1000,angular:20}).passed,true));
 console.log(JSON.stringify({tests:n,passed:true,scope:'synthetic FK only'}));
}