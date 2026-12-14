'use strict';
const assert=require('node:assert/strict');
const {correctedPonytail}=require('./hair_corrected_route_v010');
const {createTailDynamics}=require('./hair_tail_dynamics_v016');
const {projectVerifiedDynamicsPose}=require('./hair_pose_contract_v022');
const base=correctedPonytail(),dyn=createTailDynamics();
dyn.step(1/120,[100,20,50]);
const pose=dyn.pose(base),projected=projectVerifiedDynamicsPose(base,pose);
assert.equal(projected.guides.length,48);
assert.deepEqual(projected.guides[0].tail[0],base.guides[0].tail[0]);
function altered(fn){const p=structuredClone(pose);fn(p);assert.throws(()=>projectVerifiedDynamicsPose(base,p));}
altered(p=>p.guides[0].tail[1][0]+=0.01);
altered(p=>p.guides[0].root[0]+=0.01);
altered(p=>p.guides[0].id='wrong');
altered(p=>p.guides[0].tail.pop());
altered(p=>p.parent='neck');
altered(p=>p.offset[0]=NaN);
assert.throws(()=>projectVerifiedDynamicsPose(base,pose,{tolerance:-1}));
console.log(JSON.stringify({status:'PASS',guides:48,negativeCases:7,realModules:true,realFK:false,visual:false,collision:false}));
