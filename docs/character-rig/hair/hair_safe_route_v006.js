'use strict';
const {ponytail}=require('./hair_ponytail_v004');
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),len=a=>Math.hypot(...a),unit=a=>mul(a,1/len(a));
function safePonytail({headRadius=90,headClearance=3,neckClearance=2,neckRadius=34,neckA=[0,65,-10],neckB=[0,145,-10],samples=64}={}){
 if(![headRadius,headClearance,neckClearance,neckRadius,samples,...neckA,...neckB].every(Number.isFinite)||headClearance<0||neckClearance<0||headRadius<=0||neckRadius<=0||!Number.isInteger(samples)||samples<8)throw Error('invalid provisional clearance');
 const original=ponytail(),model={...original,guides:[]},sphereR=headRadius+headClearance;
 const capsulePoint=p=>{const ab=sub(neckB,neckA),t=Math.max(0,Math.min(1,sub(p,neckA).reduce((s,x,i)=>s+x*ab[i],0)/ab.reduce((s,x)=>s+x*x,0)));return add(neckA,mul(ab,t))};
 function push(p){let q=p.slice();for(let k=0;k<30;k++){let n=len(q);if(n<sphereR)q=mul(q,sphereR/Math.max(n,1e-9));let c=capsulePoint(q),v=sub(q,c),d=len(v);if(d<neckRadius+neckClearance)q=add(c,mul(d>1e-8?v:[0,0,-1],(neckRadius+neckClearance)/Math.max(d,1e-8)));}return q}
 const knot=push([0,-12,-(headRadius+headClearance+19)]);model.knot=knot;
 for(const g of original.guides){
  const start=g.root,theta=Math.atan2(start[0],-start[2]),slot=push(add(knot,[Math.cos(theta)*4,Math.sin(theta)*2,-3]));
  const path=[],a=unit(start),b=unit(slot),omega=Math.acos(Math.max(-1,Math.min(1,a.reduce((s,v,i)=>s+v*b[i],0))));
  for(let j=0;j<=samples;j++){const t=j/samples,direction=omega<1e-8?a:unit(add(mul(a,Math.sin((1-t)*omega)),mul(b,Math.sin(t*omega))));const radius=sphereR+4*Math.sin(Math.PI*t)+Math.max(0,len(slot)-sphereR)*t;path.push(push(mul(direction,radius)))}
  path[0]=start.slice();path[path.length-1]=slot.slice();path.splice(1,0,push(mul(unit(start),sphereR+2)));
  const tail=[slot];for(let j=1;j<=4;j++){const t=j/4;tail.push(push(add(slot,[0,43*t,13*t*t])))}
  model.guides.push({...g,tieSlot:slot,scalpToTie:path,tail});
 }
 model.calibration={...original.calibration,collisionRepair:'spherical guide with capsule projection',headClearance,neckClearance,samples,measured:false,visualApproved:false};
 return model;
}
module.exports={safePonytail};
