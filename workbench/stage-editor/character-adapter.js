// 作業中／未採用。育成登録生成をステージ配置へ変換。
(function(root){const api=(function characterBridge(){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,m)=>{if(!v)throw Error(m)},own=(o,k)=>Object.hasOwn(o,k),int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const movement=root=>({"heavy-armor":"heavy",cavalry:"cavalry",mage:"mage"}[root]??"infantry");
const terrainClass=root=>({"mobile-infantry":"mobile","heavy-armor":"heavy",cavalry:"cavalry",archer:"archer",tactician:"tactician",mage:"mage"}[root]??"infantry");
function create({designer,registrationRuntime,entry,seed=12345,passiveRules=null,weaponTraits=null}){
 need(entry&&typeof entry.id==="string"&&entry.design&&int(seed,0,4294967295),"人物制作版・シードが不正");
 const registration=designer.registration(entry.design);let policies=Object.create(null);
 // Both the equipment editor and stage registration use the same derived IDs and values.
 if(weaponTraits){
  const rules=typeof module!=="undefined"&&module.exports?require("./combat-rules.js"):root.ValdiaCombat;
  const expanded=rules.expandWeaponCatalog({weapons:registration.weapons,armor:registration.armor,people:registration.characters.filter(p=>p.faction==="ally").map(p=>({id:p.id,standardId:p.initialEquipment.weapons[0]}))},weaponTraits);
  registration.weapons=expanded.weapons;policies=expanded.policies;
 }
 const runtime=registrationRuntime.open(registration,{passiveRules}),classes=Object.fromEntries(registration.classes.map(c=>[c.id,c])),weapons=Object.fromEntries(registration.weapons.map(w=>[w.id,w]));
 const characters=Object.fromEntries(runtime.characters.map(p=>[p.id,{name:p.name,faction:p.faction,movementClass:movement(p.rootClassId),terrainClassId:terrainClass(p.rootClassId)}]));
 function seedFor(id){let x=seed>>>0;for(let i=0;i<id.length;i++){x^=id.charCodeAt(i);x=Math.imul(x,16777619)>>>0}return x}
 function fixedGear(id,state){
  const policy=policies[id];if(!policy)return false;
  const list=state.weapons;
  return Array.isArray(list)&&list.length>=1&&list.length<=2&&list[0]===policy.standardId&&(list.length===1||policy.secondaryIds.includes(list[1]));
 }
 function checkSavedGear(id,state){
  const policy=policies[id];
  if(policy&&state.weapons.some(k=>weapons[k]?.traitId&&weapons[k].traitId!=="standard"))need(fixedGear(id,state),"保存副武器が人物の固定武器と一致しません");
 }
 function spawn(p,saved=null){
  need(p&&typeof p.id==="string"&&own(characters,p.characterId)&&p.side===characters[p.characterId].faction&&int(p.level,1,50),"人物生成の配置条件が不正");
  if(p.enemySkillsEnabled!==undefined)need(p.side==="enemy"&&typeof p.enemySkillsEnabled==="boolean","敵スキル使用設定が不正");
  if(saved)need(p.side==="ally"&&saved.state?.id===p.characterId&&saved.state.lv===p.level&&int(saved.experience,0,99)&&(p.level<50||saved.experience===0),"保存人物の配置条件不正");
  const u=saved?{...inspectSaved(p.characterId,saved),name:characters[p.characterId].name,SP:null}:runtime.spawn(p.characterId,seedFor(p.id),p.level);
  // The permanent state remains unchanged for settlement; only the combat profile starts on standard.
  const standard=fixedGear(p.characterId,u.state)?policies[p.characterId].standardId:null;
  const initial=standard&&u.state.activeWeapon!==standard?runtime.edit({state:u.state,growthLedger:u.growthLedger,seed:u.seed},{type:"switch",id:standard}):u;
  const v=initial.stats,c=classes[u.state.classId],w=initial.state.activeWeapon?weapons[initial.state.activeWeapon]:null;
  need(c&&[movement(c.rootId),terrainClass(c.rootId)].includes(p.movementClass),"配置兵種と人物の兵科が不一致: "+p.id);
  need(int(v.HP,1,100000)&&["ATK","DEF","AGI","DEX","MOV","SP"].every(k=>int(v[k],0,100000))&&v.MOV<=80,"戦闘能力値が不正");
  const enemyTrait=p.side==="enemy"?(p.enemyWeaponTrait??"standard"):null;
  if(enemyTrait!==null){need(typeof enemyTrait==="string"&&(enemyTrait==="standard"||weaponTraits&&Object.hasOwn(weaponTraits,enemyTrait)),"敵武器特性が不正");need(w||enemyTrait==="standard","武器なしの敵に武器特性は設定できません");}
  const carried=p.side==="enemy"?(w?[w.id]:[]):u.state.weapons;
  const weaponProfiles=carried.map(id=>{
   const s=runtime.edit({state:u.state,growthLedger:u.growthLedger,seed:u.seed},{type:"switch",id}),w=weapons[id],range=s.stats.RNG.split("～").map(Number);need(range.length===2&&range.every(Number.isInteger),"武器射程不正");
   return {id,name:w.name,weaponType:w.type,atk:s.stats.ATK,minRange:range[0],range:range[1],hitPt:s.stats.hitPt,criticalPt:s.stats.criticalPt??0,weaponTrait:enemyTrait??w.traitId??"standard"}
  });
  return {classId:c.id,className:c.name,...(v.armorSet?{armorSetId:v.armorSet.id,armorEffects:clone(v.armorSet.effects)}:{}),armorNames:Object.values(u.state.armor).map(k=>registration.armor.find(a=>a.id===k)?.name??k),baseClassId:c.rootId,terrainClassId:terrainClass(c.rootId),weaponProfiles,name:u.name,hp:v.HP,maxHp:v.HP,atk:v.ATK,def:v.DEF,agi:v.AGI,dex:v.DEX,move:v.MOV,range:w?Number(v.RNG.split("～")[1]):0,minRange:w?Number(v.RNG.split("～")[0]):0,hitPt:v.hitPt,criticalPt:v.criticalPt??0,weaponId:w?.id??null,weaponType:w?.type??null,weaponTrait:enemyTrait??w?.traitId??"standard",sp:u.SP??Math.min(v.SP,3),maxSp:v.SP,experience:saved?.experience??0,characterState:clone(u.state),growthLedger:clone(u.growthLedger),seed:u.seed,freePoints:u.freePoints,...(passiveRules?{passiveBuild:passiveRules.fromCharacter(u.state)}:{}),skills:clone(u.skills),skillDefinitions:clone(registration.skills.filter(s=>!(p.side==="enemy"&&p.enemySkillsEnabled===false)&&s.kind==="active"&&(!s.classIds||s.classIds.includes(u.state.classId)||s.classIds.includes(c.rootId))&&(!s.characterIds||s.characterIds.includes(p.characterId))&&(s.unlock.minLevel===null||u.level>=s.unlock.minLevel))),...(u.ai?{ai:clone(u.ai)}:{})}
 }
 // Battle-local projection from the immutable deployment record. Settlement replays
 // the same seeded growth once from that record; it never adds the field delta twice.
 function fieldGrowth(unit,targetLevel){
  need(unit?.side==="ally"&&unit.characterState?.id===unit.characterId&&int(unit.level,unit.characterState.lv,50)&&int(targetLevel,unit.level,50),"フィールド育成条件不正");
  const origin={state:unit.characterState,growthLedger:unit.growthLedger,seed:unit.seed};
  const before=runtime.advance(origin,unit.level),after=runtime.advance(origin,targetLevel);
  const delta=Object.fromEntries(["HP","ATK","DEF","AGI","DEX","SP"].map(k=>[k,after.stats[k]-before.stats[k]]));
  const c=classes[after.state.classId],skillDefinitions=registration.skills.filter(s=>s.kind==="active"&&(!s.classIds||s.classIds.includes(after.state.classId)||s.classIds.includes(c.rootId))&&(!s.characterIds||s.characterIds.includes(unit.characterId))&&(s.unlock.minLevel===null||targetLevel>=s.unlock.minLevel));
  return {level:targetLevel,delta,skills:clone(after.skills),skillDefinitions:clone(skillDefinitions),freePoints:after.freePoints,...(passiveRules?{passiveBuild:passiveRules.fromCharacter(after.state)}:{})}
 }
 function prepare(stage,rules,availableIds,levels){
  need(stage.designVersion===entry.id,"ステージと人物制作版が一致しません");
  need(Array.isArray(availableIds)&&availableIds.every(id=>own(characters,id)&&characters[id].faction==="ally"),"出撃可能人物が不正");
  need(levels&&availableIds.every(id=>int(levels[id],1,50)),"現在Lvを指定してください");
  const d=clone(stage);
  for(const p of d.placements){if(p.enemySkillsEnabled!==undefined)need(p.side==="enemy"&&typeof p.enemySkillsEnabled==="boolean","敵スキル使用設定が不正");need(own(characters,p.characterId),"人物未登録: "+p.characterId);if(p.side==="ally"){need(availableIds.includes(p.characterId),"固定人物が出撃不可");p.level=levels[p.characterId]}need([characters[p.characterId].movementClass,characters[p.characterId].terrainClassId].includes(p.movementClass),"配置兵種と人物兵科が不一致: "+p.id)}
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
  const next=runtime.advance(saved,saved.state.lv);checkSavedGear(id,next.state);return {...next,experience:saved.experience}
 }
 function edit(id,saved,op){
  inspectSaved(id,saved);
  need(op?.type!=="learn"||passiveRules,"共通パッシブ未接続");
  const policy=policies[id];if(policy&&op?.type==="weapons")need(Array.isArray(op.ids)&&op.ids.length>=1&&op.ids.length<=2&&op.ids[0]===policy.standardId&&(op.ids.length===1||policy.secondaryIds.includes(op.ids[1])),"標準武器固定・同一武器種の副武器のみ選択できます");
  if(policy&&op?.type==="class"&&op.id!==saved.state.classId){
   need(classes[op.id]?.weaponTypes.includes(weapons[policy.standardId]?.type),"固定武器種に対応しない兵科です");
   need(fixedGear(id,saved.state),"先に標準武器へ変更してください");
  }
  if(policy&&op?.type==="switch")need(op.id===policy.standardId,"出撃時は標準武器。副武器は戦闘中に持ち替えてね");
  let next=runtime.edit(saved,op);if(policy&&op?.type==="weapons"&&next.state.activeWeapon!==policy.standardId)next=runtime.edit(next,{type:"switch",id:policy.standardId});checkSavedGear(id,next.state);if(passiveRules)passiveRules.fromCharacter(next.state);
  return {...next,experience:saved.experience}
 }
 const raise=(id,saved,key)=>edit(id,saved,{type:"raise",key});
 function equipmentOptions(id,saved){
  const t=inspectSaved(id,saved).state,c=classes[t.classId];
  const policy=policies[id];
  const classOptions=registration.classes.filter(x=>x.rootId===c.rootId).map(x=>{
   const option={id:x.id,name:x.name,current:x.id===t.classId,requirements:runtime.classRequirements(saved,x.id)};if(option.current)return {...option,ok:true};
   try{const next=edit(id,saved,{type:"class",id:x.id});return {...option,ok:true,stats:next.stats,removed:[...t.weapons.filter(k=>!next.state.weapons.includes(k)),...Object.entries(t.armor).filter(([k,v])=>next.state.armor[k]!==v).map(([,v])=>v)].map(k=>weapons[k]?.name??registration.armor.find(a=>a.id===k)?.name??k),refunded:next.freePoints-inspectSaved(id,saved).freePoints};}catch(e){return {...option,ok:false,reason:e.message}}
  });
  const kits=runtime.armorOptions(id);return {classOptions,armorPolicy:kits?"personal-kit":null,weaponPolicy:policy?clone(policy):null,weapons:clone(registration.weapons.filter(w=>c.weaponTypes.includes(w.type)&&(!policy||w.id===policy.standardId||policy.secondaryIds.includes(w.id)))),armor:kits?kits.map(k=>({...registration.armor.find(a=>a.id===k.id),description:k.description})):clone(registration.armor.filter(a=>!a.id.startsWith("kit_")&&(a.type==="accessory"||c.armorTypes.includes(a.type)))),slots:kits?["body"]:[...new Set(registration.armor.map(a=>a.slot))]}
 }
 return {designVersion:entry.id,characters:clone(characters),spawn,prepare,fieldGrowth,settle,inspectSaved,raise,edit,equipmentOptions};
}
return {create,movement};
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaStageCharacters=api;})(typeof globalThis!=="undefined"?globalThis:this);
