'use strict';
// v037 research-only. Run in a checked-out main with Node.js.
// Distinguishes continuous phase capture from dynamic hair evidence.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const rig=path.resolve(__dirname,'..'),read=n=>fs.readFileSync(path.join(rig,n),'utf8');
const {capture}=require('./u4_real_mesh_anchor_bridge_v034.js');
const phases=[0,0.125,0.25,0.375,0.5,0.625,0.75,0.875,1];
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function analyze(samples){
 assert(samples.length>1);
 const result={};
 for(const part of ['face','hair']){
  const a=samples.map(s=>s.anchors[part].local);
  assert(a.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)));
  result[part]={maxCentroidDrift:Math.max(...a.map(v=>distance(v,a[0])))};
 }
 return {samples:samples.length,centroids:result,dynamicHairVerified:false,
  note:'Centroid motion alone cannot establish dynamic hair deformation; per-vertex temporal correspondence required.'};
}
function run(){
 const master=JSON.parse(read('mira-character-art-master-u2-v001.json'));
 assert.equal(master.approval,'test-only');assert.equal(master.export.formalAllowed,false);
 const load=new Function(read('unified-character-mesh-u4-v008.js')+';return loadSharedMeshEngines')();
 const frame=new Function(read('unified-head-frame-u1-v001.js')+';return createUnifiedHeadFrame')();
 const engines=load(read('sprite-engine-bridge-v020.html'),read('face-art-engine-v007.html'),master);
 const modes={};
 for(const mode of ['stand','walk','run']){
  const samples=[];
  for(const phase of phases){
   const pose=engines.body.sampleFK(phase,mode);
   const skull=frame({frames:pose.F,nodes:engines.body.N,headCenter:engines.body.headCenter,bodyRadius:engines.body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius});
   const captured=capture(engines,{r:{F:pose.F}},skull,phase,mode);
   const anchors={};
   for(const part of ['face','hair']){
    const a=captured.anchors[part];assert(a.vertexSamples>0);
    anchors[part]={local:skull.inverse(a.world),vertexSamples:a.vertexSamples};
   }
   samples.push({phase,anchors});
  }
  modes[mode]=analyze(samples);
 }
 return {stage:'v037',source:'actual U4 v008, U1, body v020, face v007, U2, bridge v034',
  modes,actualSourceFrames:phases.length*3,temporalCentroidCheck:true,
  dynamicHairVerified:false,perVertexCorrespondenceVerified:false,
  visualVerified:false,originalArtCompared:false,practicalPass:false,
  units:'U4 provisional engine units, not anatomical measurements'};
}
function selfTest(){
 const mk=(v)=>({anchors:{face:{local:[v,0,0]},hair:{local:[0,0,0]}}});
 assert.equal(analyze([mk(0),mk(0)]).centroids.face.maxCentroidDrift,0);
 assert(analyze([mk(0),mk(2)]).centroids.face.maxCentroidDrift===2);
 assert.throws(()=>analyze([mk(0)]));
 assert.throws(()=>analyze([mk(0),mk(NaN)]));
 assert.equal(analyze([mk(0),mk(1)]).dynamicHairVerified,false);
 return {syntheticTestsPassed:5};
}
if(require.main===module)console.log(JSON.stringify({selfTest:selfTest(),capture:run()},null,2));
module.exports={run,analyze,selfTest};
