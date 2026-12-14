'use strict';
// Research-only v009: couple spatial rigidity with temporal FK checks.
// All probes/thresholds are synthetic; this never mutates renderer state.
const {auditSpatial}=require('./skull_fk_spatial_gate_v008');
const {evaluate}=require('./runtime_chain_v006');
function auditSequence(samples,anchors,limits={linear:1000,angular:20},options={}){
 if(!Array.isArray(samples)||samples.length<2)throw Error('at least two samples required');
 const spatial=samples.map((s,i)=>({frame:i,t:s.t,...auditSpatial(s.renderer,options)}));
 const temporal=evaluate(samples,anchors,limits);
 return {pass:spatial.every(s=>s.pass)&&temporal.pass,spatial,temporal,
  measuredAnatomy:false,visualValidation:false,liveRendererValidated:false,
  source:'caller-supplied renderer FK samples'};
}
module.exports={auditSequence};
if(require.main===module){
 const assert=require('node:assert/strict');
 let passed=0;const test=fn=>{fn();passed++;};
 const sample=(t,tx,fn=([x,y,z])=>[tx+x,y,z])=>({t,renderer:{F:{skull:{apply:fn}}}});
 const anchors=[[0,0,0],[1,2,0],[-2,0,1]];
 test(()=>assert.equal(auditSequence([sample(0,0),sample(.1,1)],anchors).pass,true));
 test(()=>assert.equal(auditSequence([sample(0,0),sample(.1,200)],anchors).pass,false));
 test(()=>assert.equal(auditSequence([sample(0,0),sample(.1,1,([x,y,z])=>[1+x+0.2*x*y*(x-.37),y,z])],anchors).pass,false));
 test(()=>assert.throws(()=>auditSequence([sample(0,0)],anchors),/at least two/));
 test(()=>assert.throws(()=>auditSequence([sample(0,0),sample(0,1)],anchors),/time order|invalid frame/));
 test(()=>assert.throws(()=>auditSequence([sample(0,0),sample(.1,1,([x,y,z])=>[1-x,y,z])],anchors),/reflected/));
 console.log(JSON.stringify({stage:'v009',passed,total:6,scope:'synthetic only; not live renderer or visual validation'}));
}
