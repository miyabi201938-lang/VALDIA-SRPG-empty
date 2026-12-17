/* Mira production v057: pelvis-centered display transforms for diagnostic ONLY.
 * v054 projected FK deltas, no original art or camera/root attribution. */
'use strict';
const source=Object.freeze([
 {pose:'stand',hand:[0,0],pelvis:[0,0]},
 {pose:'ready',hand:[-15.859,25.1047],pelvis:[-7.7353,21.7919]},
 {pose:'walk',hand:[144.068,7.198],pelvis:[195.3497,-0.0903]},
 {pose:'run',hand:[1117.1269,-66.5539],pelvis:[970.1827,14.5613]}
]);
function analyze(samples){
 if(!Array.isArray(samples)||!samples.length)throw Error('missing samples');
 return samples.map(s=>{
  for(const k of ['hand','pelvis'])if(!Array.isArray(s[k])||s[k].length!==2||!s[k].every(Number.isFinite))throw Error('invalid '+k);
  return {pose:s.pose,originalHand:[...s.hand],originalPelvis:[...s.pelvis],
   pelvisCenteredHand:s.hand.map((v,i)=>+(v-s.pelvis[i]).toFixed(4)),
   pelvisCenteredSheath:[0,0],cameraOrRootCause:'unresolved',artApproved:false};
 });
}
const result=analyze(source);
if(require.main===module){
 const assert=require('node:assert/strict');
 assert.deepEqual(result.find(x=>x.pose==='run').pelvisCenteredHand,[146.9442,-81.1152]);
 assert.deepEqual(result.find(x=>x.pose==='walk').pelvisCenteredHand,[-51.2817,7.2883]);
 assert.deepEqual(result.find(x=>x.pose==='ready').pelvisCenteredHand,[-8.1237,3.3128]);
 assert.deepEqual(result[0].pelvisCenteredHand,[0,0]);
 assert.throws(()=>analyze([{pose:'bad',hand:[NaN,0],pelvis:[0,0]}]));
 assert.deepEqual(source[3].hand,[1117.1269,-66.5539]);
 console.log('v057 diagnostic tests PASS (6 assertions); real camera and art NOT tested');
 console.log(JSON.stringify(result,null,2));
}
module.exports={source,analyze,result};
