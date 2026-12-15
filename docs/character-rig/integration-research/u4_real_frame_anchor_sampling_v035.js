'use strict';
// Research-only v035: actual U4 source geometry, skull FK and independent mesh anchors.
// Run from checked-out main: node docs/character-rig/integration-research/u4_real_frame_anchor_sampling_v035.js
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const rig=path.resolve(__dirname,'..'),read=n=>fs.readFileSync(path.join(rig,n),'utf8');
const {capture}=require('./u4_real_mesh_anchor_bridge_v034.js');
function run(){
 const master=JSON.parse(read('mira-character-art-master-u2-v001.json'));
 assert.equal(master.approval,'test-only');assert.equal(master.export.formalAllowed,false);
 const load=new Function(read('unified-character-mesh-u4-v008.js')+';return loadSharedMeshEngines')();
 const frame=new Function(read('unified-head-frame-u1-v001.js')+';return createUnifiedHeadFrame')();
 const engines=load(read('sprite-engine-bridge-v020.html'),read('face-art-engine-v007.html'),master);
 const samples=[],phase=.25;
 for(const mode of ['stand','walk','run']){
  const pose=engines.body.sampleFK(phase,mode);
  const skull=frame({frames:pose.F,nodes:engines.body.N,headCenter:engines.body.headCenter,bodyRadius:engines.body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius});
  // v034's z.r.F is a provenance guard; sampleFK actually returns pose.F.
  const captured=capture(engines,{r:{F:pose.F}},skull,phase,mode);
  const anchors={};
  for(const part of ['face','hair']){
   const a=captured.anchors[part];
   assert(a.vertexSamples>0&&a.world.every(Number.isFinite));
   const local=skull.inverse(a.world);
   assert(local.every(Number.isFinite));
   anchors[part]={world:a.world,local,triangleCount:a.triangleCount,vertexSamples:a.vertexSamples};
  }
  samples.push({mode,phase,anchors});
 }
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const localDrift={};
 for(const part of ['face','hair'])localDrift[part]=Math.max(...samples.map(s=>distance(s.anchors[part].local,samples[0].anchors[part].local)));
 // Tolerance is an engineering numerical check in provisional face units, NOT anatomy or art approval.
 assert(localDrift.face<1e-8&&localDrift.hair<1e-8);
 const result={stage:'v035',source:'actual U4 v008 + body v020 + face v007 + U1 + U2 + v034',samples,localDrift,realSourceSampledFrames:samples.length,actualFaceFrames:samples.length,actualHairFrames:samples.length,dynamicHairVerified:false,visualFrames:0,originalArtCompared:false,practicalPass:false,measurement:'engine provisional units, not human measurements'};
 console.log(JSON.stringify(result,null,2));return result;
}
if(require.main===module)run();
module.exports={run};
