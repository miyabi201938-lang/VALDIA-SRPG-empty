'use strict';
const assert=require('node:assert/strict');
const {mapping,extractRendererFK}=require('./hair_renderer_fk_adapter_v027');
const {extractFKFrame}=require('./hair_fk_extract_v026');
let count=0;function test(fn){fn();count++}
const F=Object.fromEntries(Object.values(mapping).map(n=>[n,{apply:p=>p}]));
test(()=>assert.equal(Object.keys(extractRendererFK(F,0).nodes).length,5));
test(()=>assert.deepEqual(extractFKFrame(extractRendererFK(F,0),mapping).skullPose.rotation,[[1,0,0],[0,1,0],[0,0,1]]));
test(()=>{const a=extractRendererFK(F,1);assert.equal(a.time,1);assert.deepEqual(a.nodes.skull.translation,[0,0,0])});
test(()=>{const x={...F};delete x.skull;assert.throws(()=>extractRendererFK(x,0),/missing FK/)});
test(()=>{const x={...F,skull:{apply:p=>[p[0]*2,p[1],p[2]]}};assert.throws(()=>extractRendererFK(x,0),/nonrigid/)});
test(()=>{const x={...F,skull:{apply:p=>[-p[0],p[1],p[2]]}};assert.throws(()=>extractRendererFK(x,0),/reflected/)});
test(()=>assert.throws(()=>extractRendererFK(F,NaN),/invalid frame/));
test(()=>{const x={...F,skull:{apply:p=>[p[0]+3,p[1]-4,p[2]+5]}};assert.deepEqual(extractRendererFK(x,0).nodes.skull.translation,[3,-4,5])});
console.log(JSON.stringify({passed:count,total:8,kind:'synthetic FK only',realRendererExecuted:false}));
