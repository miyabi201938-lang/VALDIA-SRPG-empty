'use strict';
// Research-only: skull FK is the single owner of face/hair anchors. All coordinates are synthetic.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function validateFrame(f){
 if(!f||!['skull','cervical.C7'].includes(f.parent)||!Array.isArray(f.origin)||f.origin.length!==3||!f.origin.every(finite)||!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(a=>Array.isArray(a)&&a.length===3&&a.every(finite)))throw Error('invalid frame');
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(Math.abs(dot(f.axes[i],f.axes[j])-(i===j?1:0))>1e-6)throw Error('non-orthogonal frame');
 const [a,b,c]=f.axes,cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 if(dot(cross,c)<1-1e-6)throw Error('reflected frame');
 return true;
}
function toWorld(f,p){validateFrame(f);if(!Array.isArray(p)||p.length!==3||!p.every(finite))throw Error('invalid point');return f.origin.map((v,i)=>v+f.axes.reduce((s,a,j)=>s+a[i]*p[j],0));}
function fromWorld(f,p){validateFrame(f);if(!Array.isArray(p)||p.length!==3||!p.every(finite))throw Error('invalid point');const d=p.map((v,i)=>v-f.origin[i]);return f.axes.map(a=>a.reduce((s,v,i)=>s+v*d[i],0));}
function sharedHeadSample(f,local){if(f.parent!=='skull')throw Error('head must attach to skull');return {face:toWorld(f,local),hair:toWorld(f,local),bone:toWorld(f,local)};}
module.exports={validateFrame,toWorld,fromWorld,sharedHeadSample};
