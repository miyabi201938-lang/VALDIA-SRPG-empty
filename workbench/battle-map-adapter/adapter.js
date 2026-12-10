/* 作業中／未採用／公開機能から未接続 */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("../../tools/battle-presentation-editor/motion-integration.js"));else root.ValdiaBattleMapAdapter=factory(root.ValdiaBattleMotion)})(typeof globalThis!=="undefined"?globalThis:this,function(I){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,msg)=>{if(!v)throw Error(msg)},other=s=>s==="ally"?"enemy":"ally";
const weapons={common:"共通",sword:"剣",axe:"斧",spear:"槍",bow:"弓",magic:"魔法",cavalry:"騎兵",unarmed:"素手"};
function weaponOf(u){
 if(Object.hasOwn(weapons,u.weaponType))return u.weaponType;
 if(["メイジ","ダークメイジ"].includes(u.job)||["魔道士","敵魔道士"].includes(u.name))return "magic";
 if(u.job==="キャバリア")return "cavalry";
 return "common";
}
function snapshot(u){
 need(u&&["ally","enemy"].includes(u.side)&&u.id!==undefined,"ユニットが不正です");
 need(Number.isInteger(u.hp)&&u.hp>0&&Number.isInteger(u.maxHp)&&u.maxHp>=u.hp,"開始HPが不正です");
 const s=clone(u);s.sp=u.sp??0;s.maxSp=u.maxSp??s.sp;
 need(Number.isInteger(s.sp)&&Number.isInteger(s.maxSp)&&s.sp>=0&&s.maxSp>=s.sp,"SPが不正です");
 return s;
}
function resolve({attacker,defender,response,rules,terrainBySide={},night=false,background="",layoutMode="auto"}){
 need(rules&&["prediction","hit","damage","inRange","distance","random"].every(k=>typeof rules[k]==="function"),"現行戦闘関数が必要です");
 need(["counter","defend","evade","skill","normal"].includes(response),"反応が不正です");
 const a=snapshot(attacker),b=snapshot(defender);need(a.side!==b.side&&a.id!==b.id,"敵味方が必要です");
 need(rules.inRange(a,b),"攻撃範囲外");
 const units={[a.side]:a,[b.side]:b},before=clone(units),events=[],distance=rules.distance(a,b);
 need(Number.isInteger(distance)&&distance>=1&&distance<=20,"戦闘距離が不正です");
 const prediction=rules.prediction(a,b,response);
 function roll(){const r=rules.random();need(typeof r==="number"&&Number.isFinite(r)&&r>=0&&r<1,"乱数が不正です");return r*100}
 function strike(x,y,damage,react,evadeChance){
  need(Number.isFinite(damage)&&damage>=0,"ダメージが不正です");
  let outcome="miss",actual=0,critical=false;
  const evaded=react==="evade"&&roll()<evadeChance;
  if(!evaded&&roll()<rules.hit(x,y)){
   critical=roll()<(rules.criticalRate??10);
   actual=Math.max(1,damage*(critical?(rules.criticalMultiplier??2):1));
   need(Number.isInteger(actual),"確定ダメージが不正です");
   outcome=critical?"critical":react==="defend"||react==="skill"?"guard":"hit";
  }
  y.hp=Math.max(0,y.hp-actual);events.push({actor:x.side,target:y.side,outcome,damage:actual,spCost:0,critical,evaded,response:react});
 }
 strike(a,b,prediction.damage,response,prediction.evadeChance);
 // 現行 game.js は隊長の死亡で戦闘を打ち切る。死者は反撃しない。
 if(a.hp>0&&b.hp>0&&response==="counter"&&rules.inRange(b,a))strike(b,a,rules.damage(b,a),"normal",0);
 const E=I.create(),scene=E.normalize(E.example());scene.title="マップ戦闘";scene.night=!!night;
 const validTerrain=t=>Object.hasOwn(E.terrainNames,t)?t:"plain";
 scene.terrain=validTerrain(terrainBySide[a.side]);scene.assets.background=background;scene.layout.mode=layoutMode;
 scene.motion.enabled=true;scene.motion.range=distance;
 for(const side of ["ally","enemy"]){
  const u=before[side],w=weaponOf(u),character=u.characterId??(u.name==="ミラ"?"mira":"unit-"+u.id);
  scene.units[side]={name:String(u.name??u.id),weapon:weapons[w],heightCm:u.heightCm??(u.name==="ミラ"?178:175),hp:u.hp,maxHp:u.maxHp,sp:u.sp,maxSp:u.maxSp};
  scene.motion.sides[side]={character,weapon:w,source:"auto",preferred:{}};
  scene.layout.sides[side].terrain=validTerrain(terrainBySide[side]);
 }
 scene.strikes=events.map(e=>({actor:e.actor,outcome:e.outcome,damage:e.damage,spCost:e.spCost,style:weaponOf(before[e.actor])==="magic"?"magic":weaponOf(before[e.actor])==="bow"?"ranged":"melee"}));
 const final={ally:{hp:units.ally.hp,sp:units.ally.sp},enemy:{hp:units.enemy.hp,sp:units.enemy.sp}};
 const validated=E.compile(scene);
 for(const side of ["ally","enemy"])need(validated.final.hp[side]===final[side].hp&&validated.final.sp[side]===final[side].sp,"演出結果不一致");
 return {scene:validated.scene,events,before,final,attackerId:a.id,defenderId:b.id,isEnemyAttack:a.side==="enemy"};
}
// 明示的な開始/終了契約。commit は同期で全体適用、finish は既存行動終了。失敗時は再適用しない。
function createSession({resolveBattle=resolve,lock=()=>{},commit,finish,play,report=()=>{},timeoutMs=120000,schedule=setTimeout,cancelTimer=clearTimeout}){
 need(typeof commit==="function"&&typeof finish==="function"&&typeof play==="function","接続コールバックが必要です");
 let active=null,serial=0;
 function safeReport(error){try{report(error)}catch(_){}}
 function cleanup(s){if(s.timer!==null){cancelTimer(s.timer);s.timer=null}if(typeof s.stop==="function"){try{s.stop()}catch(e){safeReport(e)}s.stop=null}}
 function complete(s,reason){
  if(active!==s||s.phase!=="playing")return false;
  s.phase="committing";cleanup(s);let committed=false;
  try{commit(s.result);committed=true;finish(s.result,reason)}catch(e){safeReport(e)}
  finally{if(active===s){active=null;try{lock(false)}catch(e){safeReport(e)}}}
  return committed;
 }
 function start(input){
  if(active)return null;
  const s={id:++serial,phase:"resolving",result:null,stop:null,timer:null};active=s;
  try{lock(true);s.result=resolveBattle(input);s.phase="playing"}catch(e){active=null;try{lock(false)}catch(_){}safeReport(e);return null}
  const handle={id:s.id,result:clone(s.result),complete:()=>complete(s,"complete"),skip:()=>complete(s,"skip"),fail:()=>complete(s,"fallback")};
  try{
   s.timer=schedule(()=>complete(s,"timeout"),timeoutMs);
   const stop=play(clone(s.result.scene),handle);
   if(active===s&&s.phase==="playing")s.stop=stop;else if(typeof stop==="function")stop();
  }catch(e){safeReport(e);complete(s,"fallback")}
  return handle;
 }
 function cancel(){const s=active;if(!s||s.phase==="committing")return false;active=null;s.phase="cancelled";cleanup(s);try{lock(false)}catch(e){safeReport(e)}return true}
 return {start,cancel,busy:()=>!!active};
}
// 現行ユニット配列向け同期反映。全ユニットを事前検査してから変更。SP未搭載時は追加しない。
function applyToUnits(units,result){
 const targets=[];
 for(const side of ["ally","enemy"]){const before=result.before[side],after=result.final[side],u=units.find(x=>x.id===before.id);
  need(u&&u.side===side&&u.hp===before.hp&&u.maxHp===before.maxHp&&(u.sp??0)===before.sp&&(u.maxSp??u.sp??0)===before.maxSp,"戦闘中のユニット状態が変化しました");
  need(Number.isInteger(after.hp)&&after.hp>=0&&after.hp<=before.hp&&Number.isInteger(after.sp)&&after.sp>=0&&after.sp<=before.sp,"確定結果が不正です");
  targets.push({u,after})
 }
 for(const {u,after} of targets){u.hp=after.hp;if(Object.hasOwn(u,"sp"))u.sp=after.sp}
}
return {resolve,createSession,applyToUnits,weaponOf}
});
