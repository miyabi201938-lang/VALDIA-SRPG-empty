'use strict';
// Research-only gate. Matching labels do not prove persistent vertex identity.
function validatePair(a,b){
 if(!a||!b||!Number.isFinite(a.time)||!Number.isFinite(b.time)||a.time>=b.time)throw Error('invalid timestamps');
 if(!a.coordinateSpace||a.coordinateSpace!==b.coordinateSpace)throw Error('coordinate-space mismatch');
 if(!a.units||a.units!==b.units)throw Error('units mismatch');
 const inspect=f=>{
  if(!Array.isArray(f.triangles)||!f.triangles.length)throw Error('empty triangles');
  return f.triangles.map(t=>{
   if(!Array.isArray(t.v)||t.v.length!==3||!t.v.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))throw Error('invalid geometry');
   if(!Array.isArray(t.vertexIds)||t.vertexIds.length!==3||!t.vertexIds.every(id=>typeof id==='string'&&id.length))throw Error('missing IDs');
   return t.vertexIds.join('|');
  });
 };
 const x=inspect(a),y=inspect(b);
 if(x.length!==y.length||x.some((k,i)=>k!==y[i]))throw Error('triangle topology/order changed');
 return {triangleCount:x.length,topologyLabelsMatch:true,persistentIdentityVerified:false,realRendererVerified:false,practicalPass:false};
}
function tests(){
 const t={v:[[0,0,0],[1,0,0],[0,1,0]],vertexIds:['a','b','c']};
 const a={time:0,coordinateSpace:'head-local',units:'engine',triangles:[t]};
 const b={...a,time:1,triangles:[{...t,v:[[0,0,0],[1,0,0],[0,1.1,0]]}]};
 let passed=0;
 const reject=(x,y)=>{let failed=false;try{validatePair(x,y)}catch{failed=true}if(!failed)throw Error('failed to reject');passed++};
 validatePair(a,b);passed++;
 reject(a,{...b,time:0});reject(a,{...b,coordinateSpace:'world'});
 reject(a,{...b,units:'meters'});reject(a,{...b,triangles:[{...t,vertexIds:['a','c','b']}]});
 reject(a,{...b,triangles:[{...t,v:[[0,0,0],[Infinity,0,0],[0,1,0]]}]});
 reject(a,{...b,triangles:[{...t,vertexIds:undefined}]});
 return {syntheticCasesPassed:passed,realU4Frames:0,practicalPass:false};
}
if(require.main===module)console.log(JSON.stringify(tests()));
module.exports={validatePair,tests};
