// 代表スキル候補。正式本体未接続。既存定義を参照。
(function(root){const api=(function skillRules(){
"use strict";
const need=(v,m)=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const supported={before_attack:"damage_add",evade:"evade_check_pt",defend:"defend_reduction_set_percent"};
function available(u,timing,reaction=""){
 if(!u||u.hp<=0||!int(u.sp,0,u.maxSp)||!Array.isArray(u.skillDefinitions))return [];
 const effect=supported[timing==="self_attacked"?reaction:timing];if(!effect)return [];
 return u.skillDefinitions.filter(s=>s.kind==="active"&&s.timing===timing&&s.duration==="current_strike"&&s.target==="self"&&(!u.acted||s.allowAfterAction===true)&&int(s.spCost,0,149)&&s.spCost<=u.sp&&s.effects.length===1&&s.effects[0].type===effect&&int(s.effects[0].value,0,effect==="damage_add"?999:100)&&Object.keys(s.conditions??{}).every(k=>k==="reaction")&&(!s.conditions?.reaction||s.conditions.reaction===reaction)).map(clone)
}
function plan(u,ids,timing,reaction=""){
 need(Array.isArray(ids)&&new Set(ids).size===ids.length,"スキルの重複指定");
 const choices=available(u,timing,reaction),chosen=ids.map(id=>{const s=choices.find(s=>s.id===id);need(s,"使用できないスキル: "+id);return s});
 const cost=chosen.reduce((n,s)=>n+s.spCost,0);need(!cost||cost<=u.sp,"SP不足");
 const modifiers={damageAdd:0,evadeAdd:0,defendReduction:50};
 for(const s of chosen)for(const e of s.effects){if(e.type==="damage_add")modifiers.damageAdd+=e.value;else if(e.type==="evade_check_pt")modifiers.evadeAdd+=e.value;else if(e.type==="defend_reduction_set_percent")modifiers.defendReduction=Math.max(modifiers.defendReduction,e.value)}
 return {ids:[...ids],names:chosen.map(s=>s.name),cost,modifiers}
}
function spend(u,p){need(p.cost===0||int(u.sp,p.cost,u.maxSp),"SP不足");if(p.cost)u.sp-=p.cost}
function recover(u){if(u.hp<=0||!int(u.sp,0,u.maxSp))return 0;const prior=u.sp;u.sp=Math.min(u.maxSp,u.sp+2);return u.sp-prior}
return {available,plan,spend,recover}
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaStageSkills=api;})(typeof globalThis!=="undefined"?globalThis:this);
