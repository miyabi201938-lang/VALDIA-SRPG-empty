/* v004: schematic short ponytail tie paths. Not measured, not approved artwork. */
'use strict';
const {roots}=require('./hair_root_v001');
const V=(a,b)=>a.map((x,i)=>x+b[i]),D=(a,b)=>a.map((x,i)=>x-b[i]),M=(a,k)=>a.map(x=>x*k),norm=a=>Math.hypot(...a);
const lerp=(a,b,t)=>V(M(a,1-t),M(b,t));
const finite=a=>a.every(Number.isFinite);
function ponytail({radius=90,center=[0,0,0],tie=[0,-18,-93],tailLength=43,steps=8,tailSteps=4,spread=7}={}){
 if(![radius,tailLength,steps,tailSteps,spread,...center,...tie].every(Number.isFinite)||radius<=0||tailLength<=0||!Number.isInteger(steps)||steps<2||!Number.isInteger(tailSteps)||tailSteps<2||center.length!==3||tie.length!==3||spread<0)throw Error('invalid provisional ponytail calibration');
 const rootSet=roots(),knot=V(center,tie),out=[];
 for(let i=0;i<rootSet.length;i++){
  const r=rootSet[i],start=V(center,M(r.root,radius)),theta=2*Math.PI*i/rootSet.length;
  // Each strand has its own small tie slot, with a continuous scalp-to-tie cubic.
  const slot=V(knot,[spread*Math.cos(theta),spread*.3*Math.sin(theta),0]);
  const up=V(start,M(r.direction,12)),lead=V(slot,[0,11,17]);
  const path=[];
  for(let j=0;j<=steps;j++){let t=j/steps,u=1-t;path.push(V(V(M(start,u*u*u),M(up,3*u*u*t)),V(M(lead,3*u*t*t),M(slot,t*t*t))))}
  const tail=[];for(let j=0;j<=tailSteps;j++){let t=j/tailSteps;tail.push(V(slot,[spread*.18*Math.sin(theta)*t,tailLength*t,tailLength*.3*t*t]))}
  out.push({id:r.id,root:start,tieSlot:slot,scalpToTie:path,tail});
 }
 return {parent:'skull',knot,guides:out,calibration:{radius,center,tie,tailLength,steps,tailSteps,spread,measured:false,visualApproved:false}};
}
function transformPonytail(model,skullFrame){
 if(!skullFrame||typeof skullFrame.apply!=='function')throw Error('skull frame required');
 const map=p=>skullFrame.apply(p);
 return {parent:'skull',knot:map(model.knot),guides:model.guides.map(g=>({...g,root:map(g.root),tieSlot:map(g.tieSlot),scalpToTie:g.scalpToTie.map(map),tail:g.tail.map(map)}))};
}
function inspect(model){
 let rootError=0,tieError=0,gap=0,bad=0,maxTieRadius=0;
 for(const g of model.guides){
  rootError=Math.max(rootError,norm(D(g.root,g.scalpToTie[0])));
  tieError=Math.max(tieError,norm(D(g.tieSlot,g.scalpToTie.at(-1))));
  gap=Math.max(gap,norm(D(g.scalpToTie.at(-1),g.tail[0])));
  maxTieRadius=Math.max(maxTieRadius,norm(D(g.tieSlot,model.knot)));
  if(![...g.scalpToTie,...g.tail].every(finite))bad++;
 }
 return {guides:model.guides.length,rootError,tieError,gap,bad,maxTieRadius};
}
module.exports={ponytail,transformPonytail,inspect};
