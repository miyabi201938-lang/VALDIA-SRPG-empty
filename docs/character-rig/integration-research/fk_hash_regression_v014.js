'use strict';
// Research-only regression suite against the unchanged v013 implementation.
const assert=require('node:assert/strict');
const {hashFrames,verifyFrames}=require('./fk_hash_v013.js');
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const f=t=>({t,origin:[0,0,0],axes});
const original=[f(0),f(.1)];
const tests=[
 ['baseline integrity',()=>assert.equal(verifyFrames(original,hashFrames(original)).hashesMatch,true)],
 ['changed origin detected',()=>assert.equal(verifyFrames([f(0),{...f(.1),origin:[.001,0,0]}],hashFrames(original)).hashesMatch,false)],
 ['changed axes detected',()=>assert.equal(verifyFrames([f(0),{...f(.1),axes:[[0,1,0],[1,0,0],[0,0,1]]}],hashFrames(original)).hashesMatch,false)],
 ['expected length mismatch rejected',()=>assert.equal(verifyFrames(original,[hashFrames(original)[0]]).hashesMatch,false)],
 ['hash format rejected',()=>assert.equal(verifyFrames(original,['z'.repeat(64),'a'.repeat(64)]).hashesMatch,false)],
 ['nonfinite input rejected',()=>assert.throws(()=>hashFrames([f(0),{...f(.1),origin:[Infinity,0,0]}]),/invalid frame/)],
 ['no real-world certification',()=>assert.equal(verifyFrames(original,hashFrames(original)).practicalPass,false)],
 ['reversed timestamps are NOT caught by v013',()=>assert.equal(verifyFrames([f(.1),f(0)],hashFrames([f(.1),f(0)])).hashesMatch,true)],
 ['duplicate timestamps are NOT caught by v013',()=>assert.equal(verifyFrames([f(0),f(0)],hashFrames([f(0),f(0)])).hashesMatch,true)]
];
let passed=0;for(const [name,fn] of tests){fn();passed++;}
console.log(JSON.stringify({stage:'v014',passed,total:tests.length,scope:'synthetic only',observedLimitation:'v013 integrity hashes do not validate chronological order',practicalPass:false}));
