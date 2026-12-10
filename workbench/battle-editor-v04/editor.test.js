/* 作業中／未採用：node workbench/battle-presentation/editor.test.js
 DOM/APIモックによるUI配線テスト。実ブラウザ描画・音声・画像デコードの試験ではない。 */
"use strict";
const fs=require("node:fs"),path=require("node:path"),E=require("../../tools/battle-presentation-editor/engine.js"),M=require("../../tools/character-graphics-editor/motion-model.js"),S=require("../../tools/character-graphics-editor/motion-storage.js"),I=require("../../tools/battle-presentation-editor/motion-integration.js"),A=require("../../tools/battle-presentation-editor/motion-assets.js");
const C=require("../battle-media/catalog.js"),P=require("../battle-media/composer.js");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8"),editor=fs.readFileSync(path.join(__dirname,"editor.js"),"utf8");
class Node {
 constructor(tag="div"){this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;this.style={};this.dataset={};this.listeners={};this.className="";this._value=undefined;this.textContent="";this.hidden=false;this.disabled=false;this.checked=false;this.classList={toggle:(s,on)=>{const a=new Set(this.className.split(/\s+/).filter(Boolean));if(on)a.add(s);else a.delete(s);this.className=[...a].join(" ")}}}
 get value(){return this._value??(this.tagName==="SELECT"?(this.children[0]?.value??""):"")}
 set value(v){this._value=String(v)}
 append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n)}}
 replaceChildren(...nodes){this.children=[];if(this.tagName==="SELECT")this._value=undefined;this.append(...nodes)}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this)}
 removeAttribute(k){delete this[k]}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f)}
 async fire(k,extra={}){const event={target:this,stopPropagation(){},clientX:0,...extra};if(this["on"+k])await this["on"+k](event);for(const f of this.listeners[k]||[])await f(event)}
 click(){return this.fire("click")}
 matches(sel){return sel.startsWith(".")?this.className.split(/\s+/).includes(sel.slice(1)):this.tagName===sel.toUpperCase()}
 querySelectorAll(sel){const parts=sel.split(/\s+/),out=[];function walk(n){for(const c of n.children){if(c.matches(parts.at(-1))&&(parts.length===1||c.parentNode?.matches(parts[0])))out.push(c);walk(c)}}walk(this);return out}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null}
 closest(sel){return this.matches(sel)?this:this.parentNode?.closest(sel)||null}
 getBoundingClientRect(){return {left:0,width:600}}
}
async function test(){
 const ids={};for(const m of html.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\bid="([^"]+)"/g)){if(ids[m[2]])throw Error("duplicate id "+m[2]);ids[m[2]]=new Node(m[1]);}
 const $=id=>{if(!ids[id])throw Error("missing DOM id "+id);return ids[id]};
 $("mediaEnabled").checked=true;
 for(const [id,v] of [["speed","1"],["assetSide","ally"],["night","false"]])$(id).value=v;
 for(const side of E.SIDES){const actor=$(side+"Actor"),hud=$(side+"Hud"),d=new Node();d.className="dummy";const pose=new Node();pose.className="pose";actor.append(new Node("img"),d,pose);hud.append(new Node("strong"));for(let i=0;i<2;i++){const meter=new Node();meter.className="meter";meter.append(new Node("i"));hud.append(meter)}hud.append(new Node("small"))}
 const document={getElementById:$,createElement:tag=>new Node(tag),body:new Node("body"),hidden:false,addEventListener(){}};
 let catalog=C.empty();
 const window={ValdiaBattleComposer:P,ValdiaBattlePresentation:E,ValdiaMotionModel:M,ValdiaMotionStorage:S,ValdiaBattleMotion:I,ValdiaBattleMotionAssets:A,addEventListener(){},fetch:async u=>({ok:true,json:async()=>u.endsWith("battle-library/index.json")?catalog:u.endsWith("motion-index.json")?S.empty():{schema:"valdia-github-character-library",version:1,mode:"read-only",assets:[]}})};
 const store=new Map(),storage={setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)||null};
 let seq=0,stamp=1,urls=0,downloaded=null;const frames=new Map(),raf=f=>{frames.set(++seq,f);return seq},cancel=id=>frames.delete(id);
 const step=ms=>{stamp+=ms;const f=[...frames.values()];frames.clear();for(const cb of f)cb(stamp)};
 const url={createObjectURL(obj){if(obj instanceof TestBlob)downloaded=obj.parts.join("");return "blob:mock-"+(++urls)},revokeObjectURL(){}};
 class TestBlob{constructor(parts){this.parts=parts}}
 let played=0,stopped=0;class TestAudio{play(){played++;return Promise.resolve()}pause(){stopped++}}
 new Function("window","document","localStorage","requestAnimationFrame","cancelAnimationFrame","performance","confirm","URL","Blob","Audio","setTimeout",editor)(window,document,storage,raf,cancel,{now:()=>stamp},()=>true,url,TestBlob,TestAudio,fn=>fn());
 await Promise.resolve();await Promise.resolve();await Promise.resolve();
 let count=0;function ok(v,label){if(!v)throw Error("FAIL: "+label);count++}
 ok(!$("error").textContent,"valid initial scene");
 ok($("strikeList").children.length===3,"initial three strikes");
 ok($("timeline").children.length===6,"six timeline tracks");
 ok($("allyActor").style.left==="24%"&&$("enemyActor").style.left==="76%","fixed sides");
 ok($("allyHud").querySelector("small").textContent.includes("HP 30/30"),"initial HP");
 await $("play").click();for(let i=0;i<6;i++)step(200);
 ok(Number($("seek").value)>0,"play advances");await $("pause").click();const paused=$("seek").value;step(200);ok($("seek").value===paused,"pause stops");
 await $("skip").click();ok($("enemyHud").querySelector("small").textContent.includes("HP 0/30"),"skip final enemy HP");ok($("allyHud").querySelector("small").textContent.includes("SP 8/10"),"skip final SP");
 await $("rewind").click();ok(Number($("seek").value)===0,"rewind");
 $("seek").value="1.2";await $("seek").fire("input");ok($("enemyHud").querySelector("small").textContent.includes("HP 18/30"),"seek shows hit");
 await $("addStrike").click();ok($("strikeList").children.length===4&&!$("error").textContent,"add strike");
 await $("removeStrike").click();ok($("strikeList").children.length===3,"remove strike");
 $("terrain").value="city";await $("terrain").fire("change");$("night").value="true";await $("night").fire("change");
 ok($("backgroundLabel").textContent==="都市／夜","terrain and night");
 $("title").value="UIテスト";await $("title").fire("change");await $("draftSave").click();
 ok(JSON.parse([...store.values()][0]).title==="UIテスト","draft saved");
 await $("reset").click();ok($("title").value!=="UIテスト","reset");
 await $("draftLoad").click();ok($("title").value==="UIテスト"&&$("terrain").value==="city","draft restored");
 await $("download").click();ok(JSON.parse(downloaded).terrain==="city","JSON exported");
 $("importFile").files=[{size:100,text:async()=>downloaded}];await $("importFile").fire("change");ok($("fileStatus").textContent.includes("読み込みました"),"JSON imported");
 $("importFile").files=[{size:10,text:async()=>"{bad"}];await $("importFile").fire("change");ok($("fileStatus").textContent.includes("読込失敗")&&$("title").value==="UIテスト","invalid import preserves work");
 $("assetPose").value="attack";await $("assetPose").fire("change");$("poseRefs").value="assets/a.png\nassets/b.png";$("frameMs").value="200";await $("applyPose").click();
 await $("draftSave").click();ok(JSON.parse([...store.values()][0]).assets.ally.poses.attack.frames.length===2,"pose references saved");
 $("poseFiles").files=[{name:"a.png"},{name:"b.png"}];await $("poseFiles").fire("change");ok($("localAssetStatus").textContent.includes("2枚"),"local pose preview");
 $("frameMs").value="350";await $("posePreview").click();step(200);ok($("phase").textContent.includes("ポーズ確認"),"pose preview");
 await $("pause").click();await $("clearPose").click();ok($("localAssetStatus").textContent.includes("未登録"),"local preview cleared");
 await $("rangedExample").click();
 ok(!$("splitDivider").hidden,"ranged split enabled");
 ok(!$("allyBackground").hidden&&!$("enemyBackground").hidden&&$("background").hidden,"two separate backgrounds");
 ok($("allyBackground").dataset.terrain==="forest"&&$("enemyBackground").dataset.terrain==="plain","different terrain");
 ok($("allyBackground").style.clipPath.startsWith("polygon")&&$("enemyBackground").style.clipPath.startsWith("polygon"),"actual clipping");
 $("splitAngle").value="25";await $("splitAngle").fire("change");ok($("splitDivider").style.clipPath.includes("polygon"),"divider adjusted");
 $("splitSide").value="enemy";await $("splitSide").fire("change");$("splitZoom").value="1.5";await $("splitZoom").fire("change");ok($("enemyBgImg").style.transform==="scale(1.5)","side zoom");
 await $("draftSave").click();ok(JSON.parse([...store.values()][0]).layout.sides.enemy.zoom===1.5,"split settings persisted");
 $("layoutMode").value="shared";await $("layoutMode").fire("change");ok($("splitDivider").hidden&&!$("background").hidden,"shared override");
 await $("draftLoad").click();ok(!$("splitDivider").hidden&&$("splitAngle").value==="25","split draft restored");
 $("motionEnabled").value="true";await $("motionEnabled").fire("change");
 $("motionWeapon").value="bow";await $("motionWeapon").fire("change");$("motionRange").value="3";await $("motionRange").fire("change");
 await $("rewind").click();ok(!$("splitDivider").hidden,"weapon motion split");ok($("allyHud").querySelector("strong").textContent.includes("弓"),"weapon HUD");
 const m=M.blank("gina","bow","attack",()=>"mock-motion");m.frames=[{...M.frame(()=>"mock-frame"),ms:160}];
 $("motionCharacter").value="gina";await $("motionCharacter").fire("change");
 $("motionImportFile").files=[{size:100,text:async()=>JSON.stringify({...M.empty(),motions:[m]})}];await $("motionImportFile").fire("change");
 ok($("motionStatus").textContent.includes("追加 1件"),"motion JSON loaded");ok($("motionChoice").children.some(x=>x.value===m.id),"character motion option");
 $("motionChoice").value=m.id;await $("motionChoice").fire("change");await $("download").click();const integrated=JSON.parse(downloaded);
 ok(integrated.motion.enabled&&integrated.motion.sides.ally.preferred.attack===m.id,"selection saved");ok(!downloaded.includes("mock-frame"),"no embedded frames");
 await $("skip").click();ok($("enemyHud").querySelector("small").textContent.includes("HP 18/30"),"motion skip unchanged HP");
 await $("motionShared").click();ok($("motionStatus").textContent.includes("共有 0件"),"shared catalog fetched");
 $("motionEnabled").value="false";await $("motionEnabled").fire("change");ok(!$("error").textContent,"legacy mode restored");
 $("importFile").files=[{size:100,text:async()=>JSON.stringify(integrated)}];await $("importFile").fire("change");ok($("motionEnabled").value==="true"&&$("motionChoice").value===m.id,"motion scene restored");
 catalog={...C.empty(),entries:[{id:"forest-test",name:"forest",type:"background",terrain:"forest",time:"both",image:{path:C.rootPath+"backgrounds/forest.png",width:1600,height:900,hasAlpha:false}},{id:"bow-release",name:"bow",type:"se",weapon:"bow",cue:"release",path:C.rootPath+"se/bow.ogg",durationMs:100},{id:"bow-hit",name:"hit",type:"effect",weapon:"bow",cue:"impact",frames:[{path:C.rootPath+"effects/hit/01.png",width:512,height:512,hasAlpha:true,ms:300}]}]};
 await $("mediaRefresh").click();ok($("mediaStatus").textContent.includes("3件"),"shared media read");ok($("mediaDetails").textContent.includes("bow-release"),"same composer selects bow SE");ok($("allyBgImg").src.includes("forest.png"),"shared split background applied");
 $("splitSide").value="ally";await $("splitSide").fire("change");$("splitRef").value="assets/manual.png";await $("splitRef").fire("change");ok($("allyBgImg").src==="assets/manual.png","manual overrides catalog");$("splitRef").value="";await $("splitRef").fire("change");
 await $("rewind").click();$("soundOn").checked=true;await $("play").click();for(let i=0;i<30&&played===0;i++)step(100);ok(played===1,"auto SE played once");await $("pause").click();ok(stopped>=1,"pause stops SE");
 const impactLine=$("mediaDetails").textContent.split("\n").find(x=>x.includes("bow-hit"));const impact=Number(impactLine.split("s")[0]);$("seek").value=String(impact+.05);await $("seek").fire("input");ok($("mediaOverlay").children.length===1,"effect rendered at impact");await $("skip").click();ok($("mediaOverlay").children.length===0,"skip clears effect");
 $("mediaEnabled").checked=false;await $("mediaEnabled").fire("change");ok($("mediaDetails").textContent.includes("OFF"),"auto off");ok(!$("allyBgImg").src,"auto background cleared");
 await $("draftSave").click();ok([...store.keys()].every(k=>k==="valdia-battle-presentation-qa-draft-v04"),"isolated draft key");await $("download").click();ok(!downloaded.includes("forest-test")&&!downloaded.includes("bow-hit"),"no combination asset lists saved");
 console.log("Battle editor integrated mock: "+count+" assertions passed");
}
test().catch(e=>{console.error(e);process.exitCode=1});
