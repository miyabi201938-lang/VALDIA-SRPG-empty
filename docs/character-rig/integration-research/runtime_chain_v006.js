'use strict';
// Research-only: compose actual renderer-result FK capture with existing temporal gates.
const {captureSkullFrame}=require('./renderer_skull_runtime_bridge_v003');
const {inspect}=require('./attachment_temporal_v005');
const {audit}=require('./skull_temporal_audit_v004');
function evaluate(samples,anchors,limits={linear:1000,angular:20}){
 if(!Array.isArray(samples)||samples.length<2)throw Error('at least two samples required');
 const frames=samples.map(s=>({t:s.t,...captureSkullFrame(s.renderer)}));
 const rigid=inspect(frames,anchors),motion=audit(frames,limits);
 return {pass:rigid.pass&&motion.passed,rigid,motion,source:'caller-supplied renderer FK samples',measuredAnatomy:false};
}
module.exports={evaluate};
if(require.main===module){
 const assert=require('node:assert/strict');let n=0,check=f=>{f();n++};
 const sample=(t,tx,angle=0)=>({t,renderer:{F:{skull:{apply:([x,y,z])=>[tx+Math.cos(angle)*x-Math.sin(angle)*y,Math.sin(angle)*x+Math.cos(angle)*y,z]}}}});
 const anchors=[[0,0,0],[1,2,0],[-2,0,1]];
 check(()=>assert.equal(evaluate([sample(0,0),sample(.1,1)],anchors).pass,true));
 check(()=>assert.equal(evaluate([sample(0,0),sample(.1,0,Math.PI/2)],anchors,{linear:1000,angular:10}).pass,false));
 check(()=>assert.equal(evaluate([sample(0,0),sample(.1,0,Math.PI/2)],anchors,{linear:1000,angular:20}).pass,true));
 check(()=>assert.equal(evaluate([sample(0,0),sample(.1,200)],anchors).pass,false));
 check(()=>assert.throws(()=>evaluate([sample(0,0),sample(0,1)],anchors),/time order|invalid frame/));
 check(()=>assert.throws(()=>evaluate([sample(0,0)],anchors),/at least two/));
 check(()=>assert.throws(()=>evaluate([sample(0,0),{t:.1,renderer:{}}],anchors),/missing renderer skull/));
 check(()=>assert.throws(()=>evaluate([sample(0,0),sample(.1,1)],[[0,0,0]]),/invalid input/));
 console.log(JSON.stringify({stage:'v006',passed:n,total:8,scope:'synthetic FK; live renderer and visual validation outstanding'}));
}