'use strict';
// Research-only adapter: v059 structural guard runs before v057 temporal gate.
const {validateFrame}=require('./u4_vertex_identity_guard_v059.js');
const {validatePair}=require('./u4_two_frame_topology_gate_v057.js');
function validateGuardedPair(a,b){
  for(const frame of [a,b]){
    if(!frame || !Array.isArray(frame.triangles)) throw Error('missing triangles');
    validateFrame(frame.triangles.map(t=>{
      if(!t || !Array.isArray(t.v) || !Array.isArray(t.vertexIds) || t.v.length!==3 || t.vertexIds.length!==3) throw Error('malformed triangle');
      return t.vertexIds.map((id,i)=>({id,position:t.v[i]}));
    }));
  }
  return {...validatePair(a,b),structuralGuardPassed:true,persistentIdentityVerified:false,realRendererVerified:false,practicalPass:false};
}
module.exports={validateGuardedPair};
if(require.main===module){
 const assert=require('node:assert/strict');
 const tri=(ids=['a','b','c'],v=[[0,0,0],[1,0,0],[0,1,0]])=>({vertexIds:ids,v});
 const a={time:0,coordinateSpace:'head-local',units:'engine',triangles:[tri()]};
 const b={...a,time:1,triangles:[tri(['a','b','c'],[[0,0,0],[1,0,0],[0,1.2,0]])]};
 let passed=0;
 assert.equal(validateGuardedPair(a,b).practicalPass,false);passed++;
 const reject=(x,y)=>{assert.throws(()=>validateGuardedPair(x,y));passed++};
 reject({...a,triangles:[tri(['a','a','c'])]},b);
 reject({...a,triangles:[tri(),tri(['a','d','e'],[[9,0,0],[0,0,1],[1,1,1]])]},b);
 reject(a,{...b,coordinateSpace:'world'});
 reject(a,{...b,triangles:[tri(['a','c','b'])]});
 reject(a,{...b,time:0});
 console.log(JSON.stringify({syntheticCasesPassed:passed,realU4Frames:0,practicalPass:false}));
}
