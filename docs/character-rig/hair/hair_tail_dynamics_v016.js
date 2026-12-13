'use strict';
// Research prototype: skull-local short ponytail, +Y inferior. All constants are hypothetical.
const {correctedPonytail}=require('./hair_corrected_route_v010');
const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function createTailDynamics({frequency=3.5,damping=0.8,lag=0.018,maxOffset=12}={}){
 if(![frequency,damping,lag,maxOffset].every(Number.isFinite)||frequency<=0||damping<0||lag<0||maxOffset<=0)throw Error('invalid dynamics');
 let x=[0,0,0],v=[0,0,0];
 // fixed 1/120s substeps; caller supplies skull-local acceleration of the knot.
 function step(dt,acceleration=[0,0,0]){
  if(!Number.isFinite(dt)||dt<=0||dt>0.25||!finite(acceleration))throw Error('invalid step');
  const n=Math.ceil(dt*120),h=dt/n,w=2*Math.PI*frequency;
  for(let j=0;j<n;j++)for(let i=0;i<3;i++){
   const force=-w*w*x[i]-2*damping*w*v[i]-lag*acceleration[i];
   v[i]+=force*h;x[i]+=v[i]*h;
  }
  const m=Math.hypot(...x);
  if(m>maxOffset){const s=maxOffset/m;x=x.map(q=>q*s);v=v.map(q=>q*0.2)}
  return x.slice();
 }
 function pose(model=correctedPonytail()){
  if(!model||!Array.isArray(model.guides))throw Error('invalid model');
  return {parent:'skull',offset:x.slice(),guides:model.guides.map(g=>{
   const tail=g.tail.map((p,i)=>{const t=i/(g.tail.length-1);return p.map((q,k)=>q+x[k]*t*t)});
   return {id:g.id,root:g.root.slice(),tieSlot:g.tieSlot.slice(),scalpToTie:g.scalpToTie.map(p=>p.slice()),tail};
  })};
 }
 return {step,pose,reset(){x=[0,0,0];v=[0,0,0]},state(){return {offset:x.slice(),velocity:v.slice()}}};
}
module.exports={createTailDynamics};
