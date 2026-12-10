/* node workbench/battle-map-adapter/game-runtime.test.js — DOM mock */
"use strict";
const fs=require("node:fs"),path=require("node:path"),M=require("../../tools/character-graphics-editor/motion-model.js"),S=require("../../tools/character-graphics-editor/motion-storage.js"),I=require("../../tools/battle-presentation-editor/motion-integration.js"),A=require("../../tools/battle-presentation-editor/motion-assets.js");
const html=fs.readFileSync(path.join(__dirname,"game-preview.html"),"utf8"),code=fs.readFileSync(path.join(__dirname,"game-runtime.js"),"utf8");
let count=0;const ok=(v,l)=>{if(!v)throw Error("FAIL "+l);count++};
const ids={};let focused=null;class Node{constructor(){this.style={};this.dataset={};this.hidden=false;this.checked=false;this.value="1";this.inert=false;this.classList={toggle(){}}}removeAttribute(k){delete this[k]}focus(){focused=this}}
for(const x of html.matchAll(/\bid="([^"]+)"/g))ids[x[1]]=new Node();
const $=id=>{if(!ids[id])throw Error("missing "+id);return ids[id]};
$("qaOverlay").hidden=true;$("qaEnabled").checked=true;const listeners={},doc={getElementById:$,body:new Node(),get activeElement(){return focused},hidden:false,addEventListener:(k,f)=>listeners[k]=f};
const win={ValdiaMotionModel:M,ValdiaMotionStorage:S,ValdiaBattleMotion:I,ValdiaBattleMotionAssets:A,localStorage:{getItem:()=>null},addEventListener(){},ValdiaAudio:{getSeEnabled:()=>false},fetch:async()=>{throw Error("offline")}};
const frames=new Map();let seq=0,stamp=0;const raf=f=>{frames.set(++seq,f);return seq},cancel=i=>frames.delete(i),step=ms=>{stamp+=ms;const f=[...frames.values()];frames.clear();for(const x of f)x(stamp)};
new Function("window","document","requestAnimationFrame","cancelAnimationFrame","URL","Audio",code)(win,doc,raf,cancel,{createObjectURL:()=>"",revokeObjectURL(){}},function(){});
const R=win.ValdiaGamePresentation,E=I.create(),scene=E.normalize(E.example());scene.motion.enabled=true;scene.motion.range=3;scene.motion.sides.ally.weapon="bow";
let completed=0,skipped=0,failed=0,stop;const h={complete(){completed++;stop()},skip(){skipped++;stop()},fail(){failed++;stop()}};
$("qaStart").focus();stop=R.play(scene,h);ok(!$("qaOverlay").hidden&&$("test").inert,"modal input lock");ok(!$("qaDivider").hidden,"ranged split");ok($("qaHpally").textContent==="HP 30/30","initial HP");$("qaSkip").onclick();ok(skipped===1&&$("qaOverlay").hidden&&!$("test").inert,"skip closes and unlocks");ok(focused===$("qaStart"),"focus restored");ok(frames.size===0,"animation cancelled");
stop=R.play(scene,h);for(let i=0;i<100&&frames.size;i++)step(250);ok(completed===1&&$("qaOverlay").hidden,"natural completion");ok(failed===0,"no drawing errors");
stop=R.play(scene,h);doc.hidden=true;listeners.visibilitychange();ok(skipped===2&&$("qaOverlay").hidden,"hidden page completes safely");doc.hidden=false;
$("qaFail").checked=true;let rejected=false;try{R.play(scene,h)}catch(e){rejected=true}ok(rejected&&!$("qaFail").checked&&$("qaOverlay").hidden,"test renderer failure");
$("qaEnabled").checked=false;ok(!R.enabled(),"off flag");R.loadLocal();ok($("qaNote").textContent.includes("0件"),"local read");
console.log("Game runtime mock: "+count+" assertions passed");