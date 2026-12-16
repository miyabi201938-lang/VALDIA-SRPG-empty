/* Mira field production v036: corrected executable integration runner.
 * Usage: node mira-field-real-rig-integration-runner-v036.cjs [source-directory]
 * Source files: mira-field-rig-v001.html, v032.js, v033.js (same directory).
 * Geometry-only; no artwork approval or source-image verification.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=process.argv[2]||__dirname;
const html=fs.readFileSync(path.join(dir,'mira-field-rig-v001.html'),'utf8');
const match=html.match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/i);
if(!match)throw Error('field rig inline script missing');
// Keep this check before VM execution: the source is a real HTML file, not JS.
if(!match[1].includes('fieldPose')||!match[1].includes('fieldProject'))throw Error('unexpected rig script content');
const canvas={width:314,height:314,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},save(){},restore(){},setTransform(){}}),addEventListener(){}};
const element={...canvas,textContent:'',style:{},addEventListener(){},appendChild(){}};
const context={console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array,Math,JSON,
 document:{getElementById:()=>element,querySelector:()=>element,createElement:()=>element,addEventListener(){}},
 window:{addEventListener(){},devicePixelRatio:1},requestAnimationFrame:()=>0};
vm.createContext(context);
vm.runInContext(match[1],context,{timeout:10000,filename:'mira-field-rig-v001.html'});
const rig=vm.runInContext('({fieldPose,fieldProject,N})',context);
const bridge=require(path.join(dir,'mira-field-real-fk-socket-bridge-v033.js'));
const connect=require(path.join(dir,'mira-field-pose-socket-bridge-v032.js')).connectPose;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const results=[];
for(const [mode,t] of [['stand',0],['ready',.5],['walk',.25],['run',.625]]){
 const sockets=bridge.capture(rig.fieldPose,rig.fieldProject,rig.N,t,mode);
 const sword=[sockets.hand.pivot,[sockets.hand.pivot[0],sockets.hand.pivot[1]+20],[sockets.hand.pivot[0],sockets.hand.pivot[1]+50]];
 const sheath=[sockets.pelvis.pivot,[sockets.pelvis.pivot[0],sockets.pelvis.pivot[1]+20],[sockets.pelvis.pivot[0],sockets.pelvis.pivot[1]+50]];
 const out=connect({swordPoints:sword,sheathPoints:sheath,...sockets});
 for(const k of ['sword','sheath']){
  assert.ok(out[k].every(p=>p.every(Number.isFinite)),k+' nonfinite');
  assert.ok(Math.abs(dist(out[k][0],out[k][2])-50)<1e-7,k+' nonrigid');
 }
 for(const [k,s] of [['sword',sockets.hand],['sheath',sockets.pelvis]]){
  assert.ok(dist(out[k][0],[s.pivot[0]+s.delta[0],s.pivot[1]+s.delta[1]])<1e-7,k+' socket anchor mismatch');
 }
 assert.equal(out.artApproved,false);
 assert.equal(sockets.provenance.sourcePixelsVerified,false);
 results.push({mode,t,handDelta:sockets.hand.delta,pelvisDelta:sockets.pelvis.delta,rigid:true,anchorFollow:true});
}
console.log(JSON.stringify({status:'PASS',scope:'real field rig sockets; geometry only',sourcePixelsVerified:false,artApproved:false,results},null,2));
