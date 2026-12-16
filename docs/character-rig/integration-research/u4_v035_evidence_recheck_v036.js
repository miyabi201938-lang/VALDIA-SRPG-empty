'use strict';
// v036 research-only: independently validate v035 evidence, without claiming dynamic hair.
// Run: node docs/character-rig/integration-research/u4_v035_evidence_recheck_v036.js
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function inspect(a){
 assert.equal(a.stage,'v035');assert.equal(a.practicalPass,false);
 assert.equal(a.realSourceSampledFrames,3);assert.equal(a.actualFaceFrames,3);assert.equal(a.actualHairFrames,3);
 assert.deepEqual(a.modes,['stand','walk','run']);
 assert.equal(a.localCentroids.face.length,3);assert.equal(a.localCentroids.hair.length,3);
 const d=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
 const result={};
 for(const part of ['face','hair']){
  const v=a.localCentroids[part];for(const p of v)assert(p.length===3&&p.every(Number.isFinite));
  const max=Math.max(...v.map(p=>d(p,v[0])));
  assert(Math.abs(max-a.maxLocalDrift[part])<1e-10,'drift inconsistent');
  result[part]={recomputedMaxDrift:max,rigidNumericalCheck:max<a.engineeringTolerance};
 }
 assert.equal(a.dynamicHairVerified,false);assert.equal(a.visualFrames,0);
 assert.equal(a.originalArtCompared,false);
 return {stage:'v036',source:'v035 committed audit; not new actual frames',checks:result,
  actualFramesNew:0,dynamicHairVerified:false,continuousPhaseVerified:false,
  visualVerified:false,practicalPass:false,
  note:'Centroid invariance of static mesh is not evidence of hair dynamics or silhouette fidelity.'};
}
function selfTest(){
 const fixture={stage:'v035',practicalPass:false,realSourceSampledFrames:3,actualFaceFrames:3,actualHairFrames:3,
 modes:['stand','walk','run'],localCentroids:{face:[[0,0,0],[0,0,0],[0,0,0]],hair:[[1,2,3],[1,2,3],[1,2,3]]},
 maxLocalDrift:{face:0,hair:0},engineeringTolerance:1e-8,dynamicHairVerified:false,visualFrames:0,originalArtCompared:false};
 assert.equal(inspect(fixture).practicalPass,false);
 for(const mutate of [a=>a.dynamicHairVerified=true,a=>a.localCentroids.hair[1]=[NaN,2,3],a=>a.realSourceSampledFrames=0,a=>a.maxLocalDrift.face=1]){
  const a=structuredClone(fixture);mutate(a);assert.throws(()=>inspect(a));
 }
 return {syntheticRegressionPassed:5};
}
if(require.main===module){
 const audit=JSON.parse(fs.readFileSync(path.join(__dirname,'u4_real_frame_anchor_sampling_audit_v035.json'),'utf8'));
 console.log(JSON.stringify({selfTest:selfTest(),audit:inspect(audit)},null,2));
}
module.exports={inspect,selfTest};
