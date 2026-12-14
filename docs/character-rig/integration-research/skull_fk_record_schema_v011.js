'use strict';
// Research-only validation of recorded FK JSON; synthetic limits are NOT anatomy measurements.
const assert=require('node:assert/strict');
function validate(record){
 if(!record||record.schema!=='valdia.skull-fk.record.v1'||record.source!=='U4-live-capture') throw Error('invalid provenance');
 if(!Array.isArray(record.frames)||record.frames.length<2) throw Error('insufficient frames');
 let prev=-Infinity;
 for(const [i,f] of record.frames.entries()){
  if(!Number.isFinite(f.t)||f.t<=prev)throw Error('invalid time '+i);
  if(!Array.isArray(f.origin)||f.origin.length!==3||!f.origin.every(Number.isFinite))throw Error('invalid origin '+i);
  if(!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)))throw Error('invalid axes '+i);
  prev=f.t;
 }
 return {schemaValid:true,frames:record.frames.length,provenanceClaimOnly:true,liveRendererValidated:false,visualValidated:false};
}
module.exports={validate};
if(require.main===module){
 const I=[[1,0,0],[0,1,0],[0,0,1]],f=t=>({t,origin:[0,0,0],axes:I}),r={schema:'valdia.skull-fk.record.v1',source:'U4-live-capture',frames:[f(0),f(.1)]};
 let passed=0;const check=fn=>{fn();passed++};
 check(()=>assert.equal(validate(r).frames,2));
 check(()=>assert.throws(()=>validate({...r,source:'synthetic'}),/provenance/));
 check(()=>assert.throws(()=>validate({...r,frames:[f(0)]}),/insufficient/));
 check(()=>assert.throws(()=>validate({...r,frames:[f(0),f(0)]}),/time/));
 check(()=>assert.throws(()=>validate({...r,frames:[f(0),{...f(.1),origin:[NaN,0,0]}]}),/origin/));
 check(()=>assert.throws(()=>validate({...r,frames:[f(0),{...f(.1),axes:[[1,0,0],[0,1,0],[Infinity,0,1]]}]}),/axes/));
 console.log(JSON.stringify({stage:'v011',passed,total:6,scope:'synthetic schema only'}));
}