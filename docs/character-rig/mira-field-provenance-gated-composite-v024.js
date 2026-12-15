/* Mira field production v024: provenance-gated RGBA layer connection.
 * Experimental only. No art is created and approval is never inferred.
 * Node.js; original PNG bytes must be supplied by the caller.
 */
'use strict';
const crypto=require('node:crypto');
const {composeBuffers}=require('./mira-field-layer-buffer-adapter-v023.js');
const HEX=/^[0-9a-f]{64}$/;
function composeVerifiedSources(sources,width,height){
 if(!Array.isArray(sources)||sources.length===0)throw Error('source layers required');
 const ids=new Set();
 const layers=sources.map(s=>{
  if(!s||typeof s.id!=='string'||!s.id||ids.has(s.id))throw Error('invalid or duplicate id');
  ids.add(s.id);
  if(!Buffer.isBuffer(s.originalPng)||s.originalPng.length<8||
     !s.originalPng.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))
    throw Error('actual PNG source bytes required');
  if(typeof s.expectedSha256!=='string'||!HEX.test(s.expectedSha256))
    throw Error('expected source SHA256 required');
  const actual=crypto.createHash('sha256').update(s.originalPng).digest('hex');
  if(actual!==s.expectedSha256)throw Error('source SHA256 mismatch: '+s.id);
  if(s.approvalStatus==='approved'&&!s.approvalEvidence)throw Error('approval evidence required');
  return {id:s.id,rgba:s.rgba,depth:s.depth};
 });
 const result=composeBuffers(layers,width,height);
 return {...result,sourceVerified:true,artApproved:false,
  provenance:sources.map(s=>({id:s.id,sha256:s.expectedSha256,
    approvalStatus:s.approvalStatus||'unapproved'}))};
}
module.exports={composeVerifiedSources};
