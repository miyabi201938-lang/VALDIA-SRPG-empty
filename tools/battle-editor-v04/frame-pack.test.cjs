const assert=require('node:assert/strict'),fs=require('node:fs'),P=require('./frame-pack.js');
const make=(bytes,name)=>Object.assign(new Blob([bytes],{type:'image/png'}),{name});
const decode=async f=>{const d=new DataView(await f.slice(0,24).arrayBuffer());return {width:d.getUint32(16),height:d.getUint32(20)}};
// Preserve the optional external 800×700 transport. By default exercise real registered PNGs.
function sharedMove(){
 const {motion:m}=require('../../assets/character-library/motion-index.json').entries.find(e=>e.motion.id==='mira-mobile-infantry-sword-move-20261226');
 const images=require('../../assets/character-library/index.json').assets;
 return {schema:P.SCHEMA,version:1,pose:m.pose,facing:m.facing,anchorX:m.anchorX,anchorY:m.anchorY,frameMs:m.frames[0].ms,
   frames:m.frames.map((f,i)=>({name:'move'+i+'.png',pngBase64:fs.readFileSync(require('path').resolve(__dirname,'../..',images.find(a=>a.id===f.assetId).path)).toString('base64')}))};
}
(async()=>{const raw=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):sharedMove(),p=await P.readPack(raw,decode,make);
assert.equal(p.files.length,6);assert.deepEqual([p.width,p.height,p.pose,p.frameMs],process.argv[2]?[800,700,'move',90]:[512,512,'move',90]);
assert.equal(P.at(['0','1','2','3','4','5'],'move',.55,90),'0');assert.equal(P.at(['0','1','2','3','4','5'],'attack',.55,90),'5');
assert.deepEqual(P.ordered([{name:'run10.png'},{name:'run2.png'},{name:'run1.png'}]).map(x=>x.name),['run1.png','run2.png','run10.png']);
await assert.rejects(P.readPack({...raw,frames:[raw.frames[0],raw.frames[0]]},decode,make),/重複/);
await assert.rejects(P.readPack({...raw,frames:[{name:'bad.png',pngBase64:'AAAA'}]},decode,make),/PNG形式/);
await assert.rejects(P.readPack({...raw,frameMs:10},decode,make),/不正/);
const bad=Buffer.from(raw.frames[1].pngBase64,'base64');bad.writeUInt32BE(799,16);
await assert.rejects(P.readPack({...raw,frames:[raw.frames[0],{...raw.frames[1],pngBase64:bad.toString('base64')}]},decode,make),/同じ寸法/);
await assert.rejects(P.readPack({...raw,frames:[]},decode,make),/フレーム数/);
console.log('frame pack six frames / natural order / loop / nonloop / invalid data / dimensions PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
