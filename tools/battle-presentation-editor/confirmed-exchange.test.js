"use strict";
const assert=require("node:assert/strict"),I=require("./motion-integration.js");
const E=I.create(),unit=(id,side,weaponType,classId,baseClassId,hp=30)=>({id,characterId:id,side,name:id,weaponType,classId,baseClassId,hp,maxHp:30,sp:3,maxSp:10});
const a=unit("mira","ally","sword","assault-infantry","mobile-infantry"),b=unit("enemy","enemy","lance","heavy-armor","heavy-armor");
const hit=(attacker,defender,hpAfter,critical=false)=>({attacker,defender,strike:{hit:true,critical,hpAfter},range:1});
const first=hit(a,b,18),counter=hit({...b,hp:18},a,24),events=[first,counter],before=JSON.stringify(events);
const c=E.compile(I.fromExchange(events));
assert.equal(JSON.stringify(events),before);
assert.deepEqual(c.segments.map(s=>s.actor),["ally","enemy"]);
assert.deepEqual(c.final.hp,{ally:24,enemy:18});
assert.equal(c.scene.motion.sides.ally.classId,"assault-infantry");
assert.equal(c.scene.motion.sides.ally.baseClassId,"mobile-infantry");
assert.equal(c.scene.motion.sides.enemy.weapon,"spear");
assert.equal(E.evaluate(c,c.segments[0].impact).units.enemy.hp,18);
assert.equal(E.evaluate(c,c.segments[1].impact).units.ally.hp,24);
const pre=E.compile(I.fromExchange([hit(b,a,20),hit({...a,hp:20},b,13)]));
assert.deepEqual(pre.segments.map(s=>s.actor),["enemy","ally"]);
assert.deepEqual(pre.final.hp,{ally:20,enemy:13});
const lethal=E.compile(I.fromExchange([hit(b,a,0,true)]));
assert.equal(lethal.final.hp.ally,0);
assert.equal(lethal.segments.length,1);
assert.equal(lethal.segments[0].outcome,"critical");
const miss=E.compile(I.fromExchange([{...first,strike:{hit:false,hpAfter:30}},hit(b,a,25)]));
assert.equal(miss.segments[0].outcome,"miss");
assert.deepEqual(miss.final.hp,{ally:25,enemy:30});
assert.throws(()=>I.fromExchange([first,hit(b,a,24)]));
assert.throws(()=>I.fromExchange([first,hit({...b,hp:18,id:"other"},a,24)]));
assert.throws(()=>I.fromExchange([first,hit({...b,hp:18,classId:"other"},a,24)]));
assert.throws(()=>I.fromExchange([]));
const old=E.compile(I.fromStrike(hit({...a,classId:undefined,baseClassId:undefined},b,20)));
assert.equal(old.scene.motion.sides.ally.classId,undefined);
assert.equal(old.final.hp.enemy,20);
assert.equal(I.fromStrike(hit({...a,weaponTrait:"critical"},b,20)).motion.sides.ally.weapon,"sword");
console.log("Confirmed exchange: 21 assertions passed");

const lines={mira:[{action:"attack",text:"基本"},{action:"attack",health:"heavy",text:"重傷"},{action:"attack",rank:"weaker",text:"格下"},{action:"attack",opponentId:"enemy",text:"固有"}],enemy:[{action:"hit",text:"被弾"},{action:"defeat",text:"撤退"}]};
const ev=hit({...a,level:10,hp:10},{...b,level:2},18);
assert.equal(I.speechContext(ev.attacker,ev.defender,10,"attack").rank,"weaker");
assert.equal(I.selectSpeech(ev,lines).attack.text,"固有");
assert.equal(I.selectSpeech(ev,lines).reaction.text,"被弾");
assert.equal(I.selectSpeech(hit(a,b,0),lines).reaction.text,"撤退");
assert.equal(I.selectSpeech(ev,{mira:[{action:"attack",text:"通常"}]}).attack.text,"通常");
assert.deepEqual(I.selectSpeech(ev,{}),{});
const speech=I.selectSpeech(ev,lines),spoken=E.compile(I.fromStrike({...ev,dialogue:speech}));
assert.equal(E.dialogueAt(spoken,spoken.segments[0].start).text,"固有");
assert.equal(E.dialogueAt(spoken,spoken.segments[0].impact).text,"被弾");
assert.equal(spoken.final.hp.enemy,18);
assert.equal(I.pickSpeech([{action:"attack",text:"A"},{action:"attack",text:"B"}],{action:"attack"},1).text,"B");
console.log("Conditional speech: 10 assertions passed");

assert.equal(I.speechContext(b,a,0,"defeat").health,"defeated");
assert.equal(I.speechContext(b,a,1,"hit").health,"critical");
assert.equal(I.speechContext(b,a,6,"hit").health,"critical");
assert.equal(I.speechContext(b,a,7,"hit").health,"heavy");
const fatalLines={enemy:[{action:"hit",health:"critical",text:"まだ戦える"},{action:"hit",text:"被弾"}]};
assert.equal(I.selectSpeech(hit(a,b,0),fatalLines).reaction,undefined);
assert.equal(I.selectSpeech(hit(a,b,1),fatalLines).reaction.text,"まだ戦える");
fatalLines.enemy.push({action:"defeat",health:"defeated",text:"ここまでか"});
assert.equal(I.selectSpeech(hit(a,b,0),fatalLines).reaction.text,"ここまでか");
console.log("Zero HP dialogue: 7 assertions passed");

const profile=I.normalizeSpeech({schema:"valdia-character-battle-speech",version:1,profiles:{mira:[{action:"attack",text:" 通常 "},{action:"attack",rank:"weaker",text:"格下",portrait:"../../characters/mira/face.png"}],enemy:[{action:"defeat",health:"defeated",text:"撤退"}]}});
assert.equal(profile.profiles.mira[0].text,"通常");
assert.equal(I.selectSpeech(ev,profile.profiles).attack.text,"格下");
assert.equal(I.selectSpeech(hit(a,b,0),profile.profiles).reaction.text,"撤退");
assert.deepEqual(I.normalizeSpeech(JSON.parse(JSON.stringify(profile))),profile);
assert.deepEqual(Object.keys(I.normalizeSpeech(I.emptySpeech()).profiles),[]);
const invalidProfile=row=>()=>I.normalizeSpeech({...I.emptySpeech(),profiles:{mira:[row]}});
assert.throws(invalidProfile({action:"hit",health:"defeated",text:"禁止"}));
assert.throws(invalidProfile({action:"defeat",health:"critical",text:"禁止"}));
assert.throws(invalidProfile({action:"attack",text:" "}));
assert.throws(invalidProfile({action:"attack",text:"x",portrait:"javascript:alert(1)"}));
assert.throws(invalidProfile({action:"attack",text:"x",rank:"unknown"}));
assert.throws(()=>I.normalizeSpeech({...I.emptySpeech(),profiles:JSON.parse('{"__proto__":[]}')}));
console.log("Character speech library: 11 assertions passed");

const faceRaw={schema:"valdia-github-character-library",version:1,assets:[
{id:"face-a",character:"mira",category:"face",status:"ready",path:"characters/mira/normal.png"},
{id:"face-b",character:"mira",category:"face",status:"ready",expression:"attack",path:"characters/mira/attack.png"},
{id:"face-c",character:"enemy",category:"face",status:"参考画像",path:"characters/enemy/ref.png"},
{id:"face-d",character:"gareth",category:"face",status:"ready",path:"characters/gareth/face.png"},
{id:"face-e",character:"mira",category:"face",status:"ready",path:"characters/../bad.png"}]};
const faces=I.faceIndex(faceRaw),base="https://example.test/";
assert.equal(faces.length,3);
assert.equal(I.faceURL(faces,"mira","attack",base),base+"characters/mira/attack.png");
assert.equal(I.faceURL(faces,"mira","hit",base),base+"characters/mira/normal.png");
assert.equal(I.faceURL(faces,"enemy","attack",base),"");
assert.equal(I.selectSpeech(ev,lines,0,faces,base).attack.portrait,base+"characters/mira/attack.png");
assert.equal(I.selectSpeech(ev,lines,0,[],base).attack.portrait,"");
assert.equal(I.selectSpeech(ev,{mira:[{action:"attack",text:"手動",portrait:"https://example.test/manual.png"}]},0,faces,base).attack.portrait,"https://example.test/manual.png");
assert.equal(I.speechProfiles(profile,I.emptySpeech()).mira.length,2);
assert.deepEqual(I.speechProfiles(profile,{...I.emptySpeech(),profiles:{mira:[]}}).mira,[]);
console.log("Portrait and shared speech: 9 assertions passed");

const mapContext={night:true,terrain:"forest",terrains:{ally:"road",enemy:"forest"}};
const terrainExchange=E.compile(I.fromExchange([{...first,...mapContext},{...counter,...mapContext,terrain:"road"}]));
assert.equal(terrainExchange.scene.night,true);
assert.equal(terrainExchange.scene.terrain,"forest");
assert.equal(terrainExchange.scene.layout.sides.ally.terrain,"road");
assert.equal(terrainExchange.scene.layout.sides.enemy.terrain,"forest");
assert.deepEqual(terrainExchange.final.hp,c.final.hp);
assert.equal(c.scene.night,false);
assert.equal(c.scene.terrain,"plain");
console.log("Battle map presentation context: 7 assertions passed");
