'use strict';
// Research-only; hashes are not proof of capture provenance.
const assert=require('node:assert/strict');
const {hashFrames,verifyFrames}=require('./fk_hash_v013.js');
const {auditRecorded}=require('./recorded_fk_gate_v010.js');
function audit(frames,expectedHashes,limits){
 const result={integrityPass:false,temporalPass:false,practicalPass:false,liveRendererValidated:false,visualValidated:false,measurement:'synthetic only'};
 try{result.integrityPass=verifyFrames(frames,expectedHashes).hashesMatch===true;}catch(e){result.integrityError=e.message;}
 try{const t=auditRecorded(frames,limits);result.temporalPass=t.pass===true;result.temporalMetrics={maxSpeed:t.maxSpeed,maxAngular:t.maxAngular,maxOrthogonal:t.maxOrthogonal};}catch(e){result.temporalError=e.message;}
 result.researchGatePass=result.integrityPass&&result.temporalPass;
 return result;
}
module.exports={audit};
if(require.main===module){
 const I=[[1,0,0],[0,1,0],[0,0,1]],f=(t,x=0,axes=I)=>({t,origin:[x,0,0],axes});
 const good=[f(0),f(.1,.1)],hashes=hashFrames(good),tests=[
 ['valid synthetic',()=>assert.equal(audit(good,hashes).researchGatePass,true)],
 ['mutation',()=>assert.equal(audit([f(0),f(.1,.2)],hashes).integrityPass,false)],
 ['reverse with matching hashes',()=>{const x=[f(.1),f(0)],a=audit(x,hashFrames(x));assert.equal(a.integrityPass,true);assert.equal(a.temporalPass,false);}],
 ['duplicate time with matching hashes',()=>{const x=[f(0),f(0)];assert.equal(audit(x,hashFrames(x)).researchGatePass,false);}],
 ['overspeed with matching hashes',()=>{const x=[f(0),f(.1,200)];assert.equal(audit(x,hashFrames(x)).temporalPass,false);}],
 ['reflection with matching hashes',()=>{const x=[f(0),f(.1,0,[[-1,0,0],[0,1,0],[0,0,1]])];assert.equal(audit(x,hashFrames(x)).temporalPass,false);}],
 ['malformed hash',()=>assert.equal(audit(good,['x','y']).integrityPass,false)],
 ['no practical certification',()=>assert.equal(audit(good,hashes).practicalPass,false)]
 ];for(const [name,fn] of tests){fn();console.log('PASS '+name);}
 console.log(JSON.stringify({stage:'v015',passed:tests.length,total:tests.length,scope:'synthetic only',practicalPass:false}));
}