'use strict';
// v027 research-only: fail-closed evidence gate for skull-local face/hair tracking.
// Does not alter renderer, original art, hair palette or any production asset.
const assert=require('node:assert/strict');
function evaluate(a){
 const modes=['stand','walk','run'], findings={};
 for(const mode of modes){
  const s=a?.results?.[mode];
  if(!s||s.frames<2||!Array.isArray(s.firstOrigin)||!Array.isArray(s.lastOrigin)||
     s.firstOrigin.length!==3||s.lastOrigin.length!==3||
     ![...s.firstOrigin,...s.lastOrigin].every(Number.isFinite))
   throw Error('invalid U4 FK evidence: '+mode);
  findings[mode]={frames:s.frames,rootDelta:s.lastOrigin.map((v,i)=>v-s.firstOrigin[i])};
 }
 const total=modes.reduce((n,m)=>n+findings[m].frames,0);
 // Root origins alone cannot establish skull-local attachment invariance.
 const anchors=a?.faceHairAnchors;
 const independent=Array.isArray(anchors)&&anchors.length>=2&&
  anchors.every(f=>['face','hair'].every(k=>Array.isArray(f[k]?.local)&&f[k].local.length===3&&f[k].local.every(Number.isFinite)));
 return {stage:'v027',fkSourceFrames:total,rootMotionObserved:true,
  actualFaceHairAnchorFrames:independent?anchors.length:0,
  attachmentVerified:false,visualVerified:false,originalArtVerified:false,
  practicalPass:false,reason:independent?'Anchor values provided but not independently validated against actual geometry':'FK origins do not include actual face/hair anchors',
  units:'provisional U4 engine units, not anatomical measurements',findings};
}
function tests(){
 const base={results:Object.fromEntries(['stand','walk','run'].map(m=>[m,{frames:5,firstOrigin:[0,0,0],lastOrigin:[0,0,m==='stand'?0:10]}]))};
 assert.equal(evaluate(base).fkSourceFrames,15);
 assert.equal(evaluate(base).actualFaceHairAnchorFrames,0);
 assert.equal(evaluate(base).practicalPass,false);
 assert.throws(()=>evaluate({results:{}}),/invalid U4/);
 assert.throws(()=>evaluate({results:{...base.results,run:{frames:5,firstOrigin:[0,NaN,0],lastOrigin:[0,0,1]}}}),/invalid U4/);
 assert.equal(evaluate({...base,faceHairAnchors:[{face:{local:[0,0,0]},hair:{local:[1,0,0]}},{face:{local:[0,0,0]},hair:{local:[1,0,0]}}]}).attachmentVerified,false);
 return {passed:6,total:6,synthetic:true,realAnchorFrames:0,practicalPass:false};
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path');
 const evidence=JSON.parse(fs.readFileSync(path.join(__dirname,'u4_actual_source_sampling_audit_v025.json'),'utf8'));
 console.log(JSON.stringify({tests:tests(),evaluation:evaluate(evidence)},null,2));
}
module.exports={evaluate,tests};
