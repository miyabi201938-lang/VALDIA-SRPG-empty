'use strict';
// Research-only preflight; does not execute U4 or attest provenance.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const FILES=['mira-character-art-master-u2-v001.json','unified-head-frame-u1-v001.js','unified-character-mesh-u4-v008.js','sprite-engine-bridge-v020.html','face-art-engine-v007.html'];
function preflight(root){
 const rig=path.join(root,'docs/character-rig'),issues=[],found=[];
 for(const f of FILES){const p=path.join(rig,f);if(!fs.existsSync(p)){issues.push('MISSING:'+f);continue;}const s=fs.readFileSync(p,'utf8');if(!s.trim())issues.push('EMPTY:'+f);else found.push(f);}
 if(found.includes('unified-character-mesh-u4-v008.js')&&!fs.readFileSync(path.join(rig,'unified-character-mesh-u4-v008.js'),'utf8').includes('function loadSharedMeshEngines('))issues.push('U4_LOADER_MISSING');
 if(found.includes('unified-head-frame-u1-v001.js')&&!fs.readFileSync(path.join(rig,'unified-head-frame-u1-v001.js'),'utf8').includes('function createUnifiedHeadFrame('))issues.push('U1_FRAME_MISSING');
 if(found.includes('mira-character-art-master-u2-v001.json')){try{const m=JSON.parse(fs.readFileSync(path.join(rig,'mira-character-art-master-u2-v001.json'),'utf8'));if(m.approval!=='test-only'||m.export?.formalAllowed!==false)issues.push('MASTER_APPROVAL_CONTRACT');}catch{issues.push('MASTER_INVALID_JSON');}}
 return {stage:'v021',found,issues,sourcePreflightPass:issues.length===0,actualU4Execution:'NOT_RUN',realU4Frames:0,practicalPass:false};
}
function selftest(){const os=require('node:os'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'valdia-v021-'));try{
 const rig=path.join(dir,'docs/character-rig');fs.mkdirSync(rig,{recursive:true});
 assert.equal(preflight(dir).issues.length,5);
 const samples={'mira-character-art-master-u2-v001.json':JSON.stringify({approval:'test-only',export:{formalAllowed:false}}),'unified-head-frame-u1-v001.js':'function createUnifiedHeadFrame(){}','unified-character-mesh-u4-v008.js':'function loadSharedMeshEngines(){}','sprite-engine-bridge-v020.html':'<script>body</script>','face-art-engine-v007.html':'<script>face</script>'};
 for(const [name,s] of Object.entries(samples))fs.writeFileSync(path.join(rig,name),s);
 assert.equal(preflight(dir).sourcePreflightPass,true);
 fs.writeFileSync(path.join(rig,'unified-head-frame-u1-v001.js'),'bad');assert(preflight(dir).issues.includes('U1_FRAME_MISSING'));
 fs.writeFileSync(path.join(rig,'unified-head-frame-u1-v001.js'),samples['unified-head-frame-u1-v001.js']);
 fs.writeFileSync(path.join(rig,'mira-character-art-master-u2-v001.json'),'{');assert(preflight(dir).issues.includes('MASTER_INVALID_JSON'));
 console.log(JSON.stringify({stage:'v021',syntheticTestsPassed:4,syntheticTestsTotal:4,realU4Frames:0,practicalPass:false}));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}}
if(require.main===module){if(process.argv.includes('--selftest'))selftest();else console.log(JSON.stringify(preflight(path.resolve(__dirname,'../../..')),null,2));}
module.exports={preflight};
