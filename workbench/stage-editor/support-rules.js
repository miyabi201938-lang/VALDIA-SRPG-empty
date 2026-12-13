// 作業中／未採用。支援の条件・SP・自軍ターン周期管理。
(function(root){const api=(function supportRules(){
"use strict";
const need=(x,m)=>{if(!x)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x));
const types={attack_order:["before_ally_primary_attack","ally",["damage_add","hit_pt"]],bodyguard:["ally_attacked_before_reaction","ally",["redirect_to_self"]],defense_order:["ally_attacked_after_redirect","ally",["incoming_reduction_percent"]],cover_shot:["after_ally_primary_attack","enemy",["additional_strike_percent"]]};
const personalSupport={
 gareth_shield_resolve:{family:"bodyguard",person:"gareth",effects:["redirect_to_self","incoming_reduction_percent"]},
 gareth_last_bastion:{family:"bodyguard",person:"gareth",effects:["redirect_to_self","incoming_reduction_percent"]},
 felix_tactical_eye:{family:"attack_order",person:"felix",effects:["hit_pt"]},
 felix_full_command:{family:"attack_order",person:"felix",effects:["damage_multiplier","hit_pt"]},
 felix_foresight:{family:"defense_order",person:"felix",effects:["incoming_reduction_percent"]},
 felix_evacuation:{family:"defense_order",person:"felix",effects:["evade_check_pt"]}
};
const classSupport={field_command:{family:"attack_order",classId:"field-commander",effects:["damage_multiplier","hit_pt"]},signal_command:{family:"defense_order",classId:"signal-officer",effects:["incoming_reduction_percent"]}};
const variant=s=>personalSupport[s.sourceSkillId??s.id]??classSupport[s.sourceSkillId??s.id];
const family=s=>variant(s)?.family??s.sourceSkillId??s.id;
function create({distance,canAttack,passiveRules=null,areFriendly=null,areHostile=null,playerControlled=null}){
 need((areFriendly===null)===(areHostile===null)&&(areFriendly===null||typeof areFriendly==="function"&&typeof areHostile==="function")&&(playerControlled===null||typeof playerControlled==="function"),"支援陣営判定不正");
 const friendly=areFriendly??((a,b)=>a.side===b.side),hostile=areHostile??((a,b)=>a.side!==b.side&&["ally","enemy"].includes(a.side)&&["ally","enemy"].includes(b.side)),manual=playerControlled??(u=>u.side==="ally");
 const used=new Map(),key=(u,s)=>u.id+"|"+(variant(s)?.family??s.id);
 function checkpoint(){return {version:1,used:[...used.keys()]}}
 function restore(saved,units){
  need(saved&&saved.version===1&&Array.isArray(saved.used)&&new Set(saved.used).size===saved.used.length&&Array.isArray(units),"支援履歴不正");
  const allowed=new Set(units.flatMap(u=>(u.skillDefinitions??[]).filter(s=>Object.hasOwn(types,family(s))&&s.kind==="active"&&s.roundLimit===1).map(s=>key(u,s))));
  need(saved.used.every(k=>typeof k==="string"&&allowed.has(k)),"支援履歴の人物・技能不正");
  used.clear();for(const k of saved.used)used.set(k,true)
 }
 function resetUnits(units){for(const u of units)for(const k of used.keys())if(k.startsWith(u.id+"|"))used.delete(k)}
 function reset(side,units){resetUnits(units.filter(x=>x.side===side))}
 function resetFaction(factionId,units){resetUnits(units.filter(x=>x.factionId===factionId))}
 function options(type,{actor,target,units}){
  const spec=types[type];need(spec,"支援種別不正");if(!actor||!target||actor.hp<=0||target.hp<=0)return [];
  const recipient=type==="bodyguard"||type==="defense_order"?target:actor;
  if(!hostile(actor,target))return [];
  const out=[];
  for(const u of units){if(!friendly(recipient,u)||type==="bodyguard"&&!hostile(actor,u)||u.hp<=0||u.id===actor.id||u.id===target.id||!Number.isInteger(u.sp))continue;
   for(const s of u.skillDefinitions??[]){const personal=personalSupport[s.sourceSkillId??s.id],branch=classSupport[s.sourceSkillId??s.id],effectTypes=variant(s)?.effects??spec[2];if(family(s)!==type||personal&&(u.characterId!==personal.person||!s.characterIds?.includes(personal.person)||s.unlock?.type!=="character_level")||branch&&(u.classId!==branch.classId||!s.classIds?.includes(branch.classId)||s.unlock?.type!=="class_level"||u.level<s.unlock.minLevel)||s.kind!=="active"||s.timing!==spec[0]||s.target!==spec[1]||s.duration!=="current_strike"||s.roundLimit!==1||s.normalActionCost!==0||s.noChain!==true||u.acted&&!s.allowAfterAction||!Number.isInteger(s.spCost)||s.spCost<0||used.has(key(u,s)))continue;
    if(!Array.isArray(s.effects)||s.effects.length!==effectTypes.length||!effectTypes.every(t=>s.effects.some(e=>e.type===t)))continue;
    const passiveCost=passiveRules?.supportCost(u,s.spCost)??s.spCost,discount=type==="bodyguard"?u.armorEffects?.guardDiscount??0:["attack_order","defense_order"].includes(type)?u.armorEffects?.commandDiscount??0:0,cost=s.spCost>0?Math.max(1,Math.min(passiveCost,s.spCost-discount)):0;if(u.sp<cost)continue;
    const e=Object.fromEntries(s.effects.map(e=>[e.type,e.value])),c=s.conditions??{};
    if(type==="cover_shot"){if(c.normalWeaponRange!==true||!canAttack(u,target)||!Number.isInteger(e.additional_strike_percent)||e.additional_strike_percent<1||e.additional_strike_percent>100)continue}
    else {const recipient=type==="attack_order"?actor:target;if(!Number.isInteger(c.allyDistanceMax)||c.allyDistanceMax<0||distance(u.cell,recipient.cell)>c.allyDistanceMax)continue;
     if(type==="bodyguard"&&e.redirect_to_self!==true)continue;
     if(type==="attack_order"&&(!Number.isInteger(e.hit_pt)||e.hit_pt<0||e.hit_pt>100||e.damage_add!==undefined&&(!Number.isInteger(e.damage_add)||e.damage_add<0)||e.damage_multiplier!==undefined&&(!Number.isFinite(e.damage_multiplier)||e.damage_multiplier<.1||e.damage_multiplier>10)))continue;
     if((e.incoming_reduction_percent!==undefined&&(!Number.isInteger(e.incoming_reduction_percent)||e.incoming_reduction_percent<0||e.incoming_reduction_percent>100))||(e.evade_check_pt!==undefined&&(!Number.isInteger(e.evade_check_pt)||e.evade_check_pt<0||e.evade_check_pt>100)))continue}
    if(type==="cover_shot")e.additional_strike_percent=Math.min(100,(passiveRules?.coverPercent(u,e.additional_strike_percent)??e.additional_strike_percent)+(u.armorEffects?.coverAdd??0));
    out.push({id:u.id+"|"+s.id,unitId:u.id,skillId:s.id,unitName:u.name,skillName:s.name,cost,effects:e,targetId:target.id})
   }
  }
  return out.sort((a,b)=>a.id.localeCompare(b.id))
 }
 // Forecast reservations must share exactly the same family key as committed support.
 function cycleKey(option,units){const u=units.find(v=>v.id===option.unitId),s=u?.skillDefinitions?.find(v=>v.id===option.skillId);need(u&&s,"支援履歴の人物・技能不正");return key(u,s)}
 function commit(type,context,id){const o=options(type,context).find(o=>o.id===id);need(o,"支援使用不可");const u=context.units.find(u=>u.id===o.unitId);u.sp-=o.cost;used.set(key(u,u.skillDefinitions.find(s=>s.id===o.skillId)),true);return clone(o)}
 function preview({actor,target,units,selection={},automatic={}}){
  const original=target,choices=(type,t)=>options(type,{actor,target:t,units}),pick=(list,id)=>id?list.find(o=>o.id===id)??null:null;
  const playerAttack=manual(actor),playerDefense=manual(original);
  const guards=playerDefense?choices("bodyguard",original):[],guard=pick(playerDefense?guards:choices("bodyguard",original),playerDefense?selection.guard:automatic.guard),actual=guard?units.find(u=>u.id===guard.unitId):original;
  const defenses=playerDefense?choices("defense_order",actual):[],defense=pick(playerDefense?defenses:choices("defense_order",actual),playerDefense?selection.defense:automatic.defense);
  const orders=playerAttack?choices("attack_order",original):[],order=pick(playerAttack?orders:choices("attack_order",original),playerAttack?selection.order:automatic.order);
  const covers=playerAttack?choices("cover_shot",original):[],cover=pick(covers,selection.cover);
  const projected=clone(actual);if(guard)projected.sp-=guard.cost;
  return {originalId:original.id,actualId:actual.id,actual:projected,guards,defenses,orders,covers,guard,defense,order,cover,selection:{guard:playerDefense?guard?.id??"":"",defense:playerDefense?defense?.id??"":"",order:playerAttack?order?.id??"":"",cover:cover?.id??""}}
 }
 function orderModifiers(o){return o?{orderMinimum:o.effects.damage_add??0,orderMultiplier:o.effects.damage_multiplier??(o.effects.damage_add!==undefined?1.2:1),hitAdd:o.effects.hit_pt??0}:{}}
 return {options,commit,reset,resetFaction,preview,orderModifiers,checkpoint,restore,cycleKey}
}
return {create}
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaSupport=api;})(typeof globalThis!=="undefined"?globalThis:this);
