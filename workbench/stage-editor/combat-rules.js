// 共通通常戦闘候補 v0.14。正式本体未接続。予測は純粋・乱数非消費。
(function(root){const api=(function combatRules(){
"use strict";
const need=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=(x,d=0)=>Number.isFinite(x)?x:d;
const config=Object.freeze({criticalRate:10,criticalMultiplier:1.5,minHit:0,maxHit:100,minEvade:0,maxEvade:100,defendReduction:50});
function create({distance,terrain,rng=Math.random}){
 need(typeof distance==="function"&&typeof terrain==="function"&&typeof rng==="function","戦闘依存処理が不足");
 function canAttack(a,b){
  if(!a||!b||a.hp<=0||b.hp<=0||a.side===b.side||!["ally","enemy"].includes(a.side)||!["ally","enemy"].includes(b.side)||!Number.isInteger(a.range)||a.range<1)return false;
  const d=distance(a.cell,b.cell);return d>=Math.max(1,a.minRange??1)&&d<=a.range
 }
 function strike(a,b,response="normal",mods={}){
  need(canAttack(a,b),"攻撃範囲外");
  need(["normal","counter","defend","evade"].includes(response),"対応が不正");
  need([a.atk,a.dex,b.def,b.agi].every(Number.isFinite),"戦闘能力不正");
  const t=terrain(b.cell,b.movementClass??"infantry"),avoid=finite(t.avoidBonus),def=finite(t.defenseBonus);
  const guaranteedHit=mods.guaranteedHit===true;
  const rawHit=75+(a.dex-b.agi)*3+finite(a.hitPt)+finite(mods.hitAdd)-avoid;
  const rawEvade=response==="evade"?30+(b.agi-a.dex)*5+finite(mods.evadeAdd):0;
  const hit=guaranteedHit?100:clamp(rawHit,config.minHit,config.maxHit);
  const evade=guaranteedHit?0:clamp(rawEvade,config.minEvade,config.maxEvade);
  const normal=Math.max(1,Math.floor(a.atk-b.def-def));const power=Math.max(finite(mods.powerMinimum),Math.floor(normal*finite(mods.powerMultiplier,1)+1e-9)-normal);const personal=Math.max(1,Math.floor((normal+power+finite(mods.damageAdd))*finite(mods.damageMultiplier,1)+1e-9));const base=Math.max(personal+finite(mods.orderMinimum),Math.floor(personal*finite(mods.orderMultiplier,1)+1e-9));const reduction=Math.max(response==="defend"?clamp(finite(mods.defendReduction,50),50,100):0,clamp(finite(mods.incomingReduction),0,100));const damage=Math.max(1,Math.floor(base*(100-reduction)/100));
  const criticalRate=mods.guaranteedCritical?100:clamp(config.criticalRate+finite(a.criticalPt)+finite(mods.criticalAdd),0,100);
  const criticalMultiplier=Math.max(1,finite(mods.criticalMultiplier,config.criticalMultiplier));
  const criticalDamage=Math.max(1,Math.floor(damage*criticalMultiplier+1e-9));
  return {hit,evade,rawHit,rawEvade,guaranteedHit,hitChance:hit/100*(1-evade/100),damage,criticalDamage,criticalRate,criticalMultiplier,terrainDefense:def,terrainAvoid:avoid}
 }
 function chooseReaction(a,b){if(canAttack(b,a))return "counter";return strike(a,b,"evade").evade>=40?"evade":"defend"}
 function forecast(a,b,response=chooseReaction(a,b),mods={}){
  need(response!=="counter"||canAttack(b,a),"反撃不可");
  const first=strike(a,b,response,mods),counter=response==="counter"?strike(b,a,"normal"):null;
  const p=first.hitChance,c=first.criticalRate/100;
  const survival=1-p*((first.damage>=b.hp?1-c:0)+(first.criticalDamage>=b.hp?c:0));
  const expected=(s,hp)=>s.hitChance*((1-s.criticalRate/100)*Math.min(s.damage,hp)+s.criticalRate/100*Math.min(s.criticalDamage,hp));
  return {...first,response,counter,canCounter:canAttack(b,a),counterExpected:counter?survival*expected(counter,a.hp):0,expectedDamage:expected(first,b.hp),killChance:1-survival}
 }
 function draw(){const x=rng();need(Number.isFinite(x)&&x>=0&&x<1,"乱数が不正");return x*100}
 function roll(s,hp,miss){
   if(miss&&!s.guaranteedHit)return {hit:false,critical:false,reason:"forcedMiss",damage:0,hpAfter:hp};
   if(s.evade>0&&draw()<s.evade)return {hit:false,critical:false,reason:"evade",damage:0,hpAfter:hp};
   if(draw()>=s.hit)return {hit:false,critical:false,reason:"miss",damage:0,hpAfter:hp};
   const critical=draw()<s.criticalRate,damage=Math.min(hp,critical?s.criticalDamage:s.damage);
   return {hit:true,critical,reason:"hit",damage,hpAfter:hp-damage}
  }
 function resolvePrimary(a,b,response=chooseReaction(a,b),{forceMiss=false,modifiers={}}={}){const prediction=forecast(a,b,response,modifiers);return {prediction,first:roll(prediction,b.hp,forceMiss)}}
 function resolve(a,b,response=chooseReaction(a,b),opts={}){
  const {prediction:p,first}=resolvePrimary(a,b,response,opts),counter=p.counter&&first.hpAfter>0?roll(p.counter,a.hp,false):null;
  return {prediction:p,first,counter}
 }
 return {canAttack,chooseReaction,forecast,resolvePrimary,resolve}
}
return {create,config};
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaCombat=api;})(typeof globalThis!=="undefined"?globalThis:this);
