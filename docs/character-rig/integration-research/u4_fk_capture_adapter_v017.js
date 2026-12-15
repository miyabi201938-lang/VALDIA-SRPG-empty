'use strict';
// Research-only adapter; sampler must be wired to actual U4 world-space skull FK.
const assert=require('node:assert/strict');
const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
function captureU4(sample,times,metadata){
 if(typeof sample!=='function')throw Error('U4 sampler required');
 if(!Array.isArray(times)||times.length<2||times.some((t,i)=>!Number.isFinite(t)||(i>0&&t<=times[i-1])))throw Error('invalid times');
 if(!metadata||typeof metadata.rendererCommit!=='string'||!metadata.rendererCommit.trim())throw Error('renderer commit required');
 const frames=times.map(t=>{
  const p=sample(t);
  if(!p||!finite3(p.origin)||!Array.isArray(p.axes)||p.axes.length!==3||!p.axes.every(finite3))throw Error('invalid sampled FK');
  return {t,origin:[...p.origin],axes:p.axes.map(a=>[...a])};
 });
 return {schema:'valdia.skull-fk.record.v1',source:'U4-live-capture',rendererCommit:metadata.rendererCommit,frames,
  evidence:{captureAuthenticity:'UNVERIFIED',rendererConnection:'CALLER_SUPPLIED_NOT_ATTESTED',originalArtReview:'NOT_RUN',practicalPass:false}};
}
module.exports={captureU4};
if(require.main===module){
 const I=[[1,0,0],[0,1,0],[0,0,1]],pose=t=>({origin:[t,0,0],axes:I});
 const tests=[
 ['synthetic adapter contract',()=>assert.equal(captureU4(pose,[0,.1],{rendererCommit:'synthetic-test'}).frames.length,2)],
 ['strict monotonic time',()=>assert.throws(()=>captureU4(pose,[0,0],{rendererCommit:'x'}),/times/)],
 ['invalid sampler rejected',()=>assert.throws(()=>captureU4(()=>({origin:[NaN,0,0],axes:I}),[0,1],{rendererCommit:'x'}),/sampled/)],
 ['missing provenance rejected',()=>assert.throws(()=>captureU4(pose,[0,1],{}),/commit/)],
 ['no authenticity claim',()=>assert.equal(captureU4(pose,[0,1],{rendererCommit:'x'}).evidence.practicalPass,false)],
 ['defensive snapshot',()=>{const p=pose(0),r=captureU4(()=>p,[0,1],{rendererCommit:'x'});p.axes[0][0]=5;assert.equal(r.frames[0].axes[0][0],1);}]
 ];for(const [name,fn] of tests){fn();console.log('PASS '+name);}
 console.log(JSON.stringify({stage:'v017',passed:tests.length,total:tests.length,scope:'synthetic adapter contract only',realU4Frames:0,practicalPass:false}));
}