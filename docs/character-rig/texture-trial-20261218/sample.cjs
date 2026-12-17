const fs=require('fs'),vm=require('vm');const html=fs.readFileSync((process.argv[2]||__dirname+'/../mira-field-rig-v001.html'),'utf8');const script=html.match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/i)[1];const stop=script.indexOf('const fieldReference=');if(stop<0)throw Error('boundary');
const el={textContent:'',style:{},addEventListener(){},getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})};
const ctx={console,Uint8ClampedArray,Float64Array,Int8Array,Int16Array,Math,JSON,document:{getElementById:()=>el,querySelector:()=>el,createElement:()=>el,addEventListener(){}},window:{addEventListener(){},devicePixelRatio:1},requestAnimationFrame:()=>0};
vm.createContext(ctx);vm.runInContext(script.slice(0,stop),ctx,{timeout:10000});const rig=vm.runInContext('({N,fieldProject,planted42,gait47,armClearance53})',ctx);
const ids=['skull','cervical.C7','thoracic.T6','pelvis','humerus.R','ulna.R','wrist.R','humerus.L','ulna.L','wrist.L','femur.R','tibia.R','foot.talus.R','femur.L','tibia.L','foot.talus.L'];
function obtain(mode,t){const r=rig.armClearance53(mode==='stand'||mode==='ready'?rig.planted42(t,mode,0,15):rig.gait47(t,mode),mode);const root=r.T;return ids.map(id=>{const p=r.F[id].apply(rig.N[id].pivot);const v=rig.fieldProject([p[0]-root[0],p[1],p[2]-root[2]]);return v.slice(0,2);});}
const rest=obtain('stand',0);let result={ids,rest,frames:{}};
for(const mode of ['ready','walk','run']){result.frames[mode]=[];for(let i=0;i<16;i++){const p=obtain(mode,i/16);result.frames[mode].push(p.map((a,j)=>a.map((x,k)=>+(x-rest[j][k]).toFixed(3))));}console.log(mode,'frames',result.frames[mode].length);}
fs.writeFileSync((process.argv[3]||__dirname+'/frames.json'),JSON.stringify(result));
