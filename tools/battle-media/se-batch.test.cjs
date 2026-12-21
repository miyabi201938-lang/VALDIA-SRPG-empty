const A=require('node:assert/strict'),C=require('./catalog.js'),Batch=require('./se-batch.js'),Composer=require('./composer.js'),B=require('../battle-presentation-editor/engine.js');
const file=(name,bytes)=>new File([Uint8Array.from(bytes)],name);
const row=(id,filename,cue,weapon,bytes)=>({id,name:filename,file:file(filename,bytes),cue,weapon,durationMs:120});
(async()=>{
 const rows=[row('armor-step','armor.wav','move','common',[1,2,3]),row('horse-step','horse.ogg','move','cavalry',[4,5,6]),row('sword-swing','swing.mp3','attack','sword',[7,8,9])];
 const pack=await Batch.pack(rows,C.empty());A.equal(pack.schema,'valdia-battle-media-se-batch');A.equal(pack.items.length,3);
 let idx=C.empty();for(const [i,item] of pack.items.entries()){A.deepEqual([...Buffer.from(item.base64,'base64')],[...new Uint8Array(await rows[i].file.arrayBuffer())]);idx=C.apply(idx,item.request)}
 const media=Composer.create(idx);A.equal(media.soundOptions.length,3);A.equal(media.soundById('armor-step').seId,'armor-step');A.equal(media.soundById('missing'),null);A.equal(media.actionSound('move',{weapon:'cavalry'}).seId,'horse-step');
 const scene=B.example();scene.reactionMedia={move:{sound:'shared:armor-step'}};A.equal(B.normalize(JSON.parse(JSON.stringify(scene))).reactionMedia.move.sound,'shared:armor-step');
 scene.reactionMedia.move.sound='shared:../invalid';A.throws(()=>B.normalize(scene));
 await A.rejects(Batch.pack([rows[0],rows[0]],C.empty()));await A.rejects(Batch.pack([rows[0]],idx));
 await A.rejects(Batch.pack([row('bad','bad.png','move','common',[1])],C.empty()));
 await A.rejects(Batch.pack(Array(21).fill(rows[0]),C.empty()));
 console.log('SE batch: multiple files, exact byte roundtrip, ID conflicts, shared selections and legacy priority PASS')
})().catch(e=>{console.error(e);process.exitCode=1})
