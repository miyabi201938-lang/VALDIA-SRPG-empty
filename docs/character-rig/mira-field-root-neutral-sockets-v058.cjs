/* Mira field production v058 — root-neutral projection of real FK sockets.
 * Independent production adapter; no original art, no game or shared engine edits.
 * Project wrist after removing the current pelvis world translation, then restoring
 * the rest pelvis world position BEFORE projection. This avoids subtracting 2D
 * projected positions (which is not equivalent under perspective).
 * Usage: const {captureNeutral}=require('./mira-field-root-neutral-sockets-v058.cjs');
 */
'use strict';
const finite3=a=>Array.isArray(a)&&a.length>=3&&a.slice(0,3).every(Number.isFinite);
function captureNeutral(fieldPose,fieldProject,nodes,t,mode,side='R'){
 if(typeof fieldPose!=='function'||typeof fieldProject!=='function'||!['L','R'].includes(side))throw Error('invalid rig input');
 const rest=fieldPose(0,'stand'),cur=fieldPose(t,mode);
 const handId='wrist.'+side;
 function world(p,id){
  const f=p?.z?.r?.F?.[id],pivot=nodes?.[id]?.pivot;
  if(typeof f?.apply!=='function'||!finite3(pivot))throw Error('missing FK '+id);
  const v=f.apply(pivot);
  if(!finite3(v))throw Error('nonfinite world '+id);
  return v;
 }
 const p0=world(rest,'pelvis'),p1=world(cur,'pelvis');
 const h0=world(rest,handId),h1=world(cur,handId);
 const hNeutral=h1.map((v,i)=>v-p1[i]+p0[i]);
 const projection=v=>{const r=fieldProject(v);if(!Array.isArray(r)||r.length<2||!r.slice(0,2).every(Number.isFinite))throw Error('invalid projection');return r.slice(0,2)};
 const handRest=projection(h0),handNow=projection(hNeutral),pelvisRest=projection(p0);
 return {pose:mode,phase:t,hand:{rest:handRest,neutral:handNow,delta:handNow.map((v,i)=>v-handRest[i])},
 sheath:{rest:pelvisRest,neutral:pelvisRest.slice(),delta:[0,0]},
 worldRootTranslation:p1.map((v,i)=>v-p0[i]),
 provenance:{rig:'real fieldPose FK',camera:'existing fieldProject; world root translation removed before projection',handContact:'wrist proxy; actual grip unmeasured',sourcePixelsVerified:false,artApproved:false}};
}
if(require.main===module){
 const assert=require('node:assert/strict');
 const nodes={pelvis:{pivot:[0,0,0]},'wrist.R':{pivot:[2,1,0]}};
 const pose=(t,mode)=>({z:{r:{F:{
  pelvis:{apply:v=>v.map((x,i)=>x+(mode==='stand'?0:[10,0,5][i]))},
  'wrist.R':{apply:v=>v.map((x,i)=>x+(mode==='stand'?0:[10,0,5][i]))}
 }}}});
 const perspective=v=>[v[0]/(1+v[2]/100),v[1]/(1+v[2]/100)];
 const r=captureNeutral(pose,perspective,nodes,.625,'run');
 assert.deepEqual(r.hand.delta,[0,0]);assert.deepEqual(r.sheath.delta,[0,0]);
 assert.deepEqual(r.worldRootTranslation,[10,0,5]);assert.equal(r.provenance.artApproved,false);
 assert.throws(()=>captureNeutral(pose,perspective,nodes,.625,'run','X'));
 console.log('v058 synthetic perspective root-neutral contract PASS (5); real field rig and art NOT executed');
}
module.exports={captureNeutral};
