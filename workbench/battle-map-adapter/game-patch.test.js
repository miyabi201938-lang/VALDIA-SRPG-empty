/* node workbench/battle-map-adapter/game-patch.test.js */
"use strict";
const fs=require("node:fs"),path=require("node:path"),P=require("./game-patch.js"),A=require("./adapter.js");
const read=p=>fs.readFileSync(path.join(__dirname,"../../",p),"utf8");
const original=read("game.js"),audio=read("audio-manager.js"),patched=P.patchGame(original);
let count=0;const ok=(v,l)=>{if(!v)throw Error("FAIL "+l);count++},eq=(a,b,l)=>ok(JSON.stringify(a)===JSON.stringify(b),l);
new Function(patched);new Function(P.patchAudio(audio));ok(true,"actual source syntax");
ok(!/\blocalStorage\./.test(patched)&&!/\blocalStorage\./.test(P.patchAudio(audio)),"all save writes isolated");
const data=new Map([["mira_srpg_save_slots_v1","real"],["valdia_audio_se_enabled_v1","0"]]),store=P.storage({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
store.setItem("mira_srpg_save_slots_v1","qa");store.setItem("valdia_audio_se_enabled_v1","1");eq(data.get("mira_srpg_save_slots_v1"),"real","original save untouched");eq(data.get("valdia_audio_se_enabled_v1"),"0","original audio untouched");eq(store.getItem("mira_srpg_save_slots_v1"),"qa","qa save");store.setItem("valdia_audio_bgm_volume_v1","0.2");eq(data.get("valdia_audio_bgm_volume_v1"),undefined,"original volume untouched");eq(store.getItem("valdia_audio_bgm_volume_v1"),"0.2","qa volume isolated");store.removeItem("mira_srpg_save_slots_v1");eq(data.get("mira_srpg_save_slots_v1"),"real","qa removal safe");
let rejected=false;try{P.patchGame(original.replace("function resolveAttack(attacker,defender,response){","function resolveAttackChanged(){"))}catch(_){rejected=true}ok(rejected,"source drift rejects");
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0)throw Error("source hook missing");return s.slice(i,j)}
const hit=part(original,"function calculateHit(","function chooseEnemyReaction("),prediction=part(original,"function getCombatPrediction(","function hpBarHTML("),end=part(original,"function checkBattleEnd(","function applyDamage("),finish=part(original,"function finishCombat(","function chooseEnemyTarget(");
const hook=part(patched,"const previewBattleSession=","function resolveAttack(attacker,defender,response){");
function fixture(allyHp=20,enemyHp=14,rolls=[.2,.5,.2,.5]){
 const units=[{id:1,side:"ally",role:"captain",name:"ミラ",hp:allyHp,maxHp:20,atk:6,def:3,dex:6,agi:5,range:1,x:4,y:3},{id:5,side:"enemy",role:"captain",name:"敵隊長",hp:enemyHp,maxHp:14,atk:5,def:3,dex:4,agi:3,range:1,x:4,y:4}];
 let handle,stops=0,i=0;const notes=[],stories=[],timers=[];
 const window={ValdiaBattleMapAdapter:A,ValdiaGamePresentation:{enabled:()=>true,note:x=>notes.push(x),play:(s,h)=>{handle=h;return ()=>stops++}},addEventListener(){}};
 const setup="let combatAnimating=false,battleEnded=false,menuOpen=false,cameraBusy=false,enemyAIActive=false,reaction=false,intermissionOpen=false,battleVisual=null,pendingMove=null,selected=null,selectedEnemy=null,attackMode=false,moveMode=false,turn=1,currentTurn='ally',stageNumber=1,campaignState=null;const info={};const CRITICAL_RATE=10,CRITICAL_MULTIPLIER=2;function refresh(){}function clearBattleVisual(){battleVisual=null}function isUnitInAttackRange(a,b){return true}function getDistance(){return 1}function showCombatConfirmation(){}function showStory(title){stories.push(title)}function resetBattle(){}function showIntermission(){}function askEndTurnIfAllActed(){notes.push('ally-end')}function processEnemyTurn(){notes.push('enemy-next')}function startEnemyTurn(){}";
 const run=new Function("window","units","notes","stories","setTimeout","Math","console",setup+hit+prediction+end+finish+hook+"return {start:previewResolve,cancel:previewCancel,snapshot:window.ValdiaPreviewGame.snapshot};");
 const game=run(window,units,notes,stories,f=>{timers.push(f)},Object.assign(Object.create(Math),{random:()=>rolls[i++%rolls.length]}),{warn(){}});
 return {game,units,notes,stories,timers,get handle(){return handle},get stops(){return stops}};
}
let f=fixture();f.game.start(f.units[0],f.units[1],"counter");ok(f.game.snapshot().combatAnimating,"game locked");eq(f.units.map(u=>u.hp),[20,14],"live map before");f.handle.complete();eq(f.units.map(u=>u.hp),[18,11],"actual finish ally HP");ok(f.units[0].acted&&f.units[0].waited,"actual ally action flags");ok(f.notes.includes("ally-end"),"actual ally end handler");ok(!f.game.snapshot().combatAnimating,"map unlock");ok(!f.handle.skip(),"duplicate ignored");eq(f.stops,1,"render closed");
f=fixture();f.game.start(f.units[1],f.units[0],"counter");f.handle.skip();ok(f.units[1].acted&&f.units[1].waited,"actual enemy flags");eq(f.timers.length,1,"exactly one enemy continuation");f.timers[0]();ok(f.notes.includes("enemy-next"),"actual enemy next invoked");
f=fixture(20,1);f.game.start(f.units[0],f.units[1],"counter");f.handle.complete();eq(f.stories,["勝利"],"actual victory route");ok(f.game.snapshot().battleEnded,"victory flag");eq(f.timers.length,0,"victory no enemy continuation");
f=fixture(1,14);f.game.start(f.units[1],f.units[0],"counter");f.handle.skip();eq(f.stories,["敗北"],"actual defeat route");ok(f.game.snapshot().battleEnded,"defeat flag");
f=fixture();f.game.start(f.units[0],f.units[1],"counter");f.game.cancel();ok(!f.handle.complete(),"reset callback invalidated");eq(f.units.map(u=>u.hp),[20,14],"reset no mutation");
console.log("Actual game hooks: "+count+" assertions passed");
