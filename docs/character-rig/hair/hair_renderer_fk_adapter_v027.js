'use strict';
// v027: read-only adapter for sprite-engine-bridge-v020.html transform() F[node].apply.
// cape39 uses thoracic.T6 as its parent, not a cape skeleton node.
const mapping=Object.freeze({skull:'skull',neck:'cervical.C7',leftShoulder:'humerus.L',rightShoulder:'humerus.R',cape:'thoracic.T6'});
const finite=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function extractRendererFK(F,time){
 if(!F||!Number.isFinite(time))throw Error('invalid frame');
 const nodes={};
 for(const name of Object.values(mapping)){
  if(typeof F[name]?.apply!=='function')throw Error('missing FK '+name);
  const p=F[name].apply([0,0,0]),ex=F[name].apply([1,0,0]),ey=F[name].apply([0,1,0]),ez=F[name].apply([0,0,1]);
  if(![p,ex,ey,ez].every(finite))throw Error('nonfinite FK '+name);
  const cols=[ex,ey,ez].map(q=>q.map((v,i)=>v-p[i]));
  const R=[0,1,2].map(i=>cols.map(c=>c[i]));
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const d=cols[i].reduce((s,v,k)=>s+v*cols[j][k],0);
   if(Math.abs(d-(i===j?1:0))>1e-5)throw Error('nonrigid FK '+name);
  }
  const det=cols[0][0]*(cols[1][1]*cols[2][2]-cols[1][2]*cols[2][1])-cols[0][1]*(cols[1][0]*cols[2][2]-cols[1][2]*cols[2][0])+cols[0][2]*(cols[1][0]*cols[2][1]-cols[1][1]*cols[2][0]);
  if(Math.abs(det-1)>1e-5)throw Error('reflected FK '+name);
  nodes[name]={translation:p,rotation:R};
 }
 return {time,nodes,mapping:{...mapping},note:'cape uses thoracic.T6 parent only; cape cloth vertices must be sampled separately'};
}
module.exports={mapping,extractRendererFK};
