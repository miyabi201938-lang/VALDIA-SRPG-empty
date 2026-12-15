'use strict';
// Research-only adapter. Input vertices MUST originate from independently emitted U4 face/hair meshes.
// This adapter does not claim that the current U4 renderer exposes those vertices.
const assert=require('node:assert/strict');
function anchorFromVertices(vertices, transform, provenanceId){
 if(!Array.isArray(vertices)||vertices.length<3||!provenanceId||typeof transform!=='function')throw Error('missing geometry or provenance');
 const pts=vertices.map(v=>{if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite))throw Error('invalid vertex');const w=transform(v);if(!Array.isArray(w)||w.length!==3||!w.every(Number.isFinite))throw Error('invalid transform');return w;});
 const world=[0,1,2].map(j=>pts.reduce((s,p)=>s+p[j],0)/pts.length);
 return {source:'independent-render-geometry',world,provenanceId,vertexCount:pts.length};
}
function test(){
 const v=[[0,0,0],[2,0,0],[0,2,0]],move=p=>[p[0]+10,p[1]-4,p[2]+3];
 const a=anchorFromVertices(v,move,'face-mesh:sample:0');
 assert.deepEqual(a.world,[10+2/3,-4+2/3,3]);
 assert.equal(a.vertexCount,3);
 assert.throws(()=>anchorFromVertices([],move,'face'));
 assert.throws(()=>anchorFromVertices(v,move,''));
 assert.throws(()=>anchorFromVertices([[0,0,0],[1,0,0],[NaN,0,0]],move,'face'));
 assert.throws(()=>anchorFromVertices(v,()=>[Infinity,0,0],'face'));
 return {passed:6,total:6,synthetic:true,realGeometryFrames:0,practicalPass:false};
}
if(require.main===module)console.log(JSON.stringify(test(),null,2));
module.exports={anchorFromVertices,test};
