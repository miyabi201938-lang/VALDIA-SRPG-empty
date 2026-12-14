/* Run with: node mira-field-rigid-socket-test-v001.js */
const assert=require("node:assert/strict");
require("./mira-field-rigid-socket-v001.js");
const r=globalThis.MiraFieldRigidSocketV001;
const eq=(a,b)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-8),JSON.stringify([a,b]));
const a=r.socket({anchor:[4,4],angle:0},{anchor:[7,6],angle:Math.PI/2});
eq(r.transformPoint([6,4],a),[7,8]);
eq(r.sampleInverse(7,8,a),[6,4]);
const p=[[4,4],[6,4],[6,6],[4,6]],q=r.transformPolygon(p,a);
for(let i=0;i<p.length;i++)eq(r.sampleInverse(...q[i],a),p[i]);
const im={width:12,height:12,data:new Uint8ClampedArray(12*12*4)};
im.data.set([123,45,67,255],(4*12+6)*4);
const moved=r.renderNearest(im,a);
assert.deepEqual(Array.from(moved.data.slice((8*12+7)*4,(8*12+7)*4+4)),[123,45,67,255]);
const id=r.socket({anchor:[4,4],angle:0},{anchor:[4,4],angle:0});
assert.deepEqual(Array.from(r.renderNearest(im,id).data),Array.from(im.data));
assert.throws(()=>r.socket({anchor:[0,0],angle:0},{anchor:[1,1],angle:NaN}));
assert.throws(()=>r.transformPolygon([[0,0]],id));
console.log("7 rigid socket checks passed");
