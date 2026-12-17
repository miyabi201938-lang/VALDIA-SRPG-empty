/* v059 production-only real-FK root-neutral four-pose runner. Node: node mira-field-root-neutral-real-fk-v059.cjs */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const dir=__dirname;
const expected={'mira-field-rig-v001.html':'c1a6ebfc747e43f76d28bf3547cc3d54624a7129','mira-field-root-neutral-sockets-v058.cjs':'bb0cff3f78bd5cd6c8fa5dfa9176089db8e35479'};
for(const [name,sha] of Object.entries(expected)){
 const b=fs.readFileSync(path.join(dir,name));
 const got=crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');
 assert.equal(got,sha,'upstream changed: '+name);
}
const html=fs.readFileSync(path.join(dir,'mira-field-rig-v001.html'),'utf8');
const script=html.match(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script\\s*>/i);
assert.ok(script,'source script missing');
const marker='let physical=false;function display()';
const at=script[1].indexOf(marker);assert.ok(at>0,'upstream UI boundary changed');
const el={textContent:'',style:{},addEventListener(){},getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})};
const ctx={console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array,Math,JSON,document:{getElementById:()=>el,querySelector:()=>el,createElement:()=>el,addEventListener(){}},window:{addEventListener(){},devicePixelRatio:1},requestAnimationFrame:()=>0};
vm.createContext(ctx);vm.runInContext(script[1].slice(0,at),ctx,{timeout:10000});
const rig=vm.runInContext('({fieldPose,fieldProject,N})',ctx);
const {captureNeutral}=require('./mira-field-root-neutral-sockets-v058.cjs');
const poses=[['stand',0],['ready',.5],['walk',.25],['run',.625]];
const results=poses.map(([mode,t])=>{
 const x=captureNeutral(rig.fieldPose,rig.fieldProject,rig.N,t,mode);
 assert.ok([...x.hand.delta,...x.sheath.delta,...x.worldRootTranslation].every(Number.isFinite));
 assert.deepEqual(x.sheath.delta,[0,0]);assert.equal(x.provenance.artApproved,false);
 return {mode,t,handDelta:x.hand.delta,sheathDelta:x.sheath.delta,rootTranslation:x.worldRootTranslation};
});
console.log(JSON.stringify({scope:'real FK / root-neutral projection; no artwork pixels or appearance approval',sourceBlobShas:expected,results},null,2));
