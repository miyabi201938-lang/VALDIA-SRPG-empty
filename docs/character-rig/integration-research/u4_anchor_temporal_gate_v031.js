'use strict';
// v031 research-only temporal provenance gate; NOT a tracking or art-approval test.
const assert=require('node:assert/strict');
function check(records,{minFrames=5,maxGap=0.1}={}){
 if(!Array.isArray(records)||records.length<minFrames)return {pass:false,reason:'insufficient frames'};
 let previous=-Infinity;
 for(let i=0;i<records.length;i++){
  const r=records[i];
  if(!Number.isFinite(r?.time)||r.time<=previous)return {pass:false,reason:'nonmonotonic timestamp',index:i};
  if(i&&r.time-previous>maxGap)return {pass:false,reason:'sampling gap',index:i};
  previous=r.time;
  if(!r.skull||!Array.isArray(r.skull.axes)||r.skull.axes.length!==3||!Array.isArray(r.skull.origin))return {pass:false,reason:'missing skull frame',index:i};
  for(const k of ['face','hair']){
   const a=r.anchors?.[k];
   if(a?.source!=='independent-render-geometry'||!Array.isArray(a.world)||a.world.length!==3||!a.world.every(Number.isFinite)||!a.provenanceId)return {pass:false,reason:'missing independent geometry provenance',part:k,index:i};
  }
 }
 return {pass:true,frames:records.length,scope:'temporal provenance only; NOT geometry tracking or art approval'};
}
function tests(){
 const rec=i=>({time:i/30,skull:{origin:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]},anchors:{face:{source:'independent-render-geometry',world:[0,1,0],provenanceId:'face-render'},hair:{source:'independent-render-geometry',world:[0,2,0],provenanceId:'hair-render'}}});
 const base=Array.from({length:5},(_,i)=>rec(i));
 assert.equal(check(base).pass,true);
 assert.equal(check(base.slice(0,4)).pass,false);
 const reversed=base.map(x=>structuredClone(x));reversed[3].time=reversed[2].time;assert.equal(check(reversed).pass,false);
 const gap=base.map(x=>structuredClone(x));gap[3].time+=1;assert.equal(check(gap).pass,false);
 const fake=base.map(x=>structuredClone(x));fake[2].anchors.hair.source='synthetic';assert.equal(check(fake).pass,false);
 const noId=base.map(x=>structuredClone(x));noId[2].anchors.face.provenanceId='';assert.equal(check(noId).pass,false);
 return {passed:6,total:6,synthetic:true};
}
if(require.main===module)console.log(JSON.stringify({stage:'v031',tests:tests(),realFrames:0,realTrackingPass:false,practicalPass:false},null,2));
module.exports={check,tests};
