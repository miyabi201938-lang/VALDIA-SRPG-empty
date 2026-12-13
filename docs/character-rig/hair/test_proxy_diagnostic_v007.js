'use strict';const assert=require('node:assert/strict');const {classify,closest}=require('./hair_proxy_diagnostic_v007');const {safePonytail}=require('./hair_safe_route_v006');const {audit}=require('./hair_collision_v005');
const model=safePonytail(),r=classify(model),baseline=audit(model);
assert.equal(r.guideCount,48);assert.equal(r.penetrating,baseline.neckHits);assert.equal(r.fixedRootOverlaps,12);assert.equal(r.firstSegmentHits,12);assert.equal(r.nonRootSegmentHits,2);
assert.equal(r.rows.filter(x=>x.rootOverlap).length,12);assert.equal(r.fixedRootIds.length,12);
assert.equal(r.minRootClearance,-27.135681687284787);assert.equal(r.visualApproved,false);
assert.throws(()=>classify(model,{neckRadius:-1}),/invalid/);assert.throws(()=>closest([0,0,0],[0,0,0],[0,0,0]),/degenerate/);
console.log(JSON.stringify({pass:true,guideCount:r.guideCount,penetrating:r.penetrating,fixedRootOverlaps:r.fixedRootOverlaps,firstSegmentHits:r.firstSegmentHits,nonRootSegmentHits:r.nonRootSegmentHits}));