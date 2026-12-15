'use strict';
// Research only. Hashes establish byte integrity, not capture authenticity.
const crypto=require('node:crypto');
function canonicalFrame(f){
 if(!f||!Number.isFinite(f.t)||!Array.isArray(f.origin)||f.origin.length!==3||!f.origin.every(Number.isFinite)||!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)))throw Error('invalid frame');
 return JSON.stringify({t:f.t,origin:f.origin,axes:f.axes});
}
function hashFrames(frames){
 if(!Array.isArray(frames)||frames.length<2)throw Error('insufficient frames');
 return frames.map(f=>crypto.createHash('sha256').update(Buffer.from(canonicalFrame(f),'utf8')).digest('hex'));
}
function verifyFrames(frames,expected){
 if(!Array.isArray(expected)||expected.length!==frames.length||!expected.every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)))return {hashesMatch:false,liveRendererValidated:false,practicalPass:false};
 const actual=hashFrames(frames);
 return {hashesMatch:actual.every((h,i)=>crypto.timingSafeEqual(Buffer.from(h,'hex'),Buffer.from(expected[i],'hex'))),liveRendererValidated:false,practicalPass:false};
}
module.exports={canonicalFrame,hashFrames,verifyFrames};
if(require.main===module){
 const assert=require('node:assert/strict');const I=[[1,0,0],[0,1,0],[0,0,1]],f=t=>({t,origin:[0,0,0],axes:I}),frames=[f(0),f(.1)];let n=0;
 const check=fn=>{fn();n++};
 check(()=>assert.equal(hashFrames(frames).length,2));
 check(()=>assert.equal(verifyFrames(frames,hashFrames(frames)).hashesMatch,true));
 check(()=>assert.equal(verifyFrames([f(0),{...f(.1),origin:[1,0,0]}],hashFrames(frames)).hashesMatch,false));
 check(()=>assert.equal(verifyFrames(frames,['a'.repeat(64)]).hashesMatch,false));
 check(()=>assert.throws(()=>hashFrames([f(0)]),/insufficient/));
 check(()=>assert.throws(()=>hashFrames([f(0),{...f(.1),origin:[NaN,0,0]}]),/invalid/));
 check(()=>assert.equal(verifyFrames(frames,hashFrames(frames)).practicalPass,false));
 console.log(JSON.stringify({stage:'v013',passed:n,total:7,scope:'synthetic only',liveRendererValidated:false}));
}