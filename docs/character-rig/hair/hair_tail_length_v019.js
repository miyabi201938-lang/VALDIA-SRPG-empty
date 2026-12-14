'use strict';
// Preserve segment lengths after v016's inertial tip displacement. Research only.
const finite=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function preserveTailLengths(points,offset){
 if(!Array.isArray(points)||points.length<2||!points.every(finite)||!finite(offset))throw Error('invalid tail');
 const lengths=points.slice(1).map((p,i)=>Math.hypot(...p.map((x,k)=>x-points[i][k])));
 if(lengths.some(l=>l<=1e-9))throw Error('degenerate segment');
 const last=points.length-1;
 const out=[points[0].slice()];
 for(let i=1;i<=last;i++){
  const t=i/last;
  const desired=points[i].map((x,k)=>x+offset[k]*t*t);
  const delta=desired.map((x,k)=>x-out[i-1][k]);
  const mag=Math.hypot(...delta);
  const fallback=points[i].map((x,k)=>x-points[i-1][k]);
  const direction=(mag>1e-9?delta:fallback).map(x=>x/(mag>1e-9?mag:lengths[i-1]));
  out.push(out[i-1].map((x,k)=>x+lengths[i-1]*direction[k]));
 }
 return out;
}
module.exports={preserveTailLengths};
