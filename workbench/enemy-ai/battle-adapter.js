// 作業中／未採用／公開機能から未接続。地形v3＋部隊/個人AIの同期試験実行。
(function(root){const A=typeof module!=="undefined"&&module.exports?require('./engine.js'):root.ValdiaEnemyAI,S=typeof module!=="undefined"&&module.exports?require('./squad.js'):root.ValdiaSquadAI;const createRuntimeAPI=function createRuntimeAPI(A,S){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,m)=>{if(!v)throw Error(m)},own=(o,k)=>Object.hasOwn(o,k),integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function create({map,config,readUnits,visibleIds,canAttack,forecast,execute,danger=()=>0,supportOptions=()=>[],tacticOptions=()=>[],areaOptions=()=>[],routeDistance=null,isBlocked=()=>false,stopsAt=()=>false,battleEnded=()=>false,defaults={},skillVariants=()=>[],recoveryInfo=()=>null,onRelief=()=>{},savedCheckpoint=null,futureEnemyIds=[],externalFactionCycle=false,areHostile=null,areFriendly=null}){
 need(map&&typeof map.reachable==="function"&&typeof map.neighbors==="function"&&typeof map.effect==="function","地形アダプターが必要");
 need([readUnits,visibleIds,canAttack,forecast,execute,danger,supportOptions,tacticOptions,areaOptions,isBlocked,battleEnded].every(x=>typeof x==="function"),"実行側の処理が不足");
 const hostile=areHostile??((a,b)=>a.side!==b.side&&a.side!=="neutral"&&b.side!=="neutral"),friendly=areFriendly??((a,b)=>a.side===b.side);
 const ctl=S.create(config),groupMembers=new Set(ctl.config.groups.flatMap(g=>g.members));let state=ctl.initial(),phase="ally",spent=new Set(),busy=false;const relieved=new Set(),reliefBoosted=new Set(),hasRelief=ctl.config.groups.some(g=>g.mission.reliefGroupId);
 function units(){
  const us=clone(readUnits());need(Array.isArray(us)&&new Set(us.map(u=>u.id)).size===us.length,"配置IDが重複");
  const occupied=new Set();for(const u of us){
   need(u&&typeof u.id==="string"&&["ally","enemy","neutral"].includes(u.side)&&typeof u.cell==="string"&&Number.isFinite(u.hp)&&Number.isFinite(u.maxHp)&&u.hp>=0&&u.hp<=u.maxHp&&u.maxHp>0&&integer(u.move,0,80),"配置データ不正");
   map.getCell(u.cell);
   if(u.hp>0){need(!occupied.has(u.cell),"生存個体の重複配置");occupied.add(u.cell);need(map.effect(u.cell,u.terrainClassId??u.movementClass??"infantry").canEnter,"進入不可マスに配置: "+u.id)}
  }
  return us
 }
 const initial=units();need(Array.isArray(futureEnemyIds)&&new Set(futureEnemyIds).size===futureEnemyIds.length&&futureEnemyIds.every(id=>groupMembers.has(id)),"増援部隊ID不正");const future=new Set(futureEnemyIds);for(const id of groupMembers)need(future.has(id)||initial.some(u=>u.id===id&&u.side==="enemy"),"部隊の配置IDが存在しない: "+id);
 // Persist only at an idle ally-turn boundary; never serialize an in-flight AI plan.
 const reliefGroups=new Set(ctl.config.groups.map(g=>g.id));
 const enemyIds=new Set(initial.filter(u=>u.side==="enemy").map(u=>u.id));
 const validIds=(list,allowed)=>Array.isArray(list)&&new Set(list).size===list.length&&list.every(k=>allowed.has(k));
 if(savedCheckpoint!==null){
  const c=savedCheckpoint;
  need(c&&c.version===1&&c.phase==="ally"&&JSON.stringify(c.config)===JSON.stringify(ctl.config)&&validIds(c.spent,enemyIds)&&validIds(c.relieved,enemyIds)&&validIds(c.reliefBoosted,reliefGroups),"敵AI中断保存不正");
  const restored=ctl.restore(c.state);
  need(!restored.ended&&!battleEnded(),"終了済み戦闘は復元不可");
  state=restored;spent=new Set(c.spent);for(const k of c.relieved)relieved.add(k);for(const k of c.reliefBoosted)reliefBoosted.add(k);
 }
 function checkpoint(){
  need(!busy&&phase==="ally"&&!state.ended&&!battleEnded(),"敵AI処理中または戦闘終了のため中断保存不可");
  return {version:1,config:clone(ctl.config),phase,state:clone(state),spent:[...spent],relieved:[...relieved],reliefBoosted:[...reliefBoosted]};
 }
 // Geometry comes from the same v3 map adapter; geometric distance ignores terrain.
 // Cache only target-centered distance maps, for one planning step.
 function distanceFor(){
  const cache=new Map();
  return (a,b)=>{if(!cache.has(b)){const ds=new Map([[b,0]]),q=[b];for(let i=0;i<q.length;i++)for(const n of map.neighbors(q[i]))if(!ds.has(n)){ds.set(n,ds.get(q[i])+1);q.push(n)}cache.set(b,ds)}return cache.get(b).get(a)??Infinity}
 }
 function syncEnd(){if(battleEnded()&&!state.ended)state=ctl.advance(state,{type:"battleEnded",confirmed:true});if(state.ended)phase="ended"}
 function notify(e){
  syncEnd();if(state.ended)return snapshot();
  if(e?.type==="attackStarted"){
   const us=units(),a=us.find(u=>u.id===e.actorId),d=us.find(u=>u.id===e.defenderId);
   if(!a||!d||a.hp<=0||d.hp<=0||(areHostile?!areHostile(a,d):a.side===d.side||a.side==="neutral"||d.side==="neutral")||e.accepted!==true||!canAttack(a,d))return snapshot();
   state=ctl.advance(state,{type:"attackStarted",actorId:a.id,defenderId:d.id,attackerSide:a.side,defenderSide:d.side,accepted:true,...(externalFactionCycle?{hostile:true}:{})})
  }else if(e?.type==="loss"){
   const d=units().find(u=>u.id===e.actorId);if(d&&d.hp===0)state=ctl.advance(state,{type:"loss",actorId:d.id,confirmed:true})
  }else if(e?.type==="detected"&&externalFactionCycle){const us=units(),observer=us.find(u=>u.id===e.observerId),target=us.find(u=>u.id===e.detectedId);if(observer?.hp>0&&target?.hp>0&&observer.side==="enemy"&&hostile(observer,target)&&e.confirmed===true)state=ctl.advance(state,{type:"detected",confirmed:true,hostile:true})
  }else if(["detected","proximity","signal"].includes(e?.type)){state=ctl.advance(state,e)}
  return snapshot()
 }
 function snapshot(){return {state:clone(state),phase,spent:[...spent],...(hasRelief?{relieved:[...relieved]}:{})}}
 function beginEnemyTurn(){
  need(!busy,"行動処理中");syncEnd();if(phase==="ended")return false;need(phase==="ally","敵ターンは開始済み");
  if(!state.alerted){state=ctl.advance(state,{type:"round",round:state.round+1});return false}
  spent=new Set();phase="enemy";return true
 }
 function reliefFor(actor,us,settings){
  if(!settings.reliefGroupId||relieved.has(actor.id))return null;
  const group=ctl.config.groups.find(g=>g.id===settings.reliefGroupId);need(group,"救援部隊参照不正");
  const cells=us.filter(u=>friendly(actor,u)&&u.hp>0&&group.members.includes(u.id)).map(u=>u.cell);
  return cells.length?{groupId:group.id,cells,radius:settings.reliefRadius??2,mode:"relief"}:{groupId:group.id,cells:settings.fallback?[settings.fallback]:[],radius:0,mode:"fallback"};
 }
 function planFor(actor,us){
  const cls=actor.terrainClassId??actor.movementClass??"infantry",dist=distanceFor(),blocked=k=>us.some(u=>u.id!==actor.id&&u.hp>0&&u.cell===k)||isBlocked(k,actor,us),stop=k=>stopsAt(k,actor,us);
  const visible=visibleIds(actor,us);need(Array.isArray(visible),"可視対象一覧が不正");
  const settings={...defaults,...ctl.missionFor(actor.id,actor.ai??{})};
  const relief=actor.falseReport===true?null:reliefFor(actor,us,settings);
  function candidate(v=null){
   const budget=v?.kind==="range"?0:actor.moved?0:Math.min(80,actor.move+(v?.moveAdd??0));
   const reach=map.reachable(actor.cell,budget,cls,blocked,actor.moveCostDiscount??0,stop),view={...actor,move:v?.kind==="range"?actor.move:budget,sp:(actor.sp??0)-(v?.kind==="move"?v.cost:0)};
   if(v?.kind==="range")view.range=actor.range+v.rangeAdd;
   const forecastHere=v?.kind==="range"?v.forecast:forecast;
   const result=A.plan({...settings,...(Number.isFinite(actor.currentMorale)?{morale:actor.currentMorale}:{}),actor:view,units:us.filter(u=>u.side!=="neutral"),visibleIds:visible,reachable:reach,distance:dist,canAttack,forecast:forecastHere,alert:{alerted:state.alerted},terrain:k=>map.effect(k,cls),danger,supportOptions,tacticOptions,areaOptions:v?.kind==="range"?()=>[]:areaOptions,routeDistance,recovery:recoveryInfo(actor),relief:relief?.cells.length?relief:null,...(externalFactionCycle?{areHostile:hostile,areFriendly:friendly}:{})});
   need(result.path[0]===actor.cell&&result.path.at(-1)===result.moveTo&&reach.distance.get(result.moveTo)===result.moveCost,"AIの移動先が不正");
   for(let j=1;j<result.path.length;j++){const k=result.path[j],p=result.path[j-1];need(!blocked(k)&&map.neighbors(p).includes(k)&&map.effect(k,cls).canEnter&&reach.previous.get(k)===p,"AIの移動経路が不正")}
   const target=us.find(u=>u.id===result.targetId&&(externalFactionCycle?hostile(actor,u):u.side==="ally")&&u.hp>0);
   if(result.action==="attack")need(target&&visible.includes(target.id)&&canAttack({...view,cell:result.moveTo,moved:actor.moved||result.moveTo!==actor.cell},target),"攻撃対象が不正");
   if(!v)return result;
   if(v.kind==="move"&&result.moveCost<=actor.move)return null;
   if(v.kind==="range"&&(result.action!=="attack"||result.moveTo!==actor.cell||canAttack(actor,target)))return null;
   // A skill must beat the existing mission score after accounting for SP.
   return {...result,score:result.score-.8*v.cost,moveSkillIds:v.kind==="move"?[v.id]:[],rangeSkillId:v.kind==="range"?v.id:null};
  }
  let best=candidate();
  if(!best.panic&&!actor.moved&&!actor.acted){
   const variants=skillVariants(actor);need(Array.isArray(variants),"AIスキル候補不正");
   for(const v of variants){
    need(v&&typeof v.id==="string"&&integer(v.cost,0,actor.sp??0)&&((v.kind==="move"&&integer(v.moveAdd,1,80))||(v.kind==="range"&&actor.range>0&&integer(v.rangeAdd,1,80)&&typeof v.forecast==="function")),"AIスキル候補不正");
    const p=candidate(v);if(p&&p.score>best.score+1e-6)best=p
   }
  }
  return relief?{...best,reliefGroupId:relief.groupId,reliefMode:relief.mode}:best
 }
 // Read-only context after movement: use the current visibility and original mission's personality.
 function attackContext(actorId){
  const us=units(),actor=us.find(u=>u.id===actorId&&u.side==="enemy"&&u.hp>0);
  if(!actor||(!externalFactionCycle&&phase!=="enemy")||!ctl.eligible(state,actor))return null;
  const settings={...defaults,...ctl.missionFor(actor.id,actor.ai??{})},w=A.presets[settings.profile??"assault"];
  need(w,"AI設定が不正");const visible=visibleIds(actor,us);need(Array.isArray(visible),"可視対象一覧が不正");
  return {visibleIds:visible.filter(id=>us.some(u=>u.id===id&&(externalFactionCycle?hostile(actor,u):u.side==="ally")&&u.hp>0)),attack:w.attack,risk:w.risk,flank:w.flank,training:settings.training??.5}
 }
 function hasPendingRelief(id){
  const us=units(),actor=us.find(u=>u.id===id&&u.side==="enemy"&&u.hp>0);
  if(!actor)return false;
  const settings={...defaults,...ctl.missionFor(actor.id,actor.ai??{})};
  return reliefFor(actor,us,settings)?.mode==="relief"
 }
 function nextPlan(){
  syncEnd();if(phase!=="enemy")return null;
  const us=units(),actor=us.find(u=>u.side==="enemy"&&!spent.has(u.id)&&ctl.eligible(state,u));
  if(!actor){phase="ally";state=ctl.advance(state,{type:"round",round:state.round+1});return null}
  return {actor,plan:planFor(actor,us)}
 }
 function complete(plan,actor,result){
  need(result&&typeof result.accepted==="boolean"&&typeof result.then!=="function","確定した実行結果が必要");
  if(!externalFactionCycle&&result.accepted&&plan.action==="attack"&&(!result.action||result.action==="attack"))state=ctl.advance(state,{type:"attackStarted",actorId:actor.id,defenderId:result.targetId??plan.targetId,attackerSide:"enemy",defenderSide:"ally",accepted:true});
  const current=units(),actual=current.find(u=>u.id===actor.id);
  if(result.accepted&&actual?.hp>0&&plan.reliefGroupId&&!plan.recoveryMode&&!plan.panic&&!plan.tauntTargetId){
   const settings={...defaults,...ctl.missionFor(actor.id,actor.ai??{})},relief=reliefFor(actual,current,settings),dist=distanceFor();
   if(relief&&(!relief.cells.length||relief.cells.some(k=>dist(actual.cell,k)<=relief.radius))){
    relieved.add(actor.id);if(relief.mode==="relief"&&!reliefBoosted.has(relief.groupId)){reliefBoosted.add(relief.groupId);onRelief({actorId:actor.id,groupId:relief.groupId})}
   }
  }
  for(const u of current)if(u.hp===0&&groupMembers.has(u.id))state=ctl.advance(state,{type:"loss",actorId:u.id,confirmed:true});
  syncEnd();return {plan,result:clone(result),phase}
 }
 function step(){
  need(!busy,"行動処理中");const next=nextPlan();if(!next)return null;
  const {actor,plan}=next;busy=true;spent.add(actor.id);
  try{return complete(plan,actor,execute(plan,clone(actor)))}finally{busy=false}
 }
 async function stepAsync(executeAsync,repeatActor=()=>false){
  need(!busy&&typeof executeAsync==="function","行動処理中または非同期実行処理不足");const next=nextPlan();if(!next)return null;
  const {actor,plan}=next;busy=true;spent.add(actor.id);
  try{const out=await executeAsync(plan,clone(actor)),completed=complete(plan,actor,out);if(phase==="enemy"&&out.accepted&&repeatActor(plan,out)===true)spent.delete(actor.id);return completed}
  finally{busy=false}
 }
 function externalPlan(actorId){need(externalFactionCycle&&!busy&&phase==="ally","外部陣営AI未対応");const us=units(),actor=us.find(u=>u.id===actorId&&u.side==="enemy"&&u.hp>0&&!u.acted);need(actor,"外部陣営個体不正");if(!ctl.eligible(state,actor))return {actorId,moveTo:actor.cell,path:[actor.cell],moveCost:0,action:"wait",targetId:null,inactive:true};return planFor(actor,us)}
 function completeExternalAction(plan,result){need(externalFactionCycle&&!busy&&phase==="ally","外部陣営確定未対応");return complete(plan,{id:plan.actorId},result)}
 function completeExternalRound(){need(externalFactionCycle&&!busy&&phase==="ally","外部陣営ターン未対応");syncEnd();if(!state.ended)state=ctl.advance(state,{type:"round",round:state.round+1});return snapshot()}
 return {snapshot,checkpoint,notify,beginEnemyTurn,step,stepAsync,attackContext,hasPendingRelief,groupFor:ctl.groupFor,completeExternalRound,externalPlan,completeExternalAction,missionFor:ctl.missionFor};
}
return {create};
};const api=createRuntimeAPI(A,S);if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaEnemyRuntime=api;})(typeof globalThis!=="undefined"?globalThis:this);
