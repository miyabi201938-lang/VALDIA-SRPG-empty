const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const rigDir=process.env.VALDIA_RIG_DIR||path.resolve(__dirname,'../../docs/character-rig');
const {frame}=require(path.join(rigDir,'mira-field-real-fk-socket-bridge-v033.js'));
const source=fs.readFileSync(path.join(rigDir,'mira-field-rig-v001.html'));
const sha=crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+source.length+'\0'),source])).digest('hex');
if(sha!=='c1a6ebfc747e43f76d28bf3547cc3d54624a7129')throw Error('rig SHA changed');
const script=source.toString().match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/i)[1],at=script.indexOf('let physical=false;function display()');
const el={textContent:'',style:{},addEventListener(){},getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})};
const ctx={console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array,Math,JSON,document:{getElementById:()=>el,querySelector:()=>el,createElement:()=>el,addEventListener(){}},window:{addEventListener(){},devicePixelRatio:1},requestAnimationFrame:()=>0}; vm.createContext(ctx);vm.runInContext(script.slice(0,at),ctx,{timeout:10000});
const rig=vm.runInContext('({fieldPose,fieldProject,N})',ctx);
const modes=process.argv.includes('--ready-grid')?[['stand',0],...[0,.25,.5,.75].map(t=>['ready',t])]:[['stand',0],['ready',.5]];
const ids=['skull','cervical.C7','thoracic.T6','pelvis','foot.talus.R','foot.talus.L','wrist.R','humerus.R','ulna.R','clavicle.R'];
const rows=modes.map(([mode,t])=>{
 const pose=rig.fieldPose(t,mode);
 let nodes={};for(const id of ids){const f=pose.z.r.F[id],pivot=rig.N[id].pivot;const a=rig.fieldProject(f.apply(pivot)),b=rig.fieldProject(f.apply([pivot[0],pivot[1]+100,pivot[2]])); nodes[id]={...frame(pose,rig.fieldProject,rig.N,id),vertical:[b[0]-a[0],b[1]-a[1]]};}
 return {mode,t,nodes};
});
fs.writeFileSync(process.argv[2]||'frames.json',JSON.stringify(rows,null,2));console.log(JSON.stringify(rows,null,2));
