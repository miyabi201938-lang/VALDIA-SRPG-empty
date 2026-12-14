'use strict';const assert=require('node:assert/strict');const {closestSegments,capsuleClearance}=require('./hair_capsule_clearance_v023');const H={a:[0,0,0],b:[2,0,0],radius:.1};let checks=0;function check(f){f();checks++;}
check(()=>assert.equal(closestSegments([0,0,0],[2,0,0],[1,-1,0],[1,1,0]).distance,0));
check(()=>assert.equal(capsuleClearance(H,{a:[0,1,0],b:[2,1,0],radius:.2}).collision,false));
check(()=>assert.equal(capsuleClearance(H,{a:[0,.2,0],b:[2,.2,0],radius:.2}).collision,true));
check(()=>assert.equal(closestSegments([0,0,0],[1,0,0],[2,0,0],[3,0,0]).distance,1));
check(()=>assert.equal(closestSegments([0,0,0],[1,0,0],[0,0,1],[1,0,1]).distance,1));
check(()=>assert.throws(()=>closestSegments([0,0,0],[0,0,0],[1,0,0],[2,0,0])));
check(()=>assert.throws(()=>capsuleClearance({...H,radius:-1},{a:[0,1,0],b:[2,1,0],radius:0})));
check(()=>assert.throws(()=>closestSegments([NaN,0,0],[1,0,0],[0,1,0],[1,1,0])));
console.log(JSON.stringify({status:'PASS',checks,model:'synthetic only',visual:'not tested'}));