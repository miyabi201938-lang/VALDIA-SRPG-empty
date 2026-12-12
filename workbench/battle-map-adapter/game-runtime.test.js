/* node workbench/battle-map-adapter/game-runtime.test.js — DOM mock */
"use strict";
const fs=require("node:fs"),path=require("node:path"),M=require("../../tools/character-graphics-editor/motion-model.js"),S=require("../../tools/character-graphics-editor/motion-storage.js"),I=require("../../tools/battle-presentation-editor/motion-integration.js"),A=require("../../tools/battle-presentation-editor/motion-assets.js");
const C=require("../battle-media/catalog.js"),P=require("../battle-media/composer.js");
const html=fs.readFileSync(path.join(__dirname,"game-preview.html"),"utf8"),code=fs.readFileSync(path.join(__dirname,"game-runtime.js"),"utf8");
async function test(){
let count=0;const ok=(v,l)=>{if(!v)throw Error("FAIL "+l);count++};
const ids={};let focused=null;class Node{constructor(){this.style={};this.dataset={};this.hidden=false;this.checked=false;this.value="1";this.inert=false;this.children=[];this.classList={toggle(){}}}append(n){this.children.push(n);n.parent=this}remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}removeAttribute(k){delete this[k]}focus(){focused=this}}
for(const x of html.matchAll(/\bid="([^"]+)"/g))ids[x[1]]=new Node();
const $=id=>{if(!ids[id])throw Error("missing "+id);return ids[id]};
$("qaOverlay").hidden=true;$("qaEnabled").checked=true;const listeners={},doc={baseURI:"https://example.test/",createElement:()=>new Node(),getElementById:$,body:new Node(),get activeElement(){return focused},hidden:false,addEventListener:(k,f)=>listeners[k]=f};
const sample={...C.empty(),entries:[{id:"forest",name:"森",type:"background",terrain:"forest",time:"both",image:{path:C.rootPath+"backgrounds/forest.png",width:1600,height:900,hasAlpha:false}},{id:"bow-se",name:"弓",type:"se",weapon:"bow",cue:"release",path:C.rootPath+"se/bow.ogg",durationMs:200},{id:"bow-fx",name:"着弾",type:"effect",weapon:"bow",cue:"impact",frames:[{path:C.rootPath+"effects/bow/01.png",width:512,height:512,hasAlpha:true,ms:250}]}]};
let speechRaw=null,mediaIndex=C.empty(),soundOn=false,played=0,paused=0,registered=0,released=0;const pendingImages=[];
class MockImage{set src(v){this._src=v;pendingImages.push(this)}get src(){return this._src}}
class MockAudio{play(){played++;return Promise.resolve()}pause(){paused++}}
class MockURL{constructor(p,b){this.href=b+p}static createObjectURL(){return ""}static revokeObjectURL(){}}
const win={ValdiaBattleComposer:{...P,load:async()=>P.create(mediaIndex)},ValdiaMotionModel:M,ValdiaMotionStorage:S,ValdiaBattleMotion:I,ValdiaBattleMotionAssets:A,localStorage:{getItem:key=>key===I.speechStorageKey?speechRaw:null},addEventListener(){},ValdiaAudio:{getSeEnabled:()=>soundOn,registerAudio(a,k,o){if(k==="se"&&o.managedVolume&&o.volume===.5)registered++;return a},unregisterAudio(){released++}},fetch:async()=>{throw Error("offline")}};
const frames=new Map();let seq=0,stamp=0;const raf=f=>{frames.set(++seq,f);return seq},cancel=i=>frames.delete(i),step=ms=>{stamp+=ms;const f=[...frames.values()];frames.clear();for(const x of f)x(stamp)};
new Function("window","document","requestAnimationFrame","cancelAnimationFrame","URL","Audio","Image",code)(win,doc,raf,cancel,MockURL,MockAudio,MockImage);
const R=win.ValdiaGamePresentation,E=I.create(),scene=E.normalize(E.example());scene.motion.enabled=true;scene.motion.range=3;scene.motion.sides.ally.weapon="bow";
let completed=0,skipped=0,failed=0,stop;const h={complete(){completed++;stop()},skip(){skipped++;stop()},fail(){failed++;stop()}};
$("qaStart").focus();stop=R.play(scene,h);ok(!$("qaOverlay").hidden&&$("test").inert,"modal input lock");ok(!$("qaDivider").hidden,"ranged split");ok($("qaHpally").textContent==="HP 30/30","initial HP");$("qaSkip").onclick();ok(skipped===1&&$("qaOverlay").hidden&&!$("test").inert,"skip closes and unlocks");ok(focused===$("qaStart"),"focus restored");ok(frames.size===0,"animation cancelled");
stop=R.play(scene,h);for(let i=0;i<100&&frames.size;i++)step(250);ok(completed===1&&$("qaOverlay").hidden,"natural completion");ok(failed===0,"no drawing errors");
stop=R.play(scene,h);doc.hidden=true;listeners.visibilitychange();ok(skipped===2&&$("qaOverlay").hidden,"hidden page completes safely");doc.hidden=false;
$("qaFail").checked=true;let rejected=false;try{R.play(scene,h)}catch(e){rejected=true}ok(rejected&&!$("qaFail").checked&&$("qaOverlay").hidden,"test renderer failure");
$("qaEnabled").checked=false;ok(!R.enabled(),"off flag");R.loadLocal();ok($("qaNote").textContent.includes("0件"),"local read");
await Promise.resolve();mediaIndex=sample;await R.loadMedia();ok($("qaMediaStatus").textContent.includes("3件"),"shared catalog loaded");soundOn=true;stop=R.play(scene,h);ok(!$("qaOverlay").hidden,"no wait for image");for(const a of pendingImages.splice(0))a.onload?.();ok($("qaBgally").style.backgroundImage.includes("forest.png"),"background displayed after load");ok($("qaMediaSelection").textContent.includes("SE 1種"),"automatic selection shown");
for(let i=0;i<15&&played===0;i++)step(100);ok(played===1&&registered===1,"release sound once through shared SE manager");$("qaSkip").onclick();ok(paused===1&&released===1,"skip pauses and releases sound");ok($("qaBgally").style.backgroundImage==="","background cleared");
soundOn=false;stop=R.play(scene,h);for(let i=0;i<100&&frames.size;i++)step(250);ok(played===1,"SE off respected");
const stageHtml=fs.readFileSync(path.join(__dirname,"../stage-editor/integration-preview.html"),"utf8");
for(const match of html.matchAll(/\bid="(qa(?:Overlay|Battle|Stage|World|Bgally|Bgenemy|Divider|Actorally|Actorenemy|Artally|Artenemy|Dummyally|Dummyenemy|Poseally|Poseenemy|MediaFx|Fx|Phase|Hud|Nameally|Nameenemy|Hpally|Hpenemy|Meterally|Meterenemy|Skip|Speed|Time|MediaSelection|Enabled|Fail|Local|Shared|Media|MediaStatus|Note))"/g))ok(stageHtml.includes('id="'+match[1]+'"'),"stage overlay "+match[1]);
const a={id:"a",characterId:"mira",side:"ally",name:"ミラ",hp:30,maxHp:30,sp:3,maxSp:10,weaponType:"sword",classId:"assault-infantry",baseClassId:"mobile-infantry"},b={id:"b",characterId:"enemy",side:"enemy",name:"敵",hp:30,maxHp:30,weaponType:"lance"};
const events=[{attacker:a,defender:b,strike:{hit:true,hpAfter:20},range:1},{attacker:{...b,hp:20},defender:a,strike:{hit:true,hpAfter:25},range:1}],before=JSON.stringify(events);
$( "qaEnabled").checked=true;
let promise=R.playConfirmed(events);ok(!$( "qaOverlay").hidden,"confirmed exchange opens existing overlay");for(let i=0;i<100&&frames.size;i++)step(250);ok(await promise==="complete","confirmed exchange complete");ok($( "qaHpally").textContent==="HP 25/30"&&$( "qaHpenemy").textContent==="HP 20/30","confirmed final HP");ok(JSON.stringify(events)===before,"confirmed input unchanged");
promise=R.playConfirmed(events);$( "qaSkip").onclick();ok(await promise==="skip"&&!$( "test").inert,"confirmed skip unlocks");
$( "qaEnabled").checked=false;ok(await R.playConfirmed(events)==="disabled","confirmed off bypass");
$( "qaEnabled").checked=true;
const framesAtSpeed=async speed=>{$("qaSpeed").value=String(speed);const p=R.playConfirmed(events);let n=0;for(;n<200&&frames.size;n++)step(100);ok(await p==="complete","complete at "+speed+"x");ok($("qaHpally").textContent==="HP 25/30"&&$("qaHpenemy").textContent==="HP 20/30","same HP at "+speed+"x");return n};
const normalFrames=await framesAtSpeed(1),fastFrames=await framesAtSpeed(2),fastestFrames=await framesAtSpeed(4);ok(fastFrames<normalFrames&&fastestFrames<fastFrames,"speed reduces elapsed playback");$("qaSpeed").value="1";ok(JSON.stringify(events)===before,"speed preserves input");
$( "qaEnabled").checked=true;$( "qaFail").checked=true;ok(await R.playConfirmed(events)==="failed"&&$( "qaOverlay").hidden,"confirmed failure continues");

speechRaw=JSON.stringify({...I.emptySpeech(),profiles:{mira:[{action:"attack",text:"攻撃台詞"},{action:"hit",text:"反撃被弾"}],enemy:[{action:"hit",text:"敵被弾"},{action:"counter",text:"敵反撃"}]}});
const narrated=[events[0],{...events[1],kind:"反撃："}],seen=new Set();
promise=R.playConfirmed(narrated);
for(let i=0;i<200&&frames.size;i++){step(100);if(!$("qaSpeech").hidden){seen.add($("qaSpeechText").textContent);ok(!$("qaSpeechDummy").hidden,"missing portrait does not hide line")}}
ok(await promise==="complete","speech playback completes without image");
for(const line of ["攻撃台詞","敵被弾","敵反撃","反撃被弾"])ok(seen.has(line),"speech displayed "+line);
ok($("qaSpeech").hidden&&!$("test").inert,"speech cleared on completion");
for(const id of ["qaSpeech","qaSpeechPortrait","qaSpeechDummy","qaSpeechName","qaSpeechText"])ok(stageHtml.includes('id="'+id+'"'),"stage speech panel "+id);
console.log("Game runtime mock: "+count+" assertions passed");
}
test().catch(e=>{console.error(e);process.exitCode=1});