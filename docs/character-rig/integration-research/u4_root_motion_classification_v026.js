'use strict';
// v026 research-only: root-motion classification from v025 actual-source FK audit.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function analyze(a){
 const result={stage:'v026',source:'v025 actual U4 source-derived FK samples',displacements:{},checks:{},practicalPass:false};
 for(const mode of ['stand','walk','run']){
  const s=a.results[mode],delta=s.lastOrigin.map((v,i)=>v-s.firstOrigin[i]);
  assert.equal(delta.length,3);assert(delta.every(Number.isFinite));
  result.displacements[mode]={delta,norm:Math.hypot(...delta),unit:'provisional U4 engine unit'};
 }
 result.checks.standStationary=result.displacements.stand.norm<1e-8;
 result.checks.walkRootMotion=result.displacements.walk.norm>100;
 result.checks.runGreaterThanWalk=result.displacements.run.norm>result.displacements.walk.norm;
 assert(Object.values(result.checks).every(Boolean));
 result.warning='Gait endpoints contain root translation; compare face/hair in the same skull-local frame, not raw world endpoint positions.';
 result.unverified=['independent real U4 rerun','face/hair actual anchors','visual render','original-art comparison'];
 return result;
}
if(require.main===module){const a=JSON.parse(fs.readFileSync(path.join(__dirname,'u4_actual_source_sampling_audit_v025.json'),'utf8'));console.log(JSON.stringify(analyze(a),null,2));}
module.exports={analyze};
