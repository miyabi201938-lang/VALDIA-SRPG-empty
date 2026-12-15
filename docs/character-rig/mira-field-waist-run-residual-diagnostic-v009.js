/* Production-only diagnostic v009: distinguish FK pivot from local frame origin.
 * Run: node docs/character-rig/mira-field-waist-run-residual-diagnostic-v009.js
 * No image, approval, game or shared rig is changed.
 */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const dir=__dirname,html=fs.readFileSync(path.join(dir,'mira-field-rig-v001.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/);assert(script);
const cutoff=script[1].indexOf('let physical=false;');assert(cutoff>0);
const ctx=vm.createContext({console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array});
vm.runInContext(script[1].slice(0,cutoff)+'\nthis.__diagnostic={fieldPose,fieldProject,a};',ctx,{timeout:20000});
const {fieldPose,fieldProject,a}=ctx.__diagnostic;
const node=a.nodes.find(n=>n.id==='pelvis');assert(node&&node.pivot.length===3);
const P=node.pivot;
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const length=a=>Math.hypot(...a);
const project=p=>fieldProject(p).slice(0,2);
const rows=[['stand',0],['ready',.5],['walk',.25],['run',.625]].map(([mode,t])=>{
 const z=fieldPose(t,mode).z,r=z.r,F=r.F.pelvis;
 const root=project(r.T),origin=project(F.apply([0,0,0])),pivot=project(F.apply(P));
 return {mode,t,root,origin,pivot,originRelativeRoot:sub(origin,root),pivotRelativeRoot:sub(pivot,root),pivotWorld:F.apply(P)};
});
const rest=rows[0];for(const r of rows){
 r.originLocalDelta=sub(r.originRelativeRoot,rest.originRelativeRoot);
 r.pivotLocalDelta=sub(r.pivotRelativeRoot,rest.pivotRelativeRoot);
 r.originResidual=length(r.originLocalDelta);
 r.pivotResidual=length(r.pivotLocalDelta);
 for(const v of [r.root,r.origin,r.pivot,r.originLocalDelta,r.pivotLocalDelta])assert(v.every(Number.isFinite));
}
console.log(JSON.stringify({source:'checked-in fieldPose + fieldProject',pelvisRestPivot:P,coordinateWarning:'The pelvis FK frame origin is not necessarily the anatomical pivot; neither is an approved armor hinge.',rows},null,2));
