// Multi-faction NPC planner and phase driver. Shared AI/combat/terrain; opt-in only.
(function(root){
"use strict";
const need=(v,m)=>{if(!v)throw Error(m)},alive=u=>Number.isFinite(u.hp)&&u.hp>0;
function create({factions,turnOrder,map,ai,combat,readUnits,distance,settings=()=>({}),visibleIds=(a,units)=>units.filter(alive).map(u=>u.id),zocEnabled=true,planOverride=null}){
 need(factions&&map&&ai&&combat&&typeof readUnits==="function"&&typeof distance==="function"&&Array.isArray(turnOrder)&&turnOrder[0]===factions.player&&new Set(turnOrder).size===turnOrder.length,"多陣営AI設定不正");
 const get=()=>{const us=readUnits();need(Array.isArray(us)&&new Set(us.map(u=>u.id)).size===us.length&&us.every(u=>turnOrder.includes(u.factionId)),"多陣営個体設定不正");return us};
 const zocSources=(actor,cell,us=get())=>{const adjacent=new Set(map.neighbors(cell));return us.filter(u=>alive(u)&&u.id!==actor.id&&factions.areHostile(actor,u)&&u.range>=1&&(u.minRange??1)<=1&&adjacent.has(u.cell)).map(u=>u.id)};
 function plan(actorId){
  const us=get(),actor=us.find(u=>u.id===actorId);need(actor&&alive(actor)&&!factions.playerControlled(actor)&&!actor.acted,"NPC行動不可");
  if(planOverride){const p=planOverride(actorId);need(p?.actorId===actorId,"外部AI行動者不正");return p}
  const cfg=settings(actor)??{},cls=actor.terrainClassId??actor.movementClass??"infantry";
  const reachable=map.reachable(actor.cell,actor.moved?0:actor.move,cls,k=>us.some(u=>alive(u)&&u.id!==actor.id&&u.cell===k),actor.moveCostDiscount??0,k=>zocEnabled&&zocSources(actor,k,us).length>0);
  const visible=visibleIds(actor,us);need(Array.isArray(visible),"視認個体一覧不正");
  const result=ai.plan({...cfg,actor,units:us,visibleIds:visible,reachable,distance,canAttack:combat.canAttack,forecast:(a,b)=>combat.forecast(a,b),alert:cfg.alert??{alerted:true},terrain:k=>map.effect(k,cls),areHostile:factions.areHostile,areFriendly:factions.areFriendly});
  return result;
 }
 let busy=false;
 // The battle host owns confirmed movement, exchange, recovery, event and save mutations.
 // Snapshot the eligible IDs at the start of the entire NPC cycle so new waves cannot act early.
 async function runNpcCycle({beginPhase=async()=>{},execute,endPhase=async()=>{},battleEnded=()=>false,includeEmptyPhase=()=>false,repeatActor=()=>false}){
  need(!busy&&typeof execute==="function","NPCフェーズ処理中または実行処理未接続");busy=true;
  const roster=get().filter(u=>alive(u)&&!factions.playerControlled(u)).map(u=>({id:u.id,factionId:u.factionId})),done=new Set(),report=[];
  try{
   for(const factionId of turnOrder.slice(1)){
    if(battleEnded())break;
    const phaseIds=roster.filter(r=>r.factionId===factionId).map(r=>r.id);
    if(!phaseIds.some(id=>get().some(u=>u.id===id&&alive(u)&&u.factionId===factionId))&&!includeEmptyPhase(factionId))continue;
    await beginPhase(factionId,phaseIds.slice());
    for(const id of phaseIds){
     if(battleEnded())break;
     const actor=get().find(u=>u.id===id);
     if(!actor||!alive(actor)||actor.acted||actor.factionId!==factionId||done.has(id))continue;
     for(let count=0;count<2;count++){
      const current=get().find(u=>u.id===id);if(battleEnded()||!current||!alive(current)||current.acted||current.factionId!==factionId)break;
      const action=plan(id),result=await execute(action,{factionId,actorId:id});
      need(result?.accepted===true||battleEnded(),"NPC行動確定失敗: "+id);
      report.push({factionId,actorId:id,action:action.action,targetId:action.targetId??null});
      if(count===1||battleEnded()||repeatActor(action,result)!==true)break;
     }
     done.add(id);
    }
    await endPhase(factionId);
   }
   return report;
  }finally{busy=false}
 }
 return {plan,zocSources,runNpcCycle,isBusy:()=>busy};
}
const api={create};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaFactionAI=api;
})(typeof globalThis!=="undefined"?globalThis:this);
