// 作業中／未採用／正式本体未接続。
(function(root){const M=typeof module!=="undefined"&&module.exports?require('./model.js'):root.ValdiaStage;const api=(function createStageRuntime(M){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,m)=>{if(!v)throw Error(m)},id=x=>typeof x==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(x),own=(o,k)=>Object.hasOwn(o,k),int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
function finalizeDeployment(stage,choices,rules,characters,availableIds,levels,{factionTrial=false}={}){
 need(stage?.factionConfig===undefined||factionTrial===true,"多陣営戦は実戦ホスト接続前です");
 const v=M.open(stage,rules,characters),d=v.data;
 need(v.squad!==null,"空の部隊があります");
 need(d.placements.every(p=>own(characters,p.characterId)&&characters[p.characterId].faction===p.side),"配置人物未登録または陣営不一致");
 need(!v.warnings.some(w=>w.includes("警戒区域未登録")||w.includes("人物未登録")),"未解決の参照があります");
 need(d.placements.filter(p=>p.side==="ally").every(p=>availableIds.includes(p.characterId)),"固定人物が出撃できません");
 M.validateDeployment(d,choices,rules,characters,availableIds);
 const used=new Set([...d.placements.map(p=>p.id),...v.reinforcementWaves.flatMap(w=>w.action.units.map(u=>u.id))]);
 const free=choices.map(c=>{
  const lv=levels[c.characterId];need(int(lv,1,50),"出撃人物の現在Lvが不正: "+c.characterId);
  let uid="deploy-"+c.characterId;while(used.has(uid))uid+="-x";used.add(uid);
  return {id:uid,characterId:c.characterId,side:"ally",cell:c.cell,level:lv,movementClass:characters[c.characterId].movementClass,group:null,...(v.factionRoster?{factionId:v.factionRoster.playerFactionId,persistent:true}:{})}
 });
 return {stageId:d.id,designVersion:d.designVersion,placements:[...d.placements,...free],squad:clone(v.squad),zones:clone(d.zones),events:clone(d.events),reinforcementWaves:clone(v.reinforcementWaves),victory:clone(d.victory),defeat:clone(d.defeat)}
}
function outcome(stage,battle){
 need(battle&&Array.isArray(battle.units)&&int(battle.completedRounds,0,9999)&&Array.isArray(battle.defeatedCharacterIds),"勝敗判定状態が不正");
 need(typeof battle.pendingEnemyReinforcement==="boolean","増援予定を明示してください");
 const factions=battle.factions??null,sideMatch=(u,side)=>factions?(side==="ally"?factions.playerControlled(u):factions.relation(factions.player,u.factionId)==="hostile"):u.side===side;
 const goalMatch=(u,g)=>g.factionId!==undefined?u.factionId===g.factionId:sideMatch(u,g.side);
 const us=battle.units;need(us.every(u=>u&&["ally","enemy","neutral"].includes(u.side)&&Number.isFinite(u.hp)&&u.hp>=0&&typeof u.cell==="string"&&typeof u.characterId==="string"),"戦闘状態不正");
 function met(g){
  switch(g.type){
   case "allEnemies":return !battle.pendingEnemyReinforcement&&!us.some(u=>sideMatch(u,"enemy")&&u.hp>0);
   case "allAllies":return !us.some(u=>sideMatch(u,"ally")&&u.hp>0);
   case "defeatFaction":need(factions,"多陣営条件未接続");return factions.defeatedFaction(g.factionId,us,battle.pendingFactions??[]);
   case "defeatUnit":return us.some(u=>u.id===g.unitId&&u.hp===0);
   case "defeatCharacter":return battle.defeatedCharacterIds.includes(g.characterId)&&!us.some(u=>u.characterId===g.characterId&&u.hp>0);
   case "reachCell":return us.some(u=>goalMatch(u,g)&&u.hp>0&&u.cell===g.cell&&(!g.characterId||u.characterId===g.characterId)&&(!g.unitId||u.id===g.unitId));
   case "reachZone":{const z=stage.zones?.find(z=>z.id===g.zoneId);need(z,"到達区域未登録");const reached=us.filter(u=>goalMatch(u,g)&&u.hp>0&&z.cells.includes(u.cell));return g.characterIds?g.characterIds.every(id=>reached.some(u=>u.characterId===id)):reached.length>0}
   case "allOf":return g.goals.every(met);
   case "anyOf":return g.goals.some(met);
   case "surviveRounds":return battle.completedRounds>=g.round;
   default:throw Error("未対応勝敗条件")
  }
 }
 return met(stage.defeat)?"defeat":met(stage.victory)?"victory":null
}
function createEvents(events,handlers,saved=null){
 need(Array.isArray(events)&&new Set(events.map(e=>e.id)).size===events.length,"イベントID不正");
 const definitions=clone(events),byId=new Map(definitions.map(e=>[e.id,e])),once=new Set(),done=new Set();let busy=false,pending=null;
 if(saved){
  need(saved.version===1&&Array.isArray(saved.once)&&Array.isArray(saved.done)&&new Set(saved.once).size===saved.once.length&&new Set(saved.done).size===saved.done.length&&saved.once.every(x=>byId.get(x)?.once)&&saved.done.every(id),"イベント履歴不正");saved.once.forEach(x=>once.add(x));saved.done.forEach(x=>done.add(x))
 }
 const status=()=>({busy,pending:pending?{noticeId:pending.noticeId,eventIndex:pending.eventIndex,actionIndex:pending.actionIndex,action:pending.matches[pending.eventIndex]?.actions[pending.actionIndex]?.type??null}:null});
 function snapshot(){need(!busy&&!pending,"イベント完了まで保存できません");return {version:1,once:[...once],done:[...done]}}
 async function dispatch(notice){
  need(!busy,"イベント処理中");need(notice&&id(notice.noticeId),"確定通知IDが必要");
  if(notice.confirmed!==true)return {accepted:false,events:[]};
  if(done.has(notice.noticeId))return {accepted:true,duplicate:true,events:[]};
  const serial=JSON.stringify(notice);
  if(pending){need(pending.noticeId===notice.noticeId&&pending.noticeSerial===serial,"中断中の同じ通知を再開してください")}
  else{
   const matches=M.matchingEvents(definitions,notice,[...once]);
   for(const e of matches)for(const a of e.actions)need(typeof handlers[a.type]==="function","未接続イベント: "+a.type);
   pending={noticeId:notice.noticeId,noticeSerial:serial,matches,eventIndex:0,actionIndex:0,completed:[]};
  }
  busy=true;
  try{
   while(pending.eventIndex<pending.matches.length){
    const e=pending.matches[pending.eventIndex];
    while(pending.actionIndex<e.actions.length){
     const a=e.actions[pending.actionIndex],token=notice.noticeId+"/"+e.id+"/"+pending.actionIndex;
     const result=await handlers[a.type](clone(a),{token,notice:clone(notice),eventId:e.id});
     need(result===true,"イベント未完了: "+e.id+" / "+a.type);pending.actionIndex++
    }
    if(e.once)once.add(e.id);pending.completed.push(e.id);pending.eventIndex++;pending.actionIndex=0;
   }
   const completed=[...pending.completed];done.add(notice.noticeId);pending=null;return {accepted:true,events:completed}
  }finally{busy=false}
 }
 return {dispatch,snapshot,status}
}
return {finalizeDeployment,outcome,createEvents};
})(M);if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaStageRuntime=api;})(typeof globalThis!=="undefined"?globalThis:this);
