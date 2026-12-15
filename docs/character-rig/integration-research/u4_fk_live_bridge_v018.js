'use strict';
// Research-only bridge. Inject actual U4 engine and U1 frame adapter; no renderer authenticity assertion.
const {captureU4}=require('./u4_fk_capture_adapter_v017.js');
function captureFromU4(body,makeHeadFrame,settings){
 if(!body||typeof body.sampleFK!=='function'||!body.N||!Number.isFinite(body.headCenter?.[0])||!(body.bodyRadius>0))throw Error('actual U4 body engine contract required');
 if(typeof makeHeadFrame!=='function')throw Error('U1 frame adapter required');
 const {mode='walk',phases=[0,.25,.5,.75,1],rendererCommit,faceCenter=[0,-.06,.015],faceRadius=.35}=settings||{};
 if(!['stand','ready','injured','walk','run'].includes(mode))throw Error('unknown mode');
 const record=captureU4(phase=>{
  const z=body.sampleFK(phase,mode);
  if(!z||!z.F||!z.F.skull||typeof z.F.skull.apply!=='function')throw Error('missing real skull FK');
  const a=makeHeadFrame({frames:z.F,nodes:body.N,headCenter:body.headCenter,bodyRadius:body.bodyRadius,faceCenter,faceRadius});
  return {origin:a.origin,axes:a.axes};
 },phases,{rendererCommit});
 record.captureMode=mode;
 record.evidence.rendererConnection='CALLER_SUPPLIED_NOT_ATTESTED';
 record.evidence.practicalPass=false;
 return record;
}
module.exports={captureFromU4};
if(require.main===module){
 const assert=require('node:assert/strict'),I=[[1,0,0],[0,1,0],[0,0,1]];
 const body={N:{},headCenter:[0,0,0],bodyRadius:1,sampleFK:t=>({F:{skull:{apply:p=>p.map((x,i)=>x+(i===0?t:0))}}})};
 const adapter=({frames})=>({origin:frames.skull.apply([0,0,0]),axes:I});
 const tests=[
 ['synthetic bridge 5 frames',()=>assert.equal(captureFromU4(body,adapter,{rendererCommit:'synthetic'}).frames.length,5)],
 ['motion propagated',()=>assert.equal(captureFromU4(body,adapter,{rendererCommit:'synthetic'}).frames[2].origin[0],.5)],
 ['unknown mode rejected',()=>assert.throws(()=>captureFromU4(body,adapter,{mode:'fly',rendererCommit:'x'}),/mode/)],
 ['invalid U4 rejected',()=>assert.throws(()=>captureFromU4({},adapter,{rendererCommit:'x'}),/U4/)],
 ['missing FK rejected',()=>assert.throws(()=>captureFromU4({...body,sampleFK:()=>({F:{}})},adapter,{rendererCommit:'x'}),/skull/)],
 ['no practical certification',()=>assert.equal(captureFromU4(body,adapter,{rendererCommit:'synthetic'}).evidence.practicalPass,false)]
 ];for(const [n,f] of tests){f();console.log('PASS '+n)}
 console.log(JSON.stringify({stage:'v018',passed:tests.length,total:tests.length,realU4Frames:0,synthetic:true,practicalPass:false}));
}