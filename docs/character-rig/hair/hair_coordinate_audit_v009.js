'use strict';
// Y-down skeleton vs Y-up v001 root hemisphere: diagnostic only.
const {roots}=require('./hair_root_v001');
const A=[0.7543170626368363,2.193797607421857,12.935532455444346],B=[-1.0133549690246593,105.33182373046884,1.8254074096679744];
function dist(p){const ab=B.map((x,i)=>x-A[i]),ap=p.map((x,i)=>x-A[i]),t=Math.max(0,Math.min(1,ap.reduce((s,x,i)=>s+x*ab[i],0)/ab.reduce((s,x)=>s+x*x,0)));return Math.hypot(...p.map((x,i)=>x-A[i]-t*ab[i]));}
function diagnose({radius=90,neckRadius=22}={}){if(!Number.isFinite(radius)||radius<=0||!Number.isFinite(neckRadius)||neckRadius<=0)throw Error('invalid radius');const r=roots().map(g=>{const p=g.root.map(x=>x*radius),q=p.map((x,i)=>i===1?-x:x);return {ring:Number(g.id[1]),oldY:p[1],newY:q[1],oldHit:dist(p)<neckRadius,newHit:dist(q)<neckRadius,radiusError:Math.abs(Math.hypot(...q)-radius)}});return {roots:r.length,originalInferior:r.filter(x=>x.oldY>0).length,candidateSuperior:r.filter(x=>x.newY<0).length,oldNeckRootHits:r.filter(x=>x.oldHit).length,candidateNeckRootHits:r.filter(x=>x.newHit).length,oldByRing:[0,1,2,3].map(i=>r.filter(x=>x.ring===i&&x.oldHit).length),newByRing:[0,1,2,3].map(i=>r.filter(x=>x.ring===i&&x.newHit).length),maxRadiusError:Math.max(...r.map(x=>x.radiusError)),measured:false,visualApproved:false};}
module.exports={diagnose};
