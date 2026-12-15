'use strict';
// v028: audit evidence integrity; never infer attachment from skull origins.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function inspect(a){
 const out={stage:'v028',sourceFrameCount:0,independentAnchorFrames:0,skullTransformsAvailable:false,skullLocalTrackingVerified:false,practicalPass:false,modeDetails:{}};
 for(const mode of ['stand','walk','run']){
  const s=a?.results?.[mode];
  if(!s||!Number.isSafeInteger(s.frames)||s.frames<2)throw Error('invalid frame count: '+mode);
  for(const k of ['firstOrigin','lastOrigin'])if(!Array.isArray(s[k])||s[k].length!==3||!s[k].every(Number.isFinite))throw Error('invalid '+k+': '+mode);
  out.sourceFrameCount+=s.frames;
  const delta=s.lastOrigin.map((x,i)=>x-s.firstOrigin[i]);
  out.modeDetails[mode]={frames:s.frames,delta,deltaNorm:Math.hypot(...delta)};
 }
 out.reason='First/last skull origins do not provide per-frame orientation or independently sampled face/hair geometry anchors';
 return out;
}
function tests(){
 const base={results:Object.fromEntries(['stand','walk','run'].map(m=>[m,{frames:5,firstOrigin:[0,0,0],lastOrigin:[0,0,10]}]))};
 assert.equal(inspect(base).sourceFrameCount,15);
 assert.equal(inspect(base).practicalPass,false);
 assert.equal(inspect({...base,faceHairAnchors:[{face:{local:[0,0,0]},hair:{local:[0,0,0]}}]}).independentAnchorFrames,0);
 assert.throws(()=>inspect({results:{...base.results,walk:{...base.results.walk,frames:2.5}}}),/frame count/);
 assert.throws(()=>inspect({results:{...base.results,run:{...base.results.run,lastOrigin:[0,Infinity,0]}}}),/lastOrigin/);
 assert.throws(()=>inspect({results:{stand:base.results.stand}}),/frame count/);
 return {passed:6,total:6,synthetic:true};
}
if(require.main===module){const a=JSON.parse(fs.readFileSync(process.argv[2]||path.join(__dirname,'u4_actual_source_sampling_audit_v025.json'),'utf8'));console.log(JSON.stringify({tests:tests(),inspection:inspect(a)},null,2));}
module.exports={inspect,tests};
