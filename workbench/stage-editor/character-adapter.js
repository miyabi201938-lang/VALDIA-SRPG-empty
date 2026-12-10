// 作業中／未採用。育成登録生成をステージ配置へ変換。
(function(root){const api=(function characterBridge(){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,m)=>{if(!v)throw Error(m)},own=(o,k)=>Object.hasOwn(o,k),int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const movement=root=>({"heavy-armor":"heavy",cavalry:"cavalry",mage:"mage"}[root]??"infantry");
const terrainClass=root=>({"mobile-infantry":"mobile","heavy-armor":"heavy",cavalry:"cavalry",archer:"archer",tactician:"tactician",mage:"mage"}[root]??"infantry");
function create({designer,registrationRuntime,entry,seed=12345,passiveRules=null}){
 need(entry&&typeof entry.id==="string"&&entry.design&&int(seed,0,4294967295),"人物制作版・シードが不正");
 const registration=designer.registration(entry.design),runtime=registrationRuntime.open(registration,{passiveRules}),classes=Object.fromEntries(registration.classes.map(c=>[c.id,c])),weapons=Object.fromEntries(registration.weapons.map(w=>[w.id,w]));
 const characters=Object.fromEntries(runtime.characters.map(p=>[p.id,{name:p.name,faction:p.faction,movementClass:movement(p.rootClassId),terrainClassId:terrainClass(p.rootClassId)}]));
 function seedFor(id){let x=seed>>>0;for(let i=0;i<id.length;i++){x^=id.charCodeAt(i);x=Math.imul(x,16777619)>>>0}return x}
 function spawn(p,saved=null){
  need(p&&typeof p.id==="string"&&own(characters,p.characterId)&&p.side===characters[p.characterId].faction&&int(p.level,1,50),"人物生成の配置条件が不正");
  if(saved)need(p.side==="ally"&&saved.state?.id===p.characterId&&saved.state.lv===p.level&&int(saved.experience,0,99)&&(p.level<50||saved.experience===0),"保存人物の配置条件不正");
  const u=saved?{...runtime.advance(saved,p.level),name:characters[p.characterId].name,SP:null}:runtime.spawn(p.characterId,seedFor(p.id),p.level),v=u.stats,c=classes[u.state.classId],w=u.state.activeWeapon?weapons[u.state.activeWeapon]:null;
  need(c&&[movement(c.rootId),terrainClass(c.rootId)].includes(p.movementClass),"配置兵種と人物の兵科が不一致: "+p.id);
  need(int(v.HP,1,100000)&&["ATK","DEF","AGI","DEX","MOV","SP"].every(k=>int(v[k],0,100000))&&v.MOV<=80,"戦闘能力値が不正");
  const weaponProfiles=u.state.weapons.map(id=>{
   const s=runtime.edit({state:u.state,growthLedger:u.growthLedger,seed:u.seed},{type:"switch",id}),w=weapons[id];
   return {id,name:w.name,weaponType:w.type,atk:s.stats.ATK,minRange:w.range[0],range:w.range[1],hitPt:s.stats.hitPt,criticalPt:s.stats.criticalPt??0}
  });
  return {terrainClassId:terrainClass(c.rootId),weaponProfiles,name:u.name,hp:v.HP,maxHp:v.HP,atk:v.ATK,def:v.DEF,agi:v.AGI,dex:v.DEX,move:v.MOV,range:w?w.range[1]:0,minRange:w?w.range[0]:0,hitPt:v.hitPt,criticalPt:v.criticalPt??0,weaponId:w?.id??null,weaponType:w?.type??null,sp:u.SP??Math.min(v.SP,3),maxSp:v.SP,experience:saved?.experience??0,characterState:clone(u.state),growthLedger:clone(u.growthLedger),seed:u.seed,freePoints:u.freePoints,...(passiveRules?{passiveBuild:passiveRules.fromCharacter(u.state)}:{}),skills:clone(u.skills),skillDefinitions:clone(registration.skills.filter(s=>s.kind==="active"&&u.skills.includes(s.id)&&(!s.classIds||s.classIds.includes(u.state.classId))&&(!s.characterIds||s.characterIds.includes(p.characterId))&&(s.unlock.minLevel===null||u.level>=s.unlock.minLevel))),...(u.ai?{ai:clone(u.ai)}:{})}
 }
 function prepare(stage,rules,availableIds,levels){
  need(stage.designVersion===entry.id,"ステージと人物制作版が一致しません");
  need(Array.isArray(availableIds)&&availableIds.every(id=>own(characters,id)&&characters[id].faction==="ally"),"出撃可能人物が不正");
  need(levels&&availableIds.every(id=>int(levels[id],1,50)),"現在Lvを指定してください");
  const d=clone(stage);
  for(const p of d.placements){need(own(characters,p.characterId),"人物未登録: "+p.characterId);if(p.side==="ally"){need(availableIds.includes(p.characterId),"固定人物が出撃不可");p.level=levels[p.characterId]}need([characters[p.characterId].movementClass,characters[p.characterId].terrainClassId].includes(p.movementClass),"配置兵種と人物兵科が不一致: "+p.id)}
  return {stage:d,rules:clone(rules),characters:clone(characters),availableIds:[...availableIds],levels:clone(levels)}
 }
 // Post-battle draft; the eventual save transaction is a separate step.
 function settle(unit,row){
  need(unit&&row&&unit.side==="ally"&&row.id===unit.id&&row.characterId===unit.characterId&&row.startLevel===unit.characterState?.lv&&int(row.startExp,0,99)&&int(row.exp,0,99)&&int(row.level,row.startLevel,50)&&Number.isSafeInteger(row.earned)&&row.earned>=0&&row.startLevel*100+row.startExp+row.earned===row.level*100+row.exp&&(row.level<50||row.exp===0),"経験値引継ぎ不正");
  const next=runtime.advance({state:unit.characterState,growthLedger:unit.growthLedger,seed:unit.seed},row.level);
  return {...next,characterId:unit.characterId,experience:row.exp,earnedExperience:row.earned};
 }
 function inspectSaved(id,saved){
  need(own(characters,id)&&characters[id].faction==="ally"&&saved?.state?.id===id&&int(saved.experience,0,99)&&(saved.state.lv<50||saved.experience===0),"保存人物不正");
  return {...runtime.advance(saved,saved.state.lv),experience:saved.experience}
 }
 function edit(id,saved,op){
  inspectSaved(id,saved);
  need(op?.type!=="learn"||passiveRules,"共通パッシブ未接続");
  const next=runtime.edit(saved,op);if(passiveRules)passiveRules.fromCharacter(next.state);
  return {...next,experience:saved.experience}
 }
 const raise=(id,saved,key)=>edit(id,saved,{type:"raise",key});
 function equipmentOptions(id,saved){
  const t=inspectSaved(id,saved).state,c=classes[t.classId];
  return {weapons:clone(registration.weapons.filter(w=>c.weaponTypes.includes(w.type))),armor:clone(registration.armor.filter(a=>a.type==="accessory"||c.armorTypes.includes(a.type))),slots:[...new Set(registration.armor.map(a=>a.slot))]}
 }
 return {designVersion:entry.id,characters:clone(characters),spawn,prepare,settle,inspectSaved,raise,edit,equipmentOptions};
}
return {create,movement};
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaStageCharacters=api;})(typeof globalThis!=="undefined"?globalThis:this);
