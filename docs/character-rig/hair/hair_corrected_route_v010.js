'use strict';
const {roots}=require('./hair_root_v001');
const add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),norm=a=>Math.hypot(...a),unit=a=>mul(a,1/norm(a)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function correctedPonytail({radius=90,clearance=3,samples=64,tailLength=43}={}){
 if(![radius,clearance,samples,tailLength].every(Number.isFinite)||radius<=0||clearance<0||!Number.isInteger(samples)||samples<8||tailLength<=0)throw Error('invalid calibration');
 const knot=[0,-12,-(radius+clearance+19)],guides=[];
 for(const r of roots()){
  const root=[r.root[0]*radius,-r.root[1]*radius,r.root[2]*radius],theta=Math.atan2(root[0],-root[2]),slot=add(knot,[4*Math.cos(theta),2*Math.sin(theta),-3]);
  const a=unit(root),b=unit(slot),omega=Math.acos(Math.max(-1,Math.min(1,dot(a,b)))),path=[root];
  for(let j=1;j<samples;j++){const t=j/samples,d=omega<1e-9?a:unit(add(mul(a,Math.sin((1-t)*omega)),mul(b,Math.sin(t*omega))));path.push(mul(d,radius+clearance+4*Math.sin(Math.PI*t)+Math.max(0,norm(slot)-radius-clearance)*t))}
  path.push(slot);
  const tail=Array.from({length:5},(_,j)=>{const t=j/4;return add(slot,[0,tailLength*t,13*t*t])});
  guides.push({id:r.id,root,tieSlot:slot,scalpToTie:path,tail});
 }
 return {parent:'skull',knot,guides,calibration:{radius,clearance,samples,tailLength,measured:false,visualApproved:false,coordinate:'skull local +Y inferior'}};
}
module.exports={correctedPonytail};
