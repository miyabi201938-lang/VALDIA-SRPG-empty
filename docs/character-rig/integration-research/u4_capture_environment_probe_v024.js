'use strict';
// Research-only execution preflight. Does not certify rendering or modify assets.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const FILES=['mira-character-art-master-u2-v001.json','unified-head-frame-u1-v001.js','unified-character-mesh-u4-v008.js','sprite-engine-bridge-v020.html','face-art-engine-v007.html'];
function probe(root,git=cp.execFileSync){
 const rig=path.join(root,'docs/character-rig');const missing=FILES.filter(f=>!fs.existsSync(path.join(rig,f)));
 let commit=null,gitError=null;
 try{commit=String(git('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8',timeout:5000})).trim();if(!/^[a-f0-9]{40}$/.test(commit))throw Error('invalid commit');}
 catch(e){gitError=String(e.message);commit=null;}
 const result={stage:'v024',node:process.version,missing,commit,gitError,readyForAttempt:missing.length===0&&!!commit,realU4Frames:0,practicalPass:false};
 return result;
}
function selftest(){const os=require('node:os');const root=fs.mkdtempSync(path.join(os.tmpdir(),'valdia-v024-'));try{
 const fake=()=>('a'.repeat(40)+'\n');assert.equal(probe(root,fake).missing.length,5);
 const rig=path.join(root,'docs/character-rig');fs.mkdirSync(rig,{recursive:true});for(const f of FILES)fs.writeFileSync(path.join(rig,f),'synthetic fixture');
 assert.equal(probe(root,fake).readyForAttempt,true);
 assert.equal(probe(root,()=>{throw Error('no git')}).readyForAttempt,false);
 assert.equal(probe(root,()=>('not-a-sha')).readyForAttempt,false);
 console.log(JSON.stringify({stage:'v024',syntheticTestsPassed:4,syntheticTestsTotal:4,realU4Frames:0,practicalPass:false}));
 }finally{fs.rmSync(root,{recursive:true,force:true});}}
if(require.main===module){if(process.argv.includes('--selftest'))selftest();else console.log(JSON.stringify(probe(path.resolve(__dirname,'../../..')),null,2));}
module.exports={probe};
