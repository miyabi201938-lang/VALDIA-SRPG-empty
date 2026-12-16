'use strict';
// Research-only: inspect raw U4 triangle objects without inventing persistent vertex IDs.
// Coordinates are engine units, NOT anatomical measurements.
function inspectTriangles(triangles, label) {
  if (!Array.isArray(triangles) || !triangles.length) throw Error(label+': empty triangles');
  let explicitVertexIds=0, corners=0, kinds={};
  for (const q of triangles) {
    if (!q || !Array.isArray(q.v) || q.v.length!==3) throw Error(label+': nontriangle');
    if (!q.v.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))) throw Error(label+': invalid coordinates');
    kinds[String(q.kind??'unknown')]=(kinds[String(q.kind??'unknown')]||0)+1;
    if (Array.isArray(q.vertexIds) && q.vertexIds.length===3 && q.vertexIds.every(x=>typeof x==='string'&&x.length)) explicitVertexIds+=3;
    corners+=3;
  }
  return {label,triangles:triangles.length,corners,explicitVertexIds,stableCorrespondenceVerified:false,units:'engine-local (unmeasured)',kinds};
}
function runTests(){
 const tri={kind:'face',v:[[0,0,0],[1,0,0],[0,1,0]]};
 const good=inspectTriangles([tri],'face');
 if(good.corners!==3||good.explicitVertexIds!==0||good.stableCorrespondenceVerified!==false)throw Error('missing ID contract');
 const ids=inspectTriangles([{...tri,vertexIds:['a','b','c']}],'face');
 if(ids.explicitVertexIds!==3||ids.stableCorrespondenceVerified!==false)throw Error('ID is not proof of stability');
 for(const bad of [[{...tri,v:[[0,0,0]]}],[{...tri,v:[[0,0,0],[NaN,0,0],[0,1,0]]}],[]]){
   let rejected=false;try{inspectTriangles(bad,'bad')}catch(_){rejected=true}
   if(!rejected)throw Error('bad input accepted');
 }
 return {syntheticCasesPassed:5,realU4Frames:0,practicalPass:false};
}
if(require.main===module)console.log(JSON.stringify(runTests()));
module.exports={inspectTriangles,runTests};
