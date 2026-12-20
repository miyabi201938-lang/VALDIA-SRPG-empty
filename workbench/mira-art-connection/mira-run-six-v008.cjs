const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto');
const engineDir=process.env.VALDIA_ENGINE_DIR||path.resolve(__dirname,'../../engine');
const expected={'face-art-engine-v007.html':'fe3cb03b93123e7f36fcbbb6a7e1dd906fc678db','hair/hair_tail_length_v019.js':'238f2deafce9e2d425bfd18d76be3bb054429615','mira-character-art-master-u2-v001.json':'1da29fd9258a3e8400dcd1b87f60e71ab5a490aa','sprite-engine-bridge-v020.html':'85cfacb4f35ddab3fbe44d00c69c1f9d2cb8cb52','unified-character-mesh-u4-v008.js':'e7e4a6f520ab0726f8634da6a1012ea4f62d96ad','unified-head-frame-u1-v001.js':'420acd3310cf1677e42ceca05e1e5d8ba9d9bab7'};
for(const [f,h] of Object.entries(expected)){const a=fs.readFileSync(path.join(engineDir,f)),got=crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+a.length+'\0'),a])).digest('hex');if(got!==h)throw Error('engine changed: '+f);}
const read=f=>fs.readFileSync(path.join(engineDir,f),'utf8');
const ctx=vm.createContext({console,Uint8ClampedArray,Uint8Array,Float64Array,Int8Array,Int16Array,Int32Array,Math,JSON});
vm.runInContext(read('unified-head-frame-u1-v001.js')+'\n'+read('unified-character-mesh-u4-v008.js'),ctx);
const {loadSharedMeshEngines,renderUnifiedBody,prepareUnifiedTexture,createSharedTailTrack}=vm.runInContext('({loadSharedMeshEngines,renderUnifiedBody,prepareUnifiedTexture,createSharedTailTrack})',ctx);
const engines=loadSharedMeshEngines(read('sprite-engine-bridge-v020.html'),read('face-art-engine-v007.html'),JSON.parse(read('mira-character-art-master-u2-v001.json')));
const [frontRaw,out]=process.argv.slice(2);
const source=fs.readFileSync(frontRaw);
if(source.length!==1254*1254*4||crypto.createHash('sha256').update(source).digest('hex')!=='b46876cbe1c826993d1b35d7ec68397c403558f9191c0eb59b108773c02c8e1e')throw Error('expected original front RGBA');
fs.mkdirSync(out,{recursive:true});
const atlas=new Uint8ClampedArray(2508*1254*4);
let skin=0,haircount=0;
for(let y=0;y<680;y++)for(let x=320;x<900;x++){
 const k=(y*1254+x)*4,[r,g,b,a]=source.subarray(k,k+4);
 if(a<220)continue;
 // Conservative head-only sample masks. Do not alter original or fabricate hidden areas.
 if(x>448&&x<850&&y>303&&y<649&&r>125&&r-g>19&&r-b>24&&g>55){atlas.set(source.subarray(k,k+4),(y*2508+x)*4);skin++;}
 if(y<615&&r<158&&g<136&&b<138&&r-g<35&&r-b<40){atlas.set(source.subarray(k,k+4),(y*2508+x+1254)*4);haircount++;}
}
const t=prepareUnifiedTexture(engines.face,0,{width:2508,height:1254,data:atlas},true);
const length=require(path.join(engineDir,'hair/hair_tail_length_v019.js'));
const mode='run',yaw=60,track=createSharedTailTrack(engines,length,{mode,period:1,samples:24});
const rows=[];
for(let j=0;j<6;j++){
 const phase=j/6,z=engines.body.pose(phase,mode);
 const b=renderUnifiedBody(engines,z,yaw,{hair:track.at(phase),textures:[t],physicalDepth:true,neckCollar:true});
 const n='run-'+j+'.rgba';fs.writeFileSync(path.join(out,n),b.rgba);
 rows.push({frame:j,phase,yaw,width:engines.body.width,height:engines.body.height,removedLegacyPolygons:b.removedCount,retainedBodyPolygons:b.retainedCount,headTriangles:b.triangles,headOrigin:b.frame.origin,texture:engines.face.textureStats(b),rgbaSHA256:crypto.createHash('sha256').update(b.rgba).digest('hex')});
}
if(new Set(rows.map(x=>x.rgbaSHA256)).size!==6)throw Error('duplicate rendered frames');
console.log(JSON.stringify({identity:engines.identity,mode,atlasSourcePixels:{skin,hair:haircount},rows},null,2));
