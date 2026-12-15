'use strict';
// Research-only real U4 source loader. Run in a checked-out repository:
// node docs/character-rig/integration-research/u4_source_capture_v020.js
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {captureFromU4}=require('./u4_fk_live_bridge_v018.js');
const root=path.resolve(__dirname,'../../..'),rig=path.join(root,'docs/character-rig');
const read=name=>fs.readFileSync(path.join(rig,name),'utf8');
function run(){
 const master=JSON.parse(read('mira-character-art-master-u2-v001.json'));
 const ctx=vm.createContext({console,Math,Number,Array,Float64Array,Uint8Array,Uint8ClampedArray,Map,Set});
 vm.runInContext(read('unified-head-frame-u1-v001.js'),ctx,{timeout:5000});
 vm.runInContext(read('unified-character-mesh-u4-v008.js'),ctx,{timeout:5000});
 const load=vm.runInContext('loadSharedMeshEngines',ctx);
 const makeFrame=vm.runInContext('createUnifiedHeadFrame',ctx);
 if(typeof load!=='function'||typeof makeFrame!=='function')throw Error('real source exports unavailable');
 const engines=load(read('sprite-engine-bridge-v020.html'),read('face-art-engine-v007.html'),master);
 const commit=process.env.VALDIA_SOURCE_COMMIT;
 if(!/^[0-9a-f]{40}$/.test(commit||''))throw Error('40-character source commit required: VALDIA_SOURCE_COMMIT');
 const results={};
 for(const mode of ['stand','walk','run']){
  const record=captureFromU4(engines.body,makeFrame,{mode,rendererCommit:commit,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius});
  results[mode]=record;
 }
 const out=path.join(__dirname,'u4_source_capture_output_v020.json');
 fs.writeFileSync(out,JSON.stringify({source:'repository-source-evaluation',authenticity:'NOT_INDEPENDENTLY_ATTESTED',practicalPass:false,results},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({output:out,modes:Object.keys(results),frames:Object.values(results).reduce((n,r)=>n+r.frames.length,0),practicalPass:false}));
}
if(require.main===module){try{run()}catch(e){console.error('FAIL CLOSED: '+e.message);process.exitCode=1;}}
module.exports={run};
