/* Production v013: actual field FK -> v011 sockets. No images or approved hinges. 
 * node docs/character-rig/mira-field-waist-real-pivot-integration-v013.js
 */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {capture,connect}=require('./mira-field-waist-pivot-socket-v011.js');
const html=fs.readFileSync(path.join(__dirname,'mira-field-rig-v001.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/);assert(script,'rig script missing');
const cutoff=script[1].indexOf('let physical=false;');assert(cutoff>0,'rig init marker missing');
const ctx=vm.createContext({console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array});
vm.runInContext(script[1].slice(0,cutoff)+'\nthis.__field={fieldPose,fieldProject,a};',ctx,{timeout:20000});
const {fieldPose,fieldProject,a}=ctx.__field;
const pelvis=a.nodes.find(n=>n.id==='pelvis');assert(pelvis&&pelvis.pivot.length===3);
const project=p=>Array.from(fieldProject(p));
const rest=capture(fieldPose,project,pelvis.pivot,'stand',0);
const offsets=[[0,0],[20,5],[-20,5]]; // test-only offsets, not traced from original artwork
const modes=[['stand',0],['ready',.5],['walk',.25],['run',.625]];
const rows=modes.map(([mode,t])=>{
 const pose=capture(fieldPose,project,pelvis.pivot,mode,t);
 const sockets=connect(rest,pose,offsets,.45);
 const residual=Math.hypot(...sockets.pivotLocalDelta);
 assert(Number.isFinite(residual)&&Number.isFinite(sockets.sharedPelvisRotation));
 assert(sockets.sockets.length===3&&sockets.sockets.every(s=>s.delta.every(Number.isFinite)));
 return {mode,t,root:pose.root,pivot:pose.pivot,basis:pose.basis,pivotLocalDelta:sockets.pivotLocalDelta,residual,rotationRad:sockets.sharedPelvisRotation,sockets:sockets.sockets};
});
const report={version:'v013',source:'actual checked-in fieldPose and fieldProject',pelvisRestPivot:Array.from(pelvis.pivot),offsetsStatus:'synthetic preview only; not artwork measurement',hingesMeasured:false,artApproved:false,rows};
console.log(JSON.stringify(report,null,2));
