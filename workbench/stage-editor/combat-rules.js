// 共通通常戦闘候補 v0.22。正式本体未接続。予測は純粋・乱数非消費。
(function(root){const api=(function combatRules(){
"use strict";
const need=(v,m)=>{if(!v)throw Error(m)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=(x,d=0)=>Number.isFinite(x)?x:d;
const config=Object.freeze({criticalRate:10,criticalMultiplier:1.5,minHit:0,maxHit:100,minEvade:0,maxEvade:100,defendReduction:50,followUpRatio:1.5});
// 武器特性 v1 暫定値。旧武器は standard と同等。ステータスではなく最終戦闘計算に適用。
const weaponTraits=Object.freeze(Object.fromEntries(Object.entries({
 standard:{name:"標準",power:1},fatigue:{name:"疲労",power:.8,fatigue:.4},light:{name:"軽量",power:.8,cost:.5},
 pierce:{name:"貫通",power:.85,ignoreDef:30},critical:{name:"必殺",power:1,critical:20,hit:-15},
 precision:{name:"精密",power:.85,hit:20},guard:{name:"守備",power:.8,incoming:.85},
 counter:{name:"反撃",power:.8,counterPower:1.3},heavy:{name:"重撃",power:1.25,cost:1.5},
 break:{name:"崩し",power:.9,guardBreak:15}
}).map(([id,v])=>[id,Object.freeze(v)])));
function weaponTrait(u){const id=u?.weaponTrait??"standard";need(Object.hasOwn(weaponTraits,id),"未知の武器特性："+id);return weaponTraits[id]}
// Shared catalog derivation for the equipment UI and stage registration.
function expandWeaponCatalog({weapons,armor=[],people},traits=weaponTraits){
 const clone=x=>JSON.parse(JSON.stringify(x)),out=clone(weapons),originals=new Map(out.map(w=>[w.id,w])),occupied=new Set([...out,...armor].map(w=>w.id)),variants=new Map(),policies=Object.create(null);
 for(const person of people){
  const standard=originals.get(person.standardId);if(!standard)continue;
  const secondaryIds=[];
  for(const [traitId,trait] of Object.entries(traits)){
   if(traitId==="standard")continue;
   const id=standard.id+"--"+traitId;need(id.length<=100,"派生武器IDが長すぎる");
   if(!variants.has(id)){need(!occupied.has(id),"派生武器IDが既存装備と衝突："+id);const w={...clone(standard),id,name:standard.name.slice(0,65)+"（"+trait.name+"型）",traitId};variants.set(id,w);occupied.add(id);out.push(w)}
   secondaryIds.push(id);
  }
  policies[person.id]={standardId:standard.id,secondaryIds,weaponType:standard.type};
 }
 return {weapons:out,policies};
}
function describeWeapon(id="standard"){
 const w=weaponTrait({weaponTrait:id}),pct=v=>Math.round((v-1)*100),signed=n=>(n>0?"+":"")+n;
 return [w.power!==1?(w.counterPower?"自発・援護威力":"威力")+signed(pct(w.power))+"%":"",w.cost?"攻撃・反撃STA消費"+signed(pct(w.cost))+"%":"",w.fatigue?"命中時追加STA −"+w.fatigue:"",w.ignoreDef?"DEF "+w.ignoreDef+"%無視":"",w.hit?"命中"+signed(w.hit)+"pt":"",w.critical?"会心+"+w.critical+"pt":"",w.incoming?"被ダメージ"+signed(pct(w.incoming))+"%":"",w.counterPower?"反撃威力+"+pct(w.counterPower)+"%":"",w.guardBreak?"通常防御軽減−"+w.guardBreak+"pt":""].filter(Boolean).join("・")||"補正なし";
}
const roundSta=x=>Math.round(x*100)/100;
// STA候補：最大10の表示を維持し、内部は小数2桁。旧ユニットの未定義値は満タン扱い。
const stamina=Object.freeze((()=>{
 const config=Object.freeze({max:10,combatCost:1,turnRecovery:1,restRecovery:3,penaltyPerMissing:8});
 function read(u){const max=Number.isInteger(u.maxSta)&&u.maxSta>0?u.maxSta:config.max;const current=Number.isFinite(u.sta)?roundSta(clamp(u.sta,0,max)):max;return {max,current,penalty:Math.ceil(roundSta(max-current)*config.penaltyPerMissing*(100-(u.staminaTraits?.penaltyReduction??0))/100-1e-9)}}
 function init(u){u.maxSta=config.max+(u.staminaTraits?.maxBonus??0);u.sta=u.maxSta;return u}
 function adjust(u,delta){const s=read(u);need(Number.isFinite(delta),"STA増減不正");u.maxSta=s.max;u.sta=roundSta(clamp(s.current+delta,0,s.max));return roundSta(u.sta-s.current)}
 function project(u,delta){const s=read(u);return {...u,maxSta:s.max,sta:roundSta(clamp(s.current+delta,0,s.max))}}
 function cost(u,attacking=true){return roundSta(config.combatCost*(attacking?(weaponTrait(u).cost??1)*(u.armorEffects?.staCostPercent??100)/100:1))}
 function exchange(participants,attackerIds=null){const unique=new Map();for(const u of participants){need(u&&typeof u.id==="string"&&u.id.length,"STA参加個体不正");unique.set(u.id,u)}return [...unique.values()].map(u=>({id:u.id,delta:adjust(u,-cost(u,attackerIds===null||attackerIds.includes(u.id))),sta:u.sta,maxSta:u.maxSta}))}
 function recover(u){return u.hp>0?adjust(u,config.turnRecovery+(u.staminaTraits?.recoveryBonus??0)):0}
 function rest(u){return u.hp>0?adjust(u,config.restRecovery+(u.staminaTraits?.restBonus??0)):0}
 return {config,read,init,adjust,project,cost,exchange,recover,rest}
})());
function create({distance,terrain,rng=Math.random,passiveRules=null,readUnits=()=>[],zocCount=null,areHostile=null,areFriendly=null}){
 need(typeof distance==="function"&&typeof terrain==="function"&&typeof rng==="function","戦闘依存処理が不足");
 need((areHostile===null||typeof areHostile==="function")&&(areFriendly===null||typeof areFriendly==="function"),"陣営関係判定が不正");
 const relations={...(areHostile?{areHostile}:{}),...(areFriendly?{areFriendly}:{})};
 function canAttack(a,b){
  if(!a||!b||a.hp<=0||b.hp<=0||!Number.isInteger(a.range)||a.range<1)return false;
  const hostile=areHostile?areHostile(a,b)===true:a.side!==b.side&&["ally","enemy"].includes(a.side)&&["ally","enemy"].includes(b.side);
  if(!hostile)return false;
  const d=distance(a.cell,b.cell);return d>=Math.max(1,a.minRange??1)&&d<=a.range
 }
 function strike(a,b,response="normal",mods={}){
  need(canAttack(a,b),"攻撃範囲外");
  need(["normal","counter","defend","evade"].includes(response),"対応が不正");
  need([a.atk,a.dex,b.def,b.agi].every(Number.isFinite),"戦闘能力不正");
  const t=terrain(b.cell,b.terrainClassId??b.movementClass??"infantry"),attackTerrain=terrain(a.cell,a.terrainClassId??a.movementClass??"infantry"),avoid=finite(t.avoidBonus),def=finite(t.defenseBonus),defPercent=finite(t.defensePercent),terrainHit=finite(attackTerrain.hitBonus);
  const count=zocCount?zocCount(a,b):0,encirclement=count>=4?{count,damagePercent:15,hit:20}:count===3?{count,damagePercent:10,hit:15}:count===2?{count,damagePercent:5,hit:10}:{count,damagePercent:0,hit:0};
  const passive=passiveRules?.modifiers(a,b,response,{units:readUnits(),distance,kind:mods.attackKind??"primary",firstTarget:mods.firstTarget!==false,zocCount:zocCount?count:null,...relations})??{};
  const guaranteedHit=mods.guaranteedHit===true,weapon=weaponTrait(a),defenderWeapon=weaponTrait(b),kind=mods.attackKind??"primary",weaponPower=kind==="counter"?(weapon.counterPower??weapon.power):weapon.power;
  const fatigue=u=>{const s=stamina.read(u);return passiveRules?passiveRules.fatiguePenalty(u,readUnits(),distance,roundSta(s.max-s.current)*stamina.config.penaltyPerMissing,relations):s.penalty};
  const attackerFatigue=fatigue(a),defenderFatigue=fatigue(b),extraFatigue=passiveRules?.extraFatigue(a,b,mods.attackKind??"primary",distance)??{onHit:0,onMiss:0};
  const armorFatigue=Math.max(finite(mods.staminaDamage),finite(a.armorEffects?.hitFatigue));if(armorFatigue>0){const resisted=passiveRules?.reduceExtra(b,armorFatigue)??{amount:armorFatigue,prevented:0};extraFatigue.onHit=Math.max(extraFatigue.onHit,resisted.amount);if(resisted.prevented)extraFatigue.veteranOnHit=true}
  let weaponFatigueOnHit=roundSta(stamina.config.combatCost*(weapon.fatigue??0));
  const extraReduction=response==="defend"?Math.max(0,finite(mods.extraFatigueReduction)):0;
  if(extraReduction){const saved=Math.min(extraReduction,extraFatigue.onHit??0);extraFatigue.onHit=Math.max(0,(extraFatigue.onHit??0)-saved);weaponFatigueOnHit=roundSta(Math.max(0,weaponFatigueOnHit-(extraReduction-saved)))}
  const ignoreDefPercent=clamp(Math.max(finite(passive.ignoreDefPercent),finite(mods.ignoreDefPercent),finite(weapon.ignoreDef),finite(a.armorEffects?.ignoreDef)),0,100),effectiveDef=Math.max(0,b.def*(1+defPercent/100)*(1-clamp(finite(b.armorBreakPercent),0,100)/100)*(1-ignoreDefPercent/100));
  const rawHit=75+(a.dex-b.agi)*3+finite(a.hitPt)+finite(a.armorEffects?.hitPt)+finite(weapon.hit)+finite(mods.hitAdd)+finite(passive.hitAdd)+encirclement.hit+terrainHit-avoid-attackerFatigue;
  const rawEvade=response==="evade"?30+(b.agi-a.dex)*5+finite(mods.evadeAdd)+finite(b.armorEffects?.evadePt)+finite(passive.evadeAdd)-defenderFatigue:0;
  const hit=guaranteedHit?100:clamp(rawHit,config.minHit,config.maxHit);
  const evade=guaranteedHit?0:clamp(rawEvade,config.minEvade,config.maxEvade);
  const normal=Math.max(1,Math.floor(Math.max(1,a.atk-effectiveDef-def)*weaponPower*(kind==="primary"&&a.movedSteps>=3?1+finite(a.armorEffects?.chargePower)/100:1)*(1+encirclement.damagePercent/100)*(1+finite(passive.damageBonus))+1e-9));const power=Math.max(finite(mods.powerMinimum),Math.floor(normal*finite(mods.powerMultiplier,1)+1e-9)-normal);const personal=Math.max(1,Math.floor((normal+power+finite(mods.damageAdd))*finite(mods.damageMultiplier,1)+1e-9));const base=Math.max(personal+finite(mods.orderMinimum),Math.floor(personal*finite(mods.orderMultiplier,1)+1e-9));const s=stamina.read(b),ratio=s.current/s.max,guardFatiguePenalty=ratio<.2?20:ratio<.4?10:0;
  const normalGuard=response==="defend"?Math.max(0,Math.max(50,finite(passive.defendReduction,50))-guardFatiguePenalty-Math.max(finite(mods.guardBreakPt),finite(weapon.guardBreak))):0;
  const specialGuard=response==="defend"&&finite(mods.defendReduction,50)>50?clamp(mods.defendReduction,50,100):0;
  const reduction=Math.max(normalGuard,specialGuard,clamp(Math.max(finite(mods.incomingReduction),finite(passive.incomingReduction),finite(b.armorEffects?.incomingReduction)),0,100));const rawDamage=Math.max(1,Math.floor(base*(100-reduction)/100*finite(defenderWeapon.incoming,1)+1e-9));
  const criticalRate=mods.guaranteedCritical?100:clamp(config.criticalRate+finite(a.criticalPt)+finite(a.armorEffects?.criticalPt)+finite(weapon.critical)+finite(mods.criticalAdd)+finite(passive.criticalAdd),0,100);
  const criticalMultiplier=Math.max(1,finite(mods.criticalMultiplier,config.criticalMultiplier),finite(passive.criticalMultiplier,config.criticalMultiplier));
  const rawCriticalDamage=Math.max(1,Math.floor(rawDamage*criticalMultiplier+1e-9));
  const gritAvailable=passiveRules?.canGrit(b)??false,gritNormal=gritAvailable&&rawDamage>=b.hp,gritCritical=gritAvailable&&rawCriticalDamage>=b.hp;
  const damage=gritNormal?b.hp-1:rawDamage,criticalDamage=gritCritical?b.hp-1:rawCriticalDamage;
  return {weaponTrait:a.weaponTrait??"standard",weaponPower,weaponFatigueOnHit,attackStaCost:stamina.cost(a),defendStaCost:stamina.cost(b,response==="counter"),encirclement,hit,evade,rawHit,rawEvade,guaranteedHit,gritNormal,gritCritical,extraFatigue,ignoreDefPercent,effectiveDef,guardFatiguePenalty:response==="defend"?guardFatiguePenalty:0,guardReduction:reduction,armorBreakOnHit:clamp(finite(mods.armorBreakPercent),0,100),passiveEffects:[...(passive.names??[]),...(gritNormal||gritCritical?[{id:"grit",name:"底力（致死時）",side:"defender"}]:[])],attackerFatigue,defenderFatigue,attackerSta:stamina.read(a),defenderSta:stamina.read(b),hitChance:hit/100*(1-evade/100),damage,criticalDamage,criticalRate,criticalMultiplier,terrainDefense:def,terrainDefensePercent:defPercent,terrainAvoid:avoid,terrainHit}
 }
 function chooseReaction(a,b){if(canAttack(b,a))return "counter";return strike(a,b,"evade").evade>=40?"evade":"defend"}
 function followUpSide(a,b,response,mods={}){
  if((mods.attackKind??"primary")!=="primary"||!Number.isFinite(a.agi)||!Number.isFinite(b.agi))return null;
  const qualifies=(x,y)=>x.agi>y.agi&&x.agi>=y.agi*config.followUpRatio;
  const ordinary={...a,range:a.baseAttackRange??a.range,minRange:a.baseMinRange??a.minRange};
  if(qualifies(a,b)&&canAttack(ordinary,b))return "attacker";
  if(response==="counter"&&qualifies(b,a)&&canAttack(b,a))return "defender";
  return null
 }
 function followForecast(a,b,response,side){
  return side==="attacker"?strike(a,b,response,{attackKind:"followup"}):strike(b,a,"normal",{attackKind:"followup"})
 }
 function forecast(a,b,response=chooseReaction(a,b),mods={}){
  need(response!=="counter"||canAttack(b,a),"反撃不可");
  const first=strike(a,b,response,mods),counter=response==="counter"?strike(b,a,"normal",{attackKind:"counter"}):null;
  const lethal=(s,hp)=>s.hitChance*((s.damage>=hp?1-s.criticalRate/100:0)+(s.criticalDamage>=hp?s.criticalRate/100:0));
  const survival=1-lethal(first,b.hp),preemptiveChance=counter&&(mods.attackKind??"primary")==="primary"&&passiveRules?.has(b,"preemptive_counter")?.5:0;
  const interruptedChance=preemptiveChance*lethal(counter??first,a.hp);
  const expected=(s,hp)=>s.hitChance*((1-s.criticalRate/100)*Math.min(s.damage,hp)+s.criticalRate/100*Math.min(s.criticalDamage,hp));
  const result={...first,response,counter,canCounter:canAttack(b,a),preemptiveChance,interruptedChance,counterExpected:counter?(preemptiveChance+(1-preemptiveChance)*survival)*expected(counter,a.hp):0,expectedDamage:(1-interruptedChance)*expected(first,b.hp),killChance:(1-interruptedChance)*(1-survival)};
  const side=followUpSide(a,b,response,mods);if(!side)return {...result,followUp:null,followUpSide:null,followUpChance:0};
  // Enumerate hit/miss/critical branches without consuming RNG. Follow-up only
  // happens if both are alive after the ordinary exchange.
  const outcomes=(s,hp)=>s?[{p:1-s.hitChance,hp},{p:s.hitChance*(1-s.criticalRate/100),hp:Math.max(0,hp-s.damage),grit:s.gritNormal},{p:s.hitChance*s.criticalRate/100,hp:Math.max(0,hp-s.criticalDamage),grit:s.gritCritical}].filter(v=>v.p>0):[{p:1,hp}];
  let extraA=0,extraB=0,extraKill=0,chance=0;
  for(const pre of [{p:1-preemptiveChance,on:false},{p:preemptiveChance,on:true}])if(pre.p>0)
   for(const f of outcomes(first,b.hp))for(const c of outcomes(counter,a.hp)){
    if(f.hp<=0||c.hp<=0)continue;const p=pre.p*f.p*c.p;chance+=p;
    const aa={...a,hp:c.hp,gritUsed:a.gritUsed||!!c.grit},bb={...b,hp:f.hp,gritUsed:b.gritUsed||!!f.grit};
    const q=followForecast(aa,bb,response,side),hp=side==="attacker"?bb.hp:aa.hp;
    if(side==="attacker"){extraB+=p*expected(q,hp);extraKill+=p*lethal(q,hp)}else extraA+=p*expected(q,hp)
   }
  return {...result,followUpSide:side,followUp:followForecast(a,b,response,side),followUpChance:chance,expectedDamage:result.expectedDamage+extraB,counterExpected:result.counterExpected+extraA,killChance:Math.min(1,result.killChance+extraKill)}
 }
 function draw(){const x=rng();need(Number.isFinite(x)&&x>=0&&x<1,"乱数が不正");return x*100}
 function roll(s,hp,miss){
   if(miss&&!s.guaranteedHit)return {hit:false,critical:false,reason:"forcedMiss",damage:0,hpAfter:hp,...(s.extraFatigue?.onMiss?{extraFatigue:s.extraFatigue.onMiss}:{}),...(s.extraFatigue?.veteranOnMiss?{veteranUsed:true}:{})};
   if(s.evade>0&&draw()<s.evade)return {hit:false,critical:false,reason:"evade",damage:0,hpAfter:hp,...(s.extraFatigue?.onMiss?{extraFatigue:s.extraFatigue.onMiss}:{}),...(s.extraFatigue?.veteranOnMiss?{veteranUsed:true}:{})};
   if(draw()>=s.hit)return {hit:false,critical:false,reason:"miss",damage:0,hpAfter:hp,...(s.extraFatigue?.onMiss?{extraFatigue:s.extraFatigue.onMiss}:{}),...(s.extraFatigue?.veteranOnMiss?{veteranUsed:true}:{})};
   const critical=draw()<s.criticalRate,damage=Math.min(hp,critical?s.criticalDamage:s.damage);
   return {hit:true,critical,reason:"hit",damage,hpAfter:hp-damage,gritUsed:critical?s.gritCritical:s.gritNormal,...(s.armorBreakOnHit?{armorBreakPercent:s.armorBreakOnHit}:{}),...((s.extraFatigue?.onHit??0)+(s.weaponFatigueOnHit??0)>0?{extraFatigue:roundSta((s.extraFatigue?.onHit??0)+(s.weaponFatigueOnHit??0))}:{}),...(s.extraFatigue?.veteranOnHit?{veteranUsed:true}:{})}
  }
 function resolvePrimary(a,b,response=chooseReaction(a,b),{forceMiss=false,modifiers={}}={}){const prediction=forecast(a,b,response,modifiers);return {prediction,first:roll(prediction,b.hp,forceMiss)}}
 function resolveOpening(a,b,response=chooseReaction(a,b),{forceMiss=false,modifiers={}}={}){
  const prediction=forecast(a,b,response,modifiers),preemptive=prediction.preemptiveChance>0&&draw()<prediction.preemptiveChance*100;
  const counter=preemptive?roll(prediction.counter,a.hp,false):null;
  const first=counter&&counter.hpAfter<=0?null:roll(prediction,b.hp,forceMiss);
  return {prediction,first,counter,preemptive}
 }
 function resolve(a,b,response=chooseReaction(a,b),opts={}){
  const opening=resolveOpening(a,b,response,opts),p=opening.prediction;
  const counter=opening.preemptive?opening.counter:p.counter&&opening.first.hpAfter>0?roll(p.counter,a.hp,false):null;
  const side=p.followUpSide,ahp=counter?.hpAfter??a.hp,bhp=opening.first?.hpAfter??b.hp;let followUp=null;
  if(side&&ahp>0&&bhp>0){const aa={...a,hp:ahp,gritUsed:a.gritUsed||!!counter?.gritUsed},bb={...b,hp:bhp,gritUsed:b.gritUsed||!!opening.first?.gritUsed};const q=followForecast(aa,bb,response,side);followUp=roll(q,side==="attacker"?bhp:ahp,false)}
  return {...opening,counter,followUp,followUpSide:side}
 }
 return {canAttack,chooseReaction,forecast,resolvePrimary,resolveOpening,resolve}
}
return {create,config,stamina,weaponTraits,weaponTrait,expandWeaponCatalog,describeWeapon};
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaCombat=api;})(typeof globalThis!=="undefined"?globalThis:this);
