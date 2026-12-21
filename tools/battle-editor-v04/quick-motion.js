(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaQuickMotion=api})(globalThis,function(){
"use strict";
const slots=["idle","ready","move","attack","followup","hit","evade","guard","recover"];
const reactionOutcomes={hit:"hit",evade:"miss",guard:"guard"};
function metadata(a){return a&&["left","right"].includes(a.facing)&&[a.anchorX,a.anchorY].every(x=>Number.isFinite(x)&&x>=0&&x<=1)?{facing:a.facing,anchorX:a.anchorX,anchorY:a.anchorY}:null}
function describe(pose,local,refs,choice){
 const count=p=>local[p]?.length||0, ref=p=>refs[p]?.frames?.length||0;
 const dedicated=choice&&choice.pose===pose&&choice.frames.every(f=>f.source!=="pending");
 if(count(pose))return {kind:"local",text:count(pose)+"枚・端末登録済み"};
 if(pose==="followup"&&dedicated)return {kind:"definition",text:"追撃専用定義あり・画像は再生で確認"};
 if(ref(pose))return {kind:"reference",text:ref(pose)+"枚・参照設定済み"};
 if(pose==="ready"&&count("idle")||pose==="idle"&&count("ready"))return {kind:"fallback",text:(pose==="ready"?"待機":"構え")+"を共用"};
 if(pose==="followup"&&count("attack"))return {kind:"fallback",text:"通常攻撃を共用"};
 if(dedicated)return {kind:"definition",text:"モーション定義あり・画像は再生で確認"};
 if(pose==="followup"&&(ref("attack")||choice?.pose==="attack"))return {kind:"fallback",text:"通常攻撃を共用"};
 if(count("idle")||ref("idle")||count("ready")||ref("ready"))return {kind:"missing",text:"未登録・待機／構えで代用"};
 return {kind:"missing",text:"未登録・仮表示"};
}
function sequence(units,side="ally"){
 const other=side==="ally"?"enemy":"ally",hit=actor=>({actor,outcome:"hit",style:"melee",damage:0,spCost:0});
 // Nonlethal test sequence; no changes to HP, SP, or real battle rules.
 const a=units[other].hp,b=units[side].hp;
 return [{...hit(side),damage:a>2?1:0},{...hit(other),damage:b>1?1:0},{...hit(side),damage:a>2?1:0,attackKind:"followup"}]
}
// Only identify the known Mira trial exports. Do not guess the contents of unknown PNGs.
function knownAttackPose(names){
 if(!names?.length)return null;
 const kinds=names.map(n=>/^ミラ_v022_追撃刺突_透過_\d{2}\.png$/i.test(n)?"followup":/^ミラ_v021_骨格参考腕修正_透過_\d{2}\.png$/i.test(n)||/^ミラ_v020_左手力み水平斬り_透過_\d{2}\.png$/i.test(n)?"attack":null);
 return kinds[0]&&kinds.every(k=>k===kinds[0])?kinds[0]:null;
}
function knownFramePose(names){
 if(names?.length&&names.every(n=>/^ミラ_v023_被弾_透過_\d{2}\.png$/i.test(n)))return "hit";
 if(names?.length&&names.every(n=>/^ミラ_v024_回避_透過_\d{2}\.png$/i.test(n)))return "evade";
 if(names?.length&&names.every(n=>/^ミラ_v025_防御_透過_\d{2}\.png$/i.test(n)))return "guard";
 return knownAttackPose(names);
}
function repairPlan(attackNames,followupNames){
 const a=knownAttackPose(attackNames),f=knownAttackPose(followupNames);
 if(a==="followup"&&f==="attack")return "swap";
 if(a==="followup"&&!followupNames?.length)return "attack-to-followup";
 if(f==="attack"&&!attackNames?.length)return "followup-to-attack";
 if(a==="followup"||f==="attack")return "conflict";
 return "none";
}
function repairSequence(strikes,side){
 const other=side==="ally"?"enemy":"ally";
 if(strikes.length!==3||strikes[0].actor!==side||strikes[1].actor!==other||strikes[2].actor!==side)return null;
 return strikes.map((s,i)=>{const v={...s};if(i===2){v.attackKind="followup";delete v.approach}else delete v.attackKind;return v});
}
function canFollowup(strikes,index){
 const side=strikes[index]?.actor;
 return !!side&&strikes.slice(0,index).some(s=>s.actor===side);
}
function normalizeOrder(strikes){
 // The editor previews an entire exchange, so a side cannot follow up before its initial attack.
 // The exact legacy reversed three-event pattern is recoverable without altering outcomes or order.
 let next=strikes;
 if(strikes.length===3&&strikes[0].attackKind==="followup"&&strikes[2].attackKind!=="followup"){
  const fixed=repairSequence(strikes,strikes[0].actor);
  if(fixed)next=fixed;
 }
 next=next.map((s,i)=>{
  if(s.attackKind!=="followup"||canFollowup(next,i))return s;
  const v={...s};delete v.attackKind;return v;
 });
 return {strikes:next,changed:next.some((s,i)=>s.attackKind!==strikes[i].attackKind||s.approach!==strikes[i].approach)};
}
function eventLabel(strikes,index){
 const s=strikes[index];if(!s)return "";
 if(s.attackKind==="followup")return "追撃";
 if(index===0)return "初撃";
 return canFollowup(strikes,index)?"攻撃":"反撃";
}
function reactionTrial(units,defender,pose){
 if(!["ally","enemy"].includes(defender)||!Object.hasOwn(reactionOutcomes,pose))throw Error("反応ポーズが不正です");
 const actor=defender==="ally"?"enemy":"ally";
 return [{actor,outcome:reactionOutcomes[pose],style:"melee",damage:pose==="hit"&&units[defender].hp>1?1:0,spCost:0}];
}
return {slots,metadata,describe,sequence,knownAttackPose,knownFramePose,repairPlan,repairSequence,canFollowup,normalizeOrder,eventLabel,reactionOutcomes,reactionTrial}
});
