(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaQuickMotion=api})(globalThis,function(){
"use strict";
const slots=["idle","ready","move","attack","followup","recover"];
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
 if(count("idle")||ref("idle"))return {kind:"missing",text:"未登録・待機で代用"};
 return {kind:"missing",text:"未登録・仮表示"};
}
function sequence(units,side="ally"){
 const other=side==="ally"?"enemy":"ally",hit=actor=>({actor,outcome:"hit",style:"melee",damage:0,spCost:0});
 // Nonlethal test sequence; no changes to HP, SP, or real battle rules.
 const a=units[other].hp,b=units[side].hp;
 return [{...hit(side),damage:a>2?1:0},{...hit(other),damage:b>1?1:0},{...hit(side),damage:a>2?1:0,attackKind:"followup"}]
}
return {slots,metadata,describe,sequence}
});
