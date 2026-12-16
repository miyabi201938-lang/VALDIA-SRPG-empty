/* Mira production v040: real-FK artwork-anchor bridge, geometry-only.
 * Run: node docs/character-rig/mira-field-real-fk-art-anchor-runner-v040.cjs
 * Requires original v001 HTML, v033 and v037/v032 in same folder.
 * No original PNG is loaded or inferred; all artwork-local geometry is explicitly synthetic.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const dir=__dirname;
const files=['mira-field-rig-v001.html','mira-field-real-fk-socket-bridge-v033.js','mira-field-pose-socket-bridge-v032.js','mira-field-artwork-local-anchor-v037.cjs'];
const source=Object.fromEntries(files.map(name=>[name,fs.readFileSync(path.join(dir,name))]));
const expected={
 'mira-field-rig-v001.html':'c1a6ebfc747e43f76d28bf3547cc3d54624a7129',
 'mira-field-real-fk-socket-bridge-v033.js':'1bc8f0595020f89f17c149ebd839be07944cccd3',
 'mira-field-pose-socket-bridge-v032.js':'4b3d7fe2606facc56c2882a4df90873c8ef20f70',
 'mira-field-artwork-local-anchor-v037.cjs':'bfe6a91d6cbb6c9458d27b6bbdf697126bafa159'
};
const blobHash=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');
for(const [name,buf] of Object.entries(source))assert.equal(blobHash(buf),expected[name],'source changed: '+name);
const html=source[files[0]].toString('utf8'),script=html.match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/i);
if(!script)throw Error('field rig script missing');
const canvas={width:314,height:314,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},clearRect(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},save(){},restore(){},setTransform(){}}),addEventListener(){}};
const element={...canvas,textContent:'',style:{},addEventListener(){},appendChild(){}};
const ctx={console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array,Math,JSON,document:{getElementById:()=>element,querySelector:()=>element,createElement:()=>element,addEventListener(){}},window:{addEventListener(){},devicePixelRatio:1},requestAnimationFrame:()=>0};
vm.createContext(ctx);// The source HTML has a duplicate top-level `display` binding in its UI tail.
// Load only the FK/model section; preserve the source file unchanged.
const uiMarker='let physical=false;function display()';
const uiAt=script[1].indexOf(uiMarker);
assert.ok(uiAt>0,'expected UI boundary not found; inspect upstream changes');
vm.runInContext(script[1].slice(0,uiAt),ctx,{timeout:10000});
const rig=vm.runInContext('({fieldPose,fieldProject,N})',ctx);
const {capture}=require('./mira-field-real-fk-socket-bridge-v033.js');
const {connectArtwork}=require('./mira-field-artwork-local-anchor-v037.cjs');
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const results=[];
for(const [mode,t] of [['stand',0],['ready',.5],['walk',.25],['run',.625]]){
 const sockets=capture(rig.fieldPose,rig.fieldProject,rig.N,t,mode);
 // Deliberately non-zero local anchors: verifies v037 does not assume vertex zero = socket.
 const sword={points:[[12,18],[12,38],[12,68]],gripAnchor:[12,18]};
 const sheath={points:[[9,11],[9,31],[9,61]],mountAnchor:[9,11]};
 const out=connectArtwork({...sockets,sword,sheath});
 for(const [part,socket] of [['sword',sockets.hand],['sheath',sockets.pelvis]]){
  const target=[socket.pivot[0]+socket.delta[0],socket.pivot[1]+socket.delta[1]];
  assert.ok(d(out[part][0],target)<1e-7,part+' anchor mismatch');
  assert.ok(Math.abs(d(out[part][0],out[part][2])-50)<1e-7,part+' length drift');
 }
 assert.equal(out.artApproved,false);assert.equal(out.sourcePixelsVerified,false);
 results.push({mode,t,handDelta:sockets.hand.delta,pelvisDelta:sockets.pelvis.delta,anchorFollow:true,rigid:true});
}
console.log(JSON.stringify({status:'PASS',scope:'real FK + synthetic artwork-local geometry only',sourceBlobShas:expected,artApproved:false,sourcePixelsVerified:false,results},null,2));
