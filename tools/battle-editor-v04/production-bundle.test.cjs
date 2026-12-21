const A=require("node:assert/strict"),P=require("./frame-pack"),B=require("./production-bundle"),S=require("../battle-presentation-editor/motion-integration"),E=S.create(),{File}=require("node:buffer");
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/FsAAAAASUVORK5CYII=","base64");
const make=(bytes,name,type)=>new File([bytes],name,{type}),decode=async f=>{const b=Buffer.from(await f.arrayBuffer());return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)}};
(async()=>{
 const scene=E.normalize(E.example());scene.title="ミラ・剣テスト";scene.motion.enabled=true;scene.strikes[2].attackKind="followup";scene.reactionMedia.guard.sound="metal";
 const files=[make(png,"01.png","image/png"),make(png,"02.png","image/png")];
 const speech=S.normalizeSpeech({...S.emptySpeech(),profiles:{mira:[{action:"attack",health:"healthy",text:"行くぞ",portrait:""}],other:[{action:"attack",text:"他の人物"}]}});
 const images={background:make(png,"bg.png","image/png"),split:{enemy:make(png,"enemy.png","image/png")},poses:{ally:{attack:files,guard:files},enemy:{}},frameMs:{ally:{attack:90,guard:120}},poseMeta:{ally:{attack:{facing:"right",anchorX:.512,anchorY:.9}}}};
 const bundle=await B.write(scene,images,speech,E.normalize,S.normalizeSpeech,P);
 const read=await B.read(JSON.parse(JSON.stringify(bundle)),E.normalize,S.normalizeSpeech,P,decode,make);
 A.deepEqual(read.scene,E.normalize(scene));A.equal(read.images.frameMs.ally.attack,90);A.equal(read.images.poseMeta.ally.attack.anchorX,.512);
 A.deepEqual(Object.keys(read.speech.profiles),["mira"]);A.equal(read.speech.profiles.mira[0].text,"行くぞ");A.equal(read.count,6);
 A.deepEqual(Buffer.from(await read.images.poses.ally.attack[1].arrayBuffer()),png);A.equal(read.images.split.enemy.name,"enemy.png");
 A.deepEqual(E.compile(read.scene).final,E.compile(scene).final);
 const empty=await B.write(scene,{poses:{}},S.emptySpeech(),E.normalize,S.normalizeSpeech,P);
 A.equal((await B.read(empty,E.normalize,S.normalizeSpeech,P,decode,make)).count,0);
 const bad=JSON.parse(JSON.stringify(bundle));bad.images.poses.ally.attack[0].base64="bad!";await A.rejects(B.read(bad,E.normalize,S.normalizeSpeech,P,decode,make),/画像データ不正/);
 const mis=JSON.parse(JSON.stringify(bundle));mis.images.poseMeta.ally.attack.anchorY=8;await A.rejects(B.read(mis,E.normalize,S.normalizeSpeech,P,decode,make),/足元/);
 const foreign=JSON.parse(JSON.stringify(bundle));foreign.speech.profiles.other=[{action:"attack",text:"他"}];await A.rejects(B.read(foreign,E.normalize,S.normalizeSpeech,P,decode,make),/別人物/);
 console.log("production bundle scene+image bytes+frame order+metadata+speech subset+old combat result+empty/malformed PASS");
})().catch(e=>{console.error(e);process.exit(1)})
