// Read-only view of initial placements. Never dispatch battle events or mutate a save.
export function createDeploymentInspection(input,spawn,passiveRules,combatRules){
 const {stage,characters,levels,rules}=input;
 const sideName={ally:"味方",enemy:"敵",neutral:"中立"},factionName=id=>stage.factionConfig?.factions.find(f=>f.id===id)?.name??id,goalSide=g=>g.factionId!==undefined?factionName(g.factionId):sideName[g.side],unitName=id=>{const p=[...stage.placements,...stage.events.flatMap(e=>e.actions.flatMap(a=>a.units??[]))].find(u=>u.id===id);return p?(characters[p.characterId]?.name??p.characterId)+"（"+id+"）":id};
 function placements(choices=[]){
  const used=new Set(stage.placements.map(p=>p.id));
  return [...stage.placements.map(p=>({...p,fixed:true})),...choices.map(c=>{
   let id="deploy-"+c.characterId;while(used.has(id))id+="-x";used.add(id);
   return {id,characterId:c.characterId,cell:c.cell,side:"ally",level:levels[c.characterId],movementClass:characters[c.characterId].movementClass,group:null,...(stage.factionConfig?{factionId:stage.factionConfig.factions.find(f=>f.control==="player").id,persistent:true}:{}),fixed:false};
  })];
 }
 function unit(p){
  const u=spawn({...p});
  if(u.passiveBuild){passiveRules.attach(u,u.passiveBuild);passiveRules.applyMobility(u);passiveRules.start(u)}
  combatRules.stamina.init(u);
  return {name:u.name,side:stage.factionConfig?(stage.factionConfig.factions.find(f=>f.id===(p.factionId??(p.side==="ally"?stage.factionConfig.factions.find(f=>f.control==="player").id:null)))?.name??sideName[p.side])+(p.side==="ally"?"":"（AI・操作不可）"):sideName[p.side],className:u.className??u.classId,level:p.level,cell:p.cell,fixed:p.fixed===true,
   hp:u.hp,atk:u.atk,def:u.def,agi:u.agi,dex:u.dex,move:u.move,sp:u.sp,maxSp:u.maxSp,sta:u.sta,maxSta:u.maxSta,
   range:u.range>0?(u.minRange??1)+"～"+u.range:"なし",freePoints:p.side==="ally"?u.freePoints:null,
   weapons:(u.weaponProfiles??[]).map(w=>w.name+(w.id===u.weaponId?"（使用中）":"")+(w.weaponTrait&&w.weaponTrait!=="standard"?"／"+combatRules.describeWeapon(w.weaponTrait):"")),
   armor:u.armorNames??[],active:(u.skillDefinitions??[]).map(s=>s.name+"（SP "+s.spCost+"）"),
   passives:(u.passiveIds??[]).map(k=>passiveRules.definitions.find(d=>d.id===k)?.name??k)};
 }
 function rosterUnit(id,choices=[]){
  if(!input.availableIds.includes(id)||characters[id]?.faction!=="ally")throw Error("出撃可能な味方を選択してください");
  const p=placements(choices).find(p=>p.side==="ally"&&p.characterId===id);
  return unit(p??{id:"inspect-"+id,characterId:id,side:"ally",cell:null,level:levels[id],movementClass:characters[id].movementClass,group:null});
 }
 function goal(g){
  switch(g.type){
   case "allEnemies":return "敵の全滅";
   case "allAllies":return "味方の全滅";
   case "defeatFaction":return factionName(g.factionId)+"の壊滅";
   case "defeatUnit":return unitName(g.unitId)+"の戦闘不能";
   case "defeatCharacter":return (characters[g.characterId]?.name??"指定人物")+"の戦闘不能";
   case "reachCell":return (g.unitId?unitName(g.unitId):g.characterId?(characters[g.characterId]?.name??g.characterId):goalSide(g))+"が指定地点（"+g.cell+"）に到達";
   case "reachZone":return (g.characterIds?g.characterIds.map(id=>characters[id]?.name??id).join("・")+"全員":goalSide(g))+"が「"+(stage.zones.find(z=>z.id===g.zoneId)?.name??g.zoneId)+"」に到達";
   case "allOf":return "（"+g.goals.map(goal).join(" かつ ")+"）";
   case "anyOf":return "（"+g.goals.map(goal).join(" または ")+"）";
   case "surviveRounds":return g.round+"ターン経過";
   default:return "未対応の条件";
  }
 }
 function terrain(map,cell){
  return Object.entries(rules.movementClasses).filter(([k])=>k!=="mage").map(([id,name])=>{
   const e=map.effect(cell,id);return {name,canEnter:e.canEnter,moveCost:e.moveCost,defenseBonus:e.defenseBonus??0,defensePercent:e.defensePercent??0,hitBonus:e.hitBonus??0,avoidBonus:e.avoidBonus??0};
  });
 }
 return {placements,unit,rosterUnit,terrain,goals:{victory:goal(stage.victory),defeat:goal(stage.defeat)}};
}
