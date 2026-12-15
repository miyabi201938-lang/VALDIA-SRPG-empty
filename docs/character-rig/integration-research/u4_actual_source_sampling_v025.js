'use strict';
// v025 research-only actual U4 source sampling; run from checked-out main with Node.js.
// This is not an independent visual or original-art approval.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const rig=path.resolve(__dirname,'..'),read=n=>fs.readFileSync(path.join(rig,n),'utf8');
function run(){
 const master=JSON.parse(read('mira-character-art-master-u2-v001.json'));
 assert.equal(master.approval,'test-only');assert.equal(master.export.formalAllowed,false);
 const frame=new Function(read('unified-head-frame-u1-v001.js')+';return createUnifiedHeadFrame')();
 const loader=new Function(read('unified-character-mesh-u4-v008.js')+';return loadSharedMeshEngines')();
 const engines=loader(read('sprite-engine-bridge-v020.html'),read('face-art-engine-v007.html'),master);
 const result={stage:'v025',source:'real-repository-U4-source-evaluation',modes:{},realSourceSampledFrames:0,visualFrames:0,originalArtCompared:false,practicalPass:false};
 for(const mode of ['stand','walk','run']){
  const samples=[];
  for(const t of [0,.25,.5,.75,1]){
   const pose=engines.body.sampleFK(t,mode);
   const h=frame({frames:pose.F,nodes:engines.body.N,headCenter:engines.body.headCenter,bodyRadius:engines.body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius});
   assert(h.origin.length===3&&h.origin.every(Number.isFinite));
   assert(h.axes.length===3&&h.axes.every(a=>a.length===3&&a.every(Number.isFinite)));
   samples.push({t,origin:h.origin,axes:h.axes});
  }
  assert.equal(samples.length,5);result.modes[mode]={frames:samples.length,start:samples[0].origin,end:samples[4].origin};
  result.realSourceSampledFrames+=samples.length;
 }
 console.log(JSON.stringify(result,null,2));return result;
}
if(require.main===module)run();
module.exports={run};
