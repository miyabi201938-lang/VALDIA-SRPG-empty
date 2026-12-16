/* Mira field production v034 — real-rig integration runner, not an art approval.
 Run: node mira-field-real-rig-integration-v034.cjs [directory containing source files]
 Reads the original field HTML and v032/v033; does not modify them. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=process.argv[2]||__dirname;
const html=fs.readFileSync(path.join(dir,'mira-field-rig-v001.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/);
if(!script)throw Error('field rig script missing');
const context={console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array,Math,JSON,
 document:{getElementById:()=>({getContext:()=>({createImageData:()=>({data:new Uint8ClampedArray(314*314*4)}),putImageData(){}}),addEventListener(){},textContent:''})}};
vm.createContext(context);
vm.runInContext(script[1].replace(/<\/script/gi,'<\\/script'),context,{timeout:10000,filename:'mira-field-rig-v001.html'});
const rig=vm.runInContext('({fieldPose,fieldProject,N})',context);
const bridge=require(path.join(dir,'mira-field-real-fk-socket-bridge-v033.js'));
const connect=require(path.join(dir,'mira-field-pose-socket-bridge-v032.js')).connectPose;
const pts=[[0,0],[0,20],[0,50]],distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const results=[];
for(const [mode,t] of [['stand',0],['ready',.5],['walk',.25],['run',.625]]){
 const sockets=bridge.capture(rig.fieldPose,rig.fieldProject,rig.N,t,mode);
 const out=connect({swordPoints:pts,sheathPoints:pts,...sockets});
 for(const k of ['sword','sheath']){
  assert.ok(Math.abs(distance(out[k][0],out[k][2])-50)<1e-7,k+' rigid length');
  assert.ok(out[k].every(p=>p.every(Number.isFinite)),k+' finite');
 }
 assert.equal(out.artApproved,false);assert.equal(sockets.provenance.sourcePixelsVerified,false);
 results.push({mode,t,handDelta:sockets.hand.delta,pelvisDelta:sockets.pelvis.delta,
  swordRigid:true,sheathRigid:true,artApproved:false});
}
console.log(JSON.stringify({source:'real fieldPose / fieldProject / N; v032/v033',rigGeometryOnly:true,results},null,2));
