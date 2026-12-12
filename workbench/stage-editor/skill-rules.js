// 代表スキル候補。正式本体未接続。既存定義を参照。
(function(root){const api=(function skillRules(){
"use strict";
const need=(v,m)=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const allowed={before_move:new Set(["mov_add"]),before_attack:new Set(["max_range_add","damage_add","damage_multiplier","hit_pt","guaranteed_hit","guaranteed_critical","ignore_def_percent","armor_break_percent","guard_break_pt","stamina_damage"]),self_attacked:new Set(["evade_check_pt","defend_reduction_set_percent","incoming_reduction_percent","extra_fatigue_reduction"])};
function effectOK(e){if(!e)return false;if(["guaranteed_hit","guaranteed_critical"].includes(e.type))return typeof e.value==="boolean";if(e.type==="damage_multiplier")return Number.isFinite(e.value)&&e.value>=.1&&e.value<=10;return int(e.value,0,e.type==="damage_add"?999:100)||(e.type==="hit_pt"&&int(e.value,-100,100))}
function effectsFor(s,timing,reaction){return s.effects.filter(e=>allowed[timing]?.has(e.type)&&(e.type!=="evade_check_pt"||reaction==="evade")&&(e.type!=="defend_reduction_set_percent"||reaction==="defend"))}
const armorCandidates=()=>[
 ["armor_piercing","装甲貫通",4,"ignore_def_percent",50],
 ["armor_break","崩し",3,"armor_break_percent",25],
 ["guard_break","防御崩し",3,"guard_break_pt",25],
 ["heavy_blow","強打",3,"stamina_damage",2]
].map(([id,name,spCost,type,value])=>({id,name,kind:"active",duration:"current_strike",target:"self",timing:"before_attack",spCost,effects:[{type,value}]}));
function available(u,timing,reaction=""){
 if(!u||u.hp<=0||!int(u.sp,0,u.maxSp)||!Array.isArray(u.skillDefinitions)||!allowed[timing])return [];
 return u.skillDefinitions.filter(s=>{
  if(s.kind!=="active"||s.duration!==(timing==="before_move"?"current_move":"current_strike")||s.target!=="self"||u.acted&&s.allowAfterAction!==true||["before_attack","before_move"].includes(timing)&&u.acted||timing==="before_move"&&u.moved||!int(s.spCost,0,149)||s.spCost>u.sp||!Array.isArray(s.effects)||!s.effects.length||!s.effects.every(effectOK)||!Object.keys(s.conditions??{}).every(k=>["reaction","movedMin","movedMax"].includes(k))||s.conditions?.reaction&&s.conditions.reaction!==reaction)return false;
  const cond=s.conditions??{};if((cond.movedMin!==undefined||cond.movedMax!==undefined)&&(!Number.isInteger(u.movedSteps)||u.movedSteps<(cond.movedMin??0)||u.movedSteps>(cond.movedMax??Infinity)))return false;
  const flexible=s.timing==="before_strike_or_evade"&&s.effects.every(e=>["hit_pt","evade_check_pt"].includes(e.type))&&(timing==="before_attack"||timing==="self_attacked"&&reaction==="evade");
  if(!flexible&&s.timing!==timing)return false;
  const effects=effectsFor(s,timing,reaction);return effects.length>0&&(flexible||effects.length===s.effects.length)
 }).map(clone)
}
function plan(u,ids,timing,reaction=""){
 need(Array.isArray(ids)&&new Set(ids).size===ids.length,"スキルの重複指定");
 const choices=available(u,timing,reaction),chosen=ids.map(id=>{const s=choices.find(s=>s.id===id);need(s,"使用できないスキル: "+id);return s});
 if(timing==="before_move"&&chosen.some(s=>(s.sourceSkillId??s.id)==="lucas_gallop"))need(!chosen.some(s=>(s.sourceSkillId??s.id)==="forced_march"),"疾駆と強行軍は同時使用不可");
 const cost=chosen.reduce((n,s)=>n+s.spCost,0);need(!cost||cost<=u.sp,"SP不足");
 const modifiers={moveAdd:0,rangeAdd:0,damageAdd:0,powerMinimum:0,powerMultiplier:1,damageMultiplier:1,hitAdd:0,evadeAdd:0,defendReduction:50,incomingReduction:0,guaranteedHit:false,guaranteedCritical:false};
 for(const s of chosen)for(const e of effectsFor(s,timing,reaction)){
  if(e.type==="damage_add"){if((s.sourceSkillId??s.id)==="power_strike"){modifiers.powerMinimum+=e.value;modifiers.powerMultiplier*=1.3}else if((s.sourceSkillId??s.id)==="cavalry_charge"){modifiers.powerMinimum+=e.value;modifiers.powerMultiplier*=Math.min(18,14+Math.max(0,u.movedSteps-3))/10}else modifiers.damageAdd+=e.value}
  else if(e.type==="mov_add")modifiers.moveAdd+=e.value;
  else if(e.type==="max_range_add")modifiers.rangeAdd+=e.value;
  else if(e.type==="damage_multiplier")modifiers.damageMultiplier*=e.value;
  else if(e.type==="hit_pt")modifiers.hitAdd+=e.value;
  else if(e.type==="evade_check_pt")modifiers.evadeAdd+=e.value;
  else if(e.type==="defend_reduction_set_percent")modifiers.defendReduction=Math.max(modifiers.defendReduction,e.value);
  else if(e.type==="incoming_reduction_percent")modifiers.incomingReduction=Math.max(modifiers.incomingReduction,e.value);
  else if(e.type==="extra_fatigue_reduction")modifiers.extraFatigueReduction=Math.max(modifiers.extraFatigueReduction??0,e.value);
  else if(e.type==="guaranteed_hit")modifiers.guaranteedHit||=e.value;
  else if(e.type==="guaranteed_critical")modifiers.guaranteedCritical||=e.value;
  else if(e.type==="ignore_def_percent")modifiers.ignoreDefPercent=Math.max(modifiers.ignoreDefPercent??0,e.value);
  else if(e.type==="armor_break_percent")modifiers.armorBreakPercent=Math.max(modifiers.armorBreakPercent??0,e.value);
  else if(e.type==="guard_break_pt")modifiers.guardBreakPt=Math.max(modifiers.guardBreakPt??0,e.value);
  else if(e.type==="stamina_damage")modifiers.staminaDamage=Math.max(modifiers.staminaDamage??0,e.value);
 }
 return {ids:[...ids],names:chosen.map(s=>s.name),cost,modifiers}
}
function spend(u,p){need(p.cost===0||int(u.sp,p.cost,u.maxSp),"SP不足");if(p.cost)u.sp-=p.cost}
function recover(u){if(u.hp<=0||!int(u.sp,0,u.maxSp))return 0;const prior=u.sp;u.sp=Math.min(u.maxSp,u.sp+2);return u.sp-prior}
return {available,plan,spend,recover,armorCandidates}
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaStageSkills=api;})(typeof globalThis!=="undefined"?globalThis:this);
