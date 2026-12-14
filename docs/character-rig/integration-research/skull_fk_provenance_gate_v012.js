'use strict';
// Research-only: provenance evidence gate. No synthetic label can prove live capture.
function auditProvenance(record, evidence) {
 const reasons=[];
 if(!record||record.schema!=='valdia.skull-fk.record.v1') reasons.push('schema');
 if(!record||!Array.isArray(record.frames)||record.frames.length<2) reasons.push('frames');
 if(!evidence||evidence.kind!=='renderer-frame-capture'||evidence.renderer!=='U4'||typeof evidence.sourceCommit!=='string'||!/^[0-9a-f]{40}$/.test(evidence.sourceCommit)) reasons.push('capture-evidence');
 if(!evidence||!Array.isArray(evidence.frameHashes)||!record||!Array.isArray(record.frames)||evidence.frameHashes.length!==record.frames.length||!evidence.frameHashes.every(h=>typeof h==='string'&&/^[0-9a-f]{64}$/.test(h))) reasons.push('frame-hashes');
 // Even with valid metadata, hashes must be recomputed from actual bytes and source runtime independently.
 return {metadataValid:reasons.length===0,reasons,liveRendererValidated:false,hashesIndependentlyVerified:false,visualValidated:false,practicalPass:false};
}
module.exports={auditProvenance};
if(require.main===module){
 const assert=require('node:assert/strict');
 const f=t=>({t,origin:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]});
 const r={schema:'valdia.skull-fk.record.v1',source:'U4-live-capture',frames:[f(0),f(.1)]};
 const e={kind:'renderer-frame-capture',renderer:'U4',sourceCommit:'a'.repeat(40),frameHashes:['b'.repeat(64),'c'.repeat(64)]};
 let n=0;const check=fn=>{fn();n++};
 check(()=>assert.equal(auditProvenance(r,e).metadataValid,true));
 check(()=>assert.equal(auditProvenance(r,e).practicalPass,false));
 check(()=>assert.equal(auditProvenance(r,null).metadataValid,false));
 check(()=>assert.equal(auditProvenance(r,{...e,sourceCommit:'fake'}).metadataValid,false));
 check(()=>assert.equal(auditProvenance(r,{...e,frameHashes:['b'.repeat(64)]}).metadataValid,false));
 check(()=>assert.equal(auditProvenance({...r,frames:[f(0)]},e).metadataValid,false));
 console.log(JSON.stringify({stage:'v012',passed:n,total:6,scope:'synthetic metadata only',liveRendererValidated:false}));
}