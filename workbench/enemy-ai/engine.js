// 作業中／未採用／公開機能から未接続。行動選択のみ。
(function(root){
const createEnemyAI=function createEnemyAI(){
"use strict";
const presets=Object.freeze({
 wait:Object.freeze({approach:0,attack:1,risk:.7,terrain:.3,cohesion:0,flank:0,support:.3,retreat:0,stationary:true}),
 assault:Object.freeze({approach:2.4,attack:1.3,risk:.3,terrain:.2,cohesion:0,flank:.2,support:.25,retreat:0}),
 guard:Object.freeze({approach:1.1,attack:1,risk:.8,terrain:1.8,cohesion:.2,flank:.2,support:.5,retreat:0,guard:true}),
 cautious:Object.freeze({approach:1.5,attack:1,risk:2,terrain:1,cohesion:.2,flank:.3,support:.6,retreat:.25}),
 cooperate:Object.freeze({approach:1.8,attack:1.1,risk:.9,terrain:.6,cohesion:.7,flank:1.5,support:.7,retreat:.15}),
 support:Object.freeze({approach:.8,attack:.55,risk:1.4,terrain:.7,cohesion:1,flank:0,support:2.5,retreat:.25}),
 retreat:Object.freeze({approach:1.1,attack:.85,risk:1.5,terrain:1,cohesion:.2,flank:0,support:.5,retreat:.5}),
 commander:Object.freeze({approach:1.2,attack:.85,risk:1.4,terrain:1,cohesion:1.2,flank:.6,support:1.5,retreat:.3})
});
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const id=x=>typeof x==="string"&&x.length>0&&x.length<=128;
const cell=x=>typeof x==="string"&&/^\d+,\d+$/.test(x);
const finite=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const validUnit=u=>u&&id(u.id)&&id(u.side)&&cell(u.cell)&&finite(u.hp,0,1e9)&&finite(u.maxHp,1,1e9)&&u.hp<=u.maxHp;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
function alertState(mode="immediate"){
 if(!["immediate","sight","firstAttack"].includes(mode))throw Error("警戒方式が不正");
 return {mode,alerted:mode==="immediate"};
}
function advanceAlert(state,event){
 if(!state||!["immediate","sight","firstAttack"].includes(state.mode)||typeof state.alerted!=="boolean")throw Error("警戒状態が不正");
 if(state.alerted||state.mode==="immediate")return {...state,alerted:true};
 const e=event??{};
 const hitTrigger=state.mode==="firstAttack"&&e.type==="attackStarted"&&e.attackerSide==="ally"&&e.defenderSide==="enemy"&&e.accepted===true;
 const sightTrigger=state.mode==="sight"&&e.type==="detected"&&e.observerSide==="enemy"&&e.detectedSide==="ally"&&e.confirmed===true;
 return {...state,alerted:hitTrigger||sightTrigger};
}
// Panic is a separate battle-local control state, not HP/STA withdrawal.
const panicPolicy=Object.freeze({enterBase:.25,trainingResistance:.10,exit:.45});
function panicState(actor,training=.5){
 if(actor.side!=="enemy"||!finite(actor.currentMorale,0,1))return false;
 return actor.aiPanic===true?actor.currentMorale<panicPolicy.exit:actor.currentMorale<=panicPolicy.enterBase-panicPolicy.trainingResistance*training+1e-9
}
function plan(input){
 const {actor,units,visibleIds,reachable,distance,canAttack,forecast,alert,profile="assault",anchor=null,guardRadius=2,fallback=null,objective=null,training=.5,morale=1,terrain=()=>({}),danger=()=>0,supportOptions=()=>[],tacticOptions=()=>[],areaOptions=()=>[],routeDistance=null,recovery=null,relief=null,areHostile=null,areFriendly=null}=input??{};
 if(!validUnit(actor))throw Error("行動者データが不正");
 const stay=reason=>({actorId:actor.id,moveTo:actor.cell,path:[actor.cell],moveCost:0,action:"wait",targetId:null,reason,score:0});
 if(actor.hp<=0||actor.acted||actor.waited)return stay("行動不可");
 if(!alert||typeof alert.alerted!=="boolean")throw Error("警戒状態が必要");
 if(!alert.alerted)return stay("未警戒");
 if(!own(presets,profile)||!finite(training,0,1)||!finite(morale,0,1)||!Number.isInteger(guardRadius)||guardRadius<0)throw Error("AI設定が不正");
 if(!Array.isArray(units)||!Array.isArray(visibleIds)||typeof distance!=="function"||typeof canAttack!=="function"||typeof forecast!=="function"||!(reachable?.distance instanceof Map)||!(reachable?.previous instanceof Map))throw Error("共通処理の入力が不足");
 if(units.some(u=>!validUnit(u))||new Set(units.map(u=>u.id)).size!==units.length)throw Error("ユニットデータが不正");
 if([anchor,fallback,objective].some(x=>x!==null&&!cell(x)))throw Error("目標セルが不正");
 if(reachable.distance.get(actor.cell)!==0)throw Error("移動起点が不正");
 if((areHostile===null)!==(areFriendly===null)||areHostile!==null&&(typeof areHostile!=="function"||typeof areFriendly!=="function"))throw Error("陣営関係判定は両方必要");
 const hostile=areHostile??((a,b)=>a.side!==b.side),friendly=areFriendly??((a,b)=>a.side===b.side);
 const w=presets[profile],known=new Set(visibleIds),allies=units.filter(u=>u.hp>0&&u.id!==actor.id&&friendly(actor,u)),enemies=units.filter(u=>u.hp>0&&u.id!==actor.id&&known.has(u.id)&&hostile(actor,u));
 const occupied=new Set(units.filter(u=>u.id!==actor.id&&u.hp>0).map(u=>u.cell));
 const dist=(a,b)=>{const n=distance(a,b);if(n===Infinity)return n;if(!finite(n,0,1e9))throw Error("距離が不正");return n};
 const route=(a,b)=>{if(!routeDistance)return dist(a,b);const n=routeDistance(a,b,actor);return n===Infinity||finite(n,0,1e9)?n:dist(a,b)};
 const nearest=(a,us)=>us.length?Math.min(...us.map(u=>dist(a,u.cell))):0;
 const approachMetric=a=>enemies.length?Math.min(...enemies.map(u=>route(a,u.cell))):0;
 const delta=(old,n)=>Number.isFinite(old)&&Number.isFinite(n)?clamp(old-n,-20,20):Number.isFinite(n)?5:Number.isFinite(old)?-5:0;
 const retreatAt=w.retreat*(1+(1-morale)*.6),oldRetreat=w.retreat>0&&actor.hp/actor.maxHp<=retreatAt&&enemies.length>0;
 // Recovery is opt-in from the common battle host; the old API keeps its behavior.
 if(recovery!==null&&(!finite(recovery.staRatio,0,1)||!finite(recovery.restGain,0,1)))throw Error("回復判断不正");
 const tired=!!recovery&&(recovery.staRatio<=.3||(actor.aiWithdrawal==="fatigue"&&recovery.staRatio<.65));
 const hpRatio=actor.hp/actor.maxHp,injuryEnter=Math.max(.15,retreatAt),injuryExit=Math.min(.9,injuryEnter+.15);
 const medicineGain=recovery?.medicineGain??0;if(!finite(medicineGain,0,1))throw Error("傷薬回復量不正");
 const wounded=!!recovery&&!w.stationary&&(enemies.length>0||medicineGain>0)&&(oldRetreat||hpRatio<=injuryEnter||(actor.aiWithdrawal==="injury"&&hpRatio<injuryExit));
 const recoveryMode=tired?"fatigue":wounded?"injury":null,panic=panicState(actor,training),retreating=panic||oldRetreat||!!recoveryMode;
 const threats=k=>enemies.filter(u=>canAttack(u,{...actor,cell:k}));
 const exposureAt=k=>threats(k).reduce((sum,u)=>{const f=forecast(u,{...actor,cell:k});return sum+(finite(f?.expectedDamage,0,1e9)?f.expectedDamage:finite(f?.damage,0,1e9)&&finite(f?.hitChance,0,1)?f.damage*f.hitChance:0)},0);
 if(relief!==null&&(!Array.isArray(relief.cells)||!relief.cells.length||!relief.cells.every(cell)||!Number.isInteger(relief.radius)||relief.radius<0||relief.radius>8))throw Error("救援目標不正");
 const lure=!retreating?enemies.find(u=>u.id===actor.tauntedBy):null;
 const reliefMetric=k=>relief?Math.max(0,Math.min(...relief.cells.map(t=>dist(k,t)))-relief.radius):0;
 const rescue=!!relief&&reliefMetric(actor.cell)>0;
 const home=anchor??actor.cell,originHome=dist(actor.cell,home),startMetric=approachMetric(actor.cell),startThreat=nearest(actor.cell,enemies);
 function pathTo(k){
  const path=[k],seen=new Set(path);
  while(k!==actor.cell){const p=reachable.previous.get(k);if(!cell(p)||seen.has(p)||!finite(reachable.distance.get(p),0,1e9)||reachable.distance.get(p)>=reachable.distance.get(k))return null;if(occupied.has(p)&&p!==actor.cell)return null;seen.add(p);path.unshift(p);k=p}
  return path;
 }
 function baseScore(k,cost){
  const d=terrain(k,actor)??{},def=finite(d.defenseBonus,-1000,1000)?d.defenseBonus:0,avoid=finite(d.avoidBonus,-1000,1000)?d.avoidBonus:0;
  const risk=danger(k,actor,enemies);const exposure=finite(risk,0,1e9)?risk/actor.maxHp:0;
  const nearFriends=allies.filter(u=>dist(k,u.cell)<=2).length;
  let s=w.terrain*(clamp(def,-10,10)*.5+clamp(avoid,-50,50)*.04)-w.risk*(.6+training)*exposure*8+w.cohesion*Math.min(3,nearFriends)*(.4+training);
  if(w.guard)s-=dist(k,home)*.8;
  if(objective&&!retreating&&!rescue&&!lure)s+=delta(dist(actor.cell,objective),dist(k,objective))*1.3;
  if(panic){
   // Flee current danger; prefer regrouping but do not force a specific destination.
   s-=threats(k).length*9+Math.min(5,exposureAt(k)/Math.max(1,actor.hp))*12;
   s+=clamp(nearest(k,enemies)-startThreat,-20,20)*2;
   s+=Math.min(3,allies.filter(u=>u.aiPanic!==true&&dist(k,u.cell)<=2).length)*3;
   s+=clamp(d.defensePercent??0,0,100)*.15;
  }else if(retreating){
   if(recoveryMode){
    // Immediate attack exposure, cover and friendly proximity matter more than distance alone.
    const count=threats(k).length,exposure=exposureAt(k)/Math.max(1,actor.hp);
    s-=count*4+Math.min(5,exposure)*8;
    s+=Math.min(3,nearFriends)*1.5+clamp(d.defensePercent??0,0,100)*.20+clamp(def,0,10)*.35;
    s+=delta(nearest(k,enemies),startThreat)*.7;
    if(fallback)s+=delta(route(actor.cell,fallback),route(k,fallback))*3.5+(k===fallback?2:0);
   }else{s+=delta(nearest(k,enemies),startThreat)*4;if(fallback)s+=delta(route(actor.cell,fallback),route(k,fallback))*3.5}
  }
  else if(lure)s+=6*delta(route(actor.cell,lure.cell),route(k,lure.cell));
  else if(rescue)s+=(4.5+w.approach*.5)*delta(reliefMetric(actor.cell),reliefMetric(k))+(reliefMetric(k)===0?3:0);
  else s+=w.approach*delta(startMetric,approachMetric(k));
  return s-cost*.08;
 }
 const candidates=[];
 for(const [k,cost] of reachable.distance){
  if(!cell(k)||!finite(cost,0,1e9)||(!actor.moved&&finite(actor.move,0,1e9)&&cost>actor.move)||occupied.has(k)||(k!==actor.cell&&(cost<=0||w.stationary||actor.moved)))continue;
  if(w.guard&&dist(k,home)>Math.max(guardRadius,originHome))continue;
  const path=pathTo(k);if(!path)continue;
  const b=baseScore(k,cost),add=(action,targetId,score,reason,abilityId=null)=>candidates.push({actorId:actor.id,moveTo:k,path,moveCost:cost,action,targetId,abilityId,score,reason,...(recovery?{recoveryMode}: {}),...(lure?{tauntTargetId:lure.id}:{}),...(finite(actor.currentMorale,0,1)?{panic}: {})});
  if(panic){
   add("wait",null,b,"パニック・危険回避");
   if(threats(k).length===0)add("rally",null,b+4,"パニック・統制回復");
   continue
  }
  add("wait",null,b,recoveryMode?"戦術的後退（"+(tired?"疲労":"負傷")+"）":retreating?"後退・危険回避":lure?"挑発への反応":rescue?"部隊救援へ移動":k===actor.cell?"位置維持":"任務・接近");
  if(recoveryMode&&tired&&recovery.restGain>0&&threats(k).length===0)add("rest",null,b+3+5*recovery.restGain,"安全地点で休息");
  if(recovery&&medicineGain>0&&(hpRatio<=.5||recoveryMode==="injury")&&threats(k).length===0&&!lure)add("medicine",actor.id,b+4+12*medicineGain,"安全地点で傷薬","medicine");
  if(retreating)continue;
  const placed={...actor,cell:k,moved:!!actor.moved||k!==actor.cell};
  for(const target of (lure?[lure]:enemies)){
   if(!canAttack(placed,target))continue;
   const f=forecast(placed,target);
   if(!f||!finite(f.hitChance,0,1)||!finite(f.damage,0,1e9)||!finite(f.counterExpected,0,1e9))continue;
   // Prefer the shared combat forecast (critical/preemptive effects included).
   // Older adapters may still provide only normal damage and hit chance.
   const kill=finite(f.killChance,0,1)?f.killChance:f.damage>=target.hp?f.hitChance:0,
    expected=finite(f.expectedDamage,0,1e9)?Math.min(target.hp,f.expectedDamage):Math.min(f.damage,target.hp)*f.hitChance;
   const flank=allies.filter(u=>dist(u.cell,target.cell)===1&&u.cell!==k).length;
   const s=b+(lure?10:0)+w.attack*(2+expected/target.maxHp*12+kill*8+(finite(f.supportBonus,0,3)?f.supportBonus:0))-w.risk*(.6+training)*f.counterExpected/actor.maxHp*13+w.flank*Math.min(3,flank)*(.4+training);
   add("attack",target.id,s,kill>0?"撃破候補":"攻撃予測");
  }
  // Tactics compete on the same legal movement/action candidates; never divert an active rescue or a lure.
  if(!lure&&!rescue){
   const tactics=tacticOptions(placed,allies,enemies);if(!Array.isArray(tactics))throw Error("計略候補不正");
   for(const t of tactics){
    if(!t||!id(t.abilityId)||![...allies,...enemies].some(u=>u.id===t.targetId)||!finite(t.utility,0,1)||t.utility===0)continue;
    add("tactic",t.targetId,b+w.support*10*t.utility,"士気計略候補",t.abilityId)
   }
  }
  if(!lure&&!rescue){
   const areas=areaOptions(placed,enemies);if(!Array.isArray(areas))throw Error("範囲攻撃候補不正");
   for(const t of areas){
    if(!t||!id(t.abilityId)||!cell(t.anchor)||!Number.isInteger(t.targetCount)||t.targetCount<2||!finite(t.damageRatio,0,t.targetCount)||!finite(t.kills,0,t.targetCount)||!finite(t.counterRatio,0,t.targetCount)||!finite(t.cost,0,149))continue;
    const value=w.attack*(2+t.damageRatio*12+t.kills*8)-w.risk*(.6+training)*t.counterRatio*13-.8*t.cost;
    if(value>0)candidates.push({actorId:actor.id,moveTo:k,path,moveCost:cost,action:"area",targetId:null,abilityId:t.abilityId,areaAnchor:t.anchor,score:b+value,reason:"範囲攻撃候補",...(recovery?{recoveryMode}:{}),...(finite(actor.currentMorale,0,1)?{panic}:{})})
   }
  }
  const support=lure?[]:supportOptions(placed,allies);
  if(!Array.isArray(support))throw Error("支援候補が不正");
  for(const a of support){
   if(!a||!id(a.abilityId)||!allies.some(u=>u.id===a.targetId)||!finite(a.utility,0,1)||a.utility===0)continue;
   add("support",a.targetId,b+w.support*(3+10*a.utility),"支援候補",a.abilityId);
  }
 }
 if(!candidates.length)return stay("合法候補なし");
 candidates.sort((a,b)=>b.score-a.score||a.moveCost-b.moveCost||cmp(a.moveTo,b.moveTo)||cmp(a.action,b.action)||cmp(a.targetId??"",b.targetId??"")||cmp(a.abilityId??"",b.abilityId??""));
 return candidates[0];
}
return {presets,alertState,advanceAlert,plan,panicPolicy,panicState};
};
const api=createEnemyAI();
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaEnemyAI=api;
})(typeof globalThis!=="undefined"?globalThis:this);
