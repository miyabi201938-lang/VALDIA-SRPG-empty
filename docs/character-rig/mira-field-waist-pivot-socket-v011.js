/* Mira field production v011: pelvis-pivot anchored waist sockets.
 * Does not claim independent armor hinges, source pixels, or approved art.
 * Inputs are fixed-camera projections of the same actual FK pose.
 */
'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MiraWaistPivotSocketV011=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const finite2=(p,name)=>{if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('invalid '+name);return p;};
 const diff=(a,b)=>a.map((v,i)=>v-b[i]);
 const angle=(basis)=>{finite2(basis,'basis');if(Math.hypot(...basis)<1e-9)throw Error('degenerate basis');return Math.atan2(basis[1],basis[0]);};
 const rotate=(p,t)=>[Math.cos(t)*p[0]-Math.sin(t)*p[1],Math.sin(t)*p[0]+Math.cos(t)*p[1]];
 function capture(fieldPose,fieldProject,pelvisRestPivot,mode,t){
  if(typeof fieldPose!=='function'||typeof fieldProject!=='function')throw Error('FK/project functions required');
  if(!Array.isArray(pelvisRestPivot)||pelvisRestPivot.length!==3||!pelvisRestPivot.every(Number.isFinite))throw Error('rest pivot required');
  const pose=fieldPose(t,mode).z,rig=pose.r,F=rig.F.pelvis;
  const project=p=>finite2(fieldProject(p).slice(0,2),'projection');
  const pivotWorld=F.apply(pelvisRestPivot);
  const xWorld=F.apply([pelvisRestPivot[0]+1,pelvisRestPivot[1],pelvisRestPivot[2]]);
  const pivot=project(pivotWorld),x=project(xWorld);
  return {mode,t,root:project(rig.T),pivot,basis:diff(x,pivot)};
 }
 function connect(rest,pose,offsets,gain=1){
  if(!Number.isFinite(gain)||gain<=0)throw Error('invalid gain');
  for(const f of [rest,pose])for(const k of ['root','pivot','basis'])finite2(f[k],k);
  if(!Array.isArray(offsets)||offsets.length!==3)throw Error('three independent offsets required');
  const local=diff(diff(pose.pivot,pose.root),diff(rest.pivot,rest.root)).map(x=>x*gain);
  const theta=angle(pose.basis)-angle(rest.basis);
  return {pivotLocalDelta:local,sharedPelvisRotation:theta,hingesMeasured:false,sockets:offsets.map((p,i)=>{
   finite2(p,'offset');const rotated=rotate(p,theta);
   return {id:i,delta:[local[0]+gain*(rotated[0]-p[0]),local[1]+gain*(rotated[1]-p[1])],rotation:theta,hingeStatus:'unmeasured; shared pelvis approximation'};
  })};
 }
 return {capture,connect};
});
