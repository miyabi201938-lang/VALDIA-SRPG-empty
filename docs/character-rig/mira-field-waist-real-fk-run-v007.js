/* Production-only real field rig measurement runner v007.
 * Usage: node docs/character-rig/mira-field-waist-real-fk-run-v007.js
 * Reads checked-in HTML/JS, does not alter source, art or game files.
 */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const dir=__dirname;
const html=fs.readFileSync(path.join(dir,'mira-field-rig-v001.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/);
assert(script,'field rig script missing');
const cutoff=script[1].indexOf('let physical=false;');
assert(cutoff>0,'expected field rig boundary missing: inspect upstream changes');
const ctx=vm.createContext({console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array});
vm.runInContext(script[1].slice(0,cutoff)+'\nthis.__realField={fieldPose,fieldProject};',ctx,{filename:'mira-field-rig-v001.html',timeout:20000});
for(const name of ['mira-field-waist-fk-adapter-v002.js','mira-field-waist-root-comp-v003.js','mira-field-waist-pose-capture-v005.js']){
 vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),ctx,{filename:name,timeout:20000});
}
const {fieldPose,fieldProject}=ctx.__realField;
const cap=ctx.MiraFieldWaistPoseCaptureV005;
const samples=[['stand',0],['ready',0.5],['walk',0.25],['run',0.625]];
const poses=samples.map(([mode,t])=>cap.capture(fieldPose,fieldProject,t,mode));
const rest=poses[0];
const partOrigins=[[680,850],[610,860],[790,850]]; // provisional image-space pivots, NOT anatomical hinge measurements
const rows=poses.map(p=>{
 const c=cap.compare(rest,p,null,partOrigins,0.45);
 const out={mode:p.mode,t:p.t,rootWorld:p.rootWorld,rootScreen:p.rootScreen,
  pelvisOrigin:p.pelvis.origin,rootMotion:c.measuredRootMotion,
  localizedOrigin:c.sockets.localizedOrigin,delta:c.sockets.delta,
  angle:c.sockets.angle,partOriginsStatus:'provisional image coordinates'};
 assert([out.rootWorld,out.rootScreen,out.pelvisOrigin,out.rootMotion,out.localizedOrigin,out.delta].every(a=>Array.from(a).every(Number.isFinite)));
 assert(Number.isFinite(out.angle));
 return out;
});
console.log(JSON.stringify({status:'real fieldPose/fieldProject executed',rig:'mira-field-rig-v001.html',art:'NOT LOADED',approval:'NOT REQUESTED',rows},null,2));
