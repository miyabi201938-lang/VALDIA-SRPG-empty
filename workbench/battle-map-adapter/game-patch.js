/* 作業中／未採用／公開機能から未接続。実ゲーム採用候補の限定差分。 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ValdiaPreviewGamePatch=factory()})(typeof globalThis!=='undefined'?globalThis:this,function factory(){
"use strict";
function once(source,a,b){const i=source.indexOf(a);if(i<0||source.indexOf(a,i+a.length)>=0)throw Error("現行ソース差分を再確認してください："+a.slice(0,90));return source.slice(0,i)+b+source.slice(i+a.length)}
function patchAudio(source){
 if((source.match(/\blocalStorage\./g)||[]).length!==2)throw Error("音声設定の保存箇所が変更されています");
 return source.replace(/\blocalStorage\./g,"window.ValdiaPreviewStorage.")
}
function hook(){
 const previewBattleSession=window.ValdiaBattleMapAdapter.createSession({
 lock(on){combatAnimating=on;if(on){menuOpen=true;refresh()}},
 commit(result){window.ValdiaBattleMapAdapter.applyToUnits(units,result);refresh()},
 finish(result,reason){const a=units.find(u=>u.id===result.attackerId),b=units.find(u=>u.id===result.defenderId);window.ValdiaGamePresentation.note("復帰："+reason);finishCombat(a,b,result.isEnemyAttack)},
 play(scene,h){return window.ValdiaGamePresentation.play(scene,h)},
 report(e){window.ValdiaGamePresentation.note("演出接続："+e.message);console.warn(e)}
 });
 function previewCancel(){previewBattleSession.cancel()}
 function previewResolve(attacker,defender,response){
  if(combatAnimating||battleEnded||previewBattleSession.busy())return;
  if(!attacker||!defender||attacker.hp<=0||defender.hp<=0||!isUnitInAttackRange(attacker,defender))return;
  battleVisual={attacker,defender,response,showArrows:false};
  const handle=previewBattleSession.start({attacker,defender,response,rules:{
   prediction:getCombatPrediction,hit:calculateHit,damage:calculateDamage,inRange:isUnitInAttackRange,
   distance:(a,b)=>getDistance(a.x,a.y,b.x,b.y),random:()=>Math.random(),criticalRate:CRITICAL_RATE,criticalMultiplier:CRITICAL_MULTIPLIER
  }});
  if(!handle){combatAnimating=false;clearBattleVisual();showCombatConfirmation(attacker,defender,response)}
 }
 window.ValdiaPreviewGame={
  busy:()=>combatAnimating||cameraBusy||enemyAIActive||reaction,
  snapshot:()=>({turn,currentTurn,battleEnded,combatAnimating,units:units.map(u=>({id:u.id,name:u.name,side:u.side,hp:u.hp,maxHp:u.maxHp,acted:u.acted,waited:u.waited}))}),
  scenario(kind){
   if(combatAnimating||cameraBusy||enemyAIActive||reaction||battleEnded||intermissionOpen)return false;
   resetBattle();const a=units.find(u=>u.side==="ally"&&u.role==="captain"),b=units.find(u=>u.side==="enemy"&&u.role==="captain");
   a.x=4;a.y=3;b.x=4;b.y=4;
   if(kind==="lethal")b.hp=1;
   if(kind==="enemy"){startEnemyTurn();return true}
   selected=a;showCombatConfirmation(a,b,chooseEnemyReaction(a,b));return true
  },
  cancel:previewCancel
 };
 window.addEventListener("pagehide",previewCancel);
}
function patchGame(source){
 let s=source;
 s=once(s,'window.addEventListener("load", function () {','(function () {');
 if(!/\}\);\s*$/.test(s))throw Error("起動関数末尾が変更されています");s=s.replace(/\}\);\s*$/,"})();");
 if(!s.includes('const SAVE_KEY="mira_srpg_save_slots_v1";'))throw Error("セーブキー変更");
 if((s.match(/\blocalStorage\./g)||[]).length!==2)throw Error("セーブ参照箇所が変更されています");
 s=s.replace(/\blocalStorage\./g,"window.ValdiaPreviewStorage.");
 const anchor='function resolveAttack(attacker,defender,response){';
 const h=hook.toString(),body=h.slice(h.indexOf("{")+1,h.lastIndexOf("}"));
 s=once(s,anchor,body+"\n"+anchor+'\nif(window.ValdiaGamePresentation.enabled()){previewResolve(attacker,defender,response);return;}');
 for(const [a,b] of [
 ['function resetBattle(){','function resetBattle(){\npreviewCancel();'],
 ['async function startStage(){','async function startStage(){\nif(!cameraBusy)previewCancel();'],
 ['function showIntermission(){','function showIntermission(){\npreviewCancel();'],
 ['function saveToSlot(index){','function saveToSlot(index){\nif(combatAnimating)return;'],
 ['function loadFromSlot(index){','function loadFromSlot(index){\nif(combatAnimating)return;'],
 ['if(window.ValdiaCampaign){const migrated=window.ValdiaCampaign.migrateSave(data,units);','previewCancel();\nif(window.ValdiaCampaign){const migrated=window.ValdiaCampaign.migrateSave(data,units);'],
 ['if(new URLSearchParams(window.location.search).get("battlePreview")==="1"){','if(true){'],
 ['if(new URLSearchParams(window.location.search).get("preload")!=="1")startStage();','startStage();']
 ])s=once(s,a,b);
 return s
}
function storage(backing,prefix="valdia-battle-qa:"){return {getItem:k=>backing.getItem(prefix+k),setItem:(k,v)=>backing.setItem(prefix+k,v),removeItem:k=>backing.removeItem(prefix+k)}}
return {patchGame,patchAudio,storage}
});
