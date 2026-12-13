'use strict';
const assert=require('node:assert/strict');
const {evaluate}=require('./hair_region_mask_v012');
const base=evaluate(),all=[...base.accepted,...base.rejected];
assert.equal(all.length,48);
assert.equal(new Set(all.map(x=>x.id)).size,48);
assert.equal(base.measured,false);assert.equal(base.visualApproved,false);
assert.equal(base.whorl.appliedToGeometry,false);
for(const x of all){assert.ok(x.root[1]<0);assert.ok(Math.abs(Math.hypot(...x.root)-90)<1e-9)}
const restrictive=evaluate({frontal:0.05,temporal:0.05,nape:0.05});
assert.equal(restrictive.rejected.length,48);
assert.throws(()=>evaluate({radius:-1}));
assert.throws(()=>evaluate({whorlStrength:Infinity}));
assert.throws(()=>evaluate({nape:Math.PI}));
console.log(JSON.stringify({status:'PASS',accepted:base.accepted.length,rejected:base.rejected.length,zoneCounts:base.counts,restrictiveRejected:48,measured:false,visualApproved:false}));
