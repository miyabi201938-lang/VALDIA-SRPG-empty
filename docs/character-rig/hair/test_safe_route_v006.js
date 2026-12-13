'use strict';const assert=require('node:assert/strict');const {ponytail}=require('./hair_ponytail_v004');const {safePonytail}=require('./hair_safe_route_v006');const {audit}=require('./hair_collision_v005');
const before=audit(ponytail()),after=audit(safePonytail());
assert.equal(after.guideCount,48);assert.equal(after.headHits,0);assert(after.neckHits<before.neckHits);assert.equal(after.rootError,0);assert.equal(after.tieError,0);
assert.equal(after.proxies.measured,false);assert.equal(safePonytail().calibration.visualApproved,false);
assert.throws(()=>safePonytail({headRadius:-1}),/invalid/);
console.log(JSON.stringify({pass:true,before:{headHits:before.headHits,neckHits:before.neckHits},after:{headHits:after.headHits,neckHits:after.neckHits},limitations:'neck proxy overlaps some fixed roots; not visual-approved'}));