// v0.22 試作・設計台帳由来。未対応効果は購入不可。既存共有保存未接続。
(function(root){const api=(function passiveRules(definitions,categories){
"use strict";
 const need=(v,m)=>{if(!v)throw Error(m)},clone=x=>JSON.parse(JSON.stringify(x)),own=(o,k)=>Object.hasOwn(o,k),keys=["HP","ATK","DEF","AGI","DEX"];
 const by=Object.fromEntries(definitions.map(d=>[d.id,d]));
 const starterIds=Object.freeze({mira:"skirmish",gareth:"ironwall",lucas:"charge",gina:"snipe",felix:"command"});
 const starterFor=id=>Object.hasOwn(starterIds,id)?starterIds[id]:null;
 const budget=lv=>Array.from({length:lv-1},(_,i)=>Math.ceil((i+2)/10)+1).reduce((a,b)=>a+b,0);
 const cost=n=>Array.from({length:n},(_,i)=>Math.min(5,1+Math.floor(i/5))).reduce((a,b)=>a+b,0);
 function initial(classId,level=30){return {classId,level,alloc:Object.fromEntries(keys.map(k=>[k,0])),owned:{}}}
 function inspect(s){
  const errors=[];if(!s||typeof s.classId!=="string"||!Number.isInteger(s.level)||s.level<1||s.level>50||!s.alloc||!s.owned||typeof s.owned!=="object"||Array.isArray(s.owned)||!keys.every(k=>Number.isInteger(s.alloc[k])&&s.alloc[k]>=0&&s.alloc[k]<=149))return {ok:false,errors:["育成データ不正"]};
  let spent=keys.reduce((n,k)=>n+cost(s.alloc[k]),0);const ids=Object.keys(s.owned);
  for(const id of ids){const d=own(by,id)?by[id]:null,paid=s.owned[id];if(!d||!d.implemented||!Number.isInteger(paid)||(paid===0?starterFor(s.characterId)!==id:paid<0||![d.pointCost,d.legacyCost].includes(paid))){errors.push("不正な習得記録 "+id);continue}spent+=paid;if(starterFor(s.characterId)!==id&&d.classIds&&!d.classIds.includes(s.classId))errors.push(d.name+"：兵科制限");if(d.requires.some(k=>!own(s.owned,k)))errors.push(d.name+"：前提不足")}
  const total=budget(s.level);if(spent>total)errors.push("ポイント不足");return {ok:!errors.length,errors,total,spent,remaining:total-spent};
 }
 function change(s,op){const before=inspect(s);if(!before.ok)return {ok:false,state:s,error:before.errors.join("／")};let next=clone(s);
  if(op.type==="learn"){const d=own(by,op.id)?by[op.id]:null;if(!d?.implemented||!Number.isInteger(d.pointCost)||own(next.owned,op.id))return {ok:false,state:s,error:"未対応・取得済み"};next.owned[d.id]=d.pointCost}
  else if(op.type==="raise"&&keys.includes(op.key))next.alloc[op.key]++;
  else if(op.type==="reset"){next=initial(s.classId,s.level);if(starterFor(s.characterId)){next.characterId=s.characterId;next.owned[starterFor(s.characterId)]=0}}
  else if(op.type==="level")next.level=op.level;
  else return {ok:false,state:s,error:"操作不正"};
  const summary=inspect(next);return summary.ok?{ok:true,state:next,summary}:{ok:false,state:s,error:summary.errors.join("／")};
 }
 // Canonical passive definitions for the existing character point/state engine.
 function catalogSkills(activeSkills=[]){
  return [...activeSkills.filter(s=>s.kind==="active").map(clone),...definitions.filter(d=>d.implemented).map(d=>({id:d.id,name:d.name,kind:"passive",pointCost:d.pointCost,legacyCost:d.legacyCost,spCost:0,classIds:clone(d.classIds),characterIds:null,unlock:{type:"points",minLevel:null,requires:[...d.requires]},effects:[],description:d.effect,uiCategory:d.uiCategory}))];
 }
 function fromCharacter(t){
  const s={classId:t.classId,level:t.lv,alloc:Object.fromEntries(keys.map((k,i)=>[k,t.alloc[i]])),owned:clone(t.owned)};
  const starter=starterFor(t.id);if(starter){s.characterId=t.id;if(!own(s.owned,starter))s.owned[starter]=0}
  need(inspect(s).ok,"人物パッシブ・育成ポイント不正");return s
 }
 function active(s){need(inspect(s).ok,"不正なパッシブビルド");const highest=new Map();for(const id of Object.keys(s.owned)){const d=by[id],prior=highest.get(d.series);if(!prior||d.rank>prior.rank)highest.set(d.series,d)}return [...highest.values()].map(d=>d.id)}
 function attach(u,s){need(inspect(s).ok,"パッシブビルド不正");u.passiveIds=active(s);u.gritUsed=false;u.moraleUsed=false;u.veteranUsed=false;u.passiveClassId=s.classId;u.staminaTraits=staminaProfile(u);u.moveCostDiscount=has(u,"terrain_mastery")?1:0;return u}
 function has(u,id){return Array.isArray(u?.passiveIds)&&u.passiveIds.includes(id)}
 function effective(u){const highest=new Map();for(const id of u?.passiveIds??[]){const d=own(by,id)?by[id]:null;if(!d?.implemented)continue;const prior=highest.get(d.series);if(!prior||d.rank>prior.rank)highest.set(d.series,d)}return [...highest.values()]}
 function staminaProfile(u){const ds=effective(u),rank=series=>ds.find(d=>d.series===series)?.rank??0;return {maxBonus:rank('endurance')*2,recoveryBonus:rank('stamina_recovery'),penaltyReduction:rank('composure')*25,restBonus:has(u,'rest_mastery')?2:0}}
 function fatiguePenalty(u,units,distance,raw,{areFriendly=(a,b)=>a.side===b.side}={}){const leader=units.find(v=>v.id!==u.id&&areFriendly(u,v)&&v.hp>0&&distance(u.cell,v.cell)===1&&has(v,'leadership'));const reduction=Math.max(u.staminaTraits?.penaltyReduction??staminaProfile(u).penaltyReduction,leader?30:0);return Math.ceil(raw*(100-reduction)/100)}
 function reduceExtra(u,amount){const prevented=amount>0&&has(u,"veteran")&&!u.veteranUsed?1:0;return {amount:amount-prevented,prevented}}
 function extraFatigue(a,b,kind,distance){const intimidation=kind==='primary'&&has(a,'intimidation'),suppression=kind==='primary'&&distance(a.cell,b.cell)>=2&&has(a,'suppressive_shot'),hit=reduceExtra(b,intimidation||suppression?1:0),miss=reduceExtra(b,intimidation?1:0);return {onHit:hit.amount,onMiss:miss.amount,...(hit.prevented?{veteranOnHit:true}:{}),...(miss.prevented?{veteranOnMiss:true}:{})}}
 const fatigueDefinitions=[
 {id:"disrupt_order",name:"撹乱指令",spCost:3,side:"enemy",radius:0,amount:-2},
 {id:"disrupt_line",name:"戦線撹乱",spCost:5,side:"enemy",radius:1,amount:-1},
 {id:"encourage",name:"激励",spCost:3,side:"ally",radius:0,amount:3},
 {id:"reorganize_line",name:"戦線再編",spCost:5,side:"ally",radius:1,amount:2}];
 function fatigueSkills(u,{includeUnavailable=false}={}){
  if(!u||u.hp<=0||u.acted)return [];
  const common=(u.passiveClassId==="tactician"||u.baseClassId==="tactician"||["field-commander","signal-officer"].includes(u.passiveClassId))?fatigueDefinitions:[];
  const personal=u.characterId==="felix"?(u.skillDefinitions??[]).flatMap(s=>{
   const source=s.sourceSkillId??s.id,e=s.effects?.[0],c=s.conditions??{},enemy=source==="felix_analysis";
   if(!["felix_analysis","felix_resupply","felix_logistics"].includes(source)||s.kind!=="active"||s.timing!=="own_action"||s.duration!=="instant"||s.normalActionCost!==1||s.unlock?.type!=="character_level"||!s.characterIds?.includes("felix")||s.target!==(enemy?"enemy":"ally")||c.distanceMax!==3||c.radius!==(source==="felix_logistics"?1:0)||c.excludeSelf!==true||s.effects.length!==1||e?.type!==(enemy?"stamina_damage":"stamina_restore")||!Number.isInteger(e.value)||e.value<1||e.value>100||!Number.isInteger(s.spCost)||s.spCost<0)return [];
   return [{id:s.id,name:s.name,spCost:s.spCost,side:s.target,radius:c.radius,amount:(enemy?-1:1)*e.value}]
  }):[];
  return [...common,...personal].filter(d=>includeUnavailable||u.sp>=d.spCost).map(clone)
 }
 function fatiguePlan(a,id,anchor,{units,distance,stamina,cells,areFriendly=(a,b)=>a.side===b.side,areHostile=(a,b)=>a.side!==b.side}){
  const d=fatigueSkills(a).find(x=>x.id===id);need(d,"疲労スキル使用不可");need(cells.includes(anchor)&&distance(a.cell,anchor)<=3,"疲労スキル射程外");
  const amount=d.amount<0?d.amount-(has(a,"psychological_warfare")?1:0):d.amount+(a.armorEffects?.fatigueRestore??0);
  const targets=units.filter(u=>u.hp>0&&u.id!==a.id&&["ally","enemy"].includes(u.side)&&(d.side==="ally"?areFriendly(a,u):areHostile(a,u))&&distance(anchor,u.cell)<=d.radius).map(u=>{
   const s=stamina.read(u),r=amount<0?reduceExtra(u,-amount):{amount,prevented:0},delta=amount<0?-r.amount:r.amount;
   return {id:u.id,name:u.name,before:s.current,after:Math.max(0,Math.min(s.max,s.current+delta)),prevented:r.prevented}
  }).filter(t=>t.before!==t.after||t.prevented);
  return {...d,anchor,amount,targets}
 }
 function onKill(a,b,units,distance,{areFriendly=(x,y)=>x.side===y.side}={}){const morale=has(a,'battle_morale')&&!a.moraleUsed&&a.hp>0&&a.sp<a.maxSp;if(morale){a.sp++;a.moraleUsed=true}const targets=has(a,'demoralize')?units.filter(u=>u.id!==b.id&&areFriendly(b,u)&&u.hp>0&&distance(u.cell,b.cell)===1):[];return {morale,targets}}
 function resetCycle(u){u.moraleUsed=false;u.veteranUsed=false}
 function modifiers(a,b,response,{units=[],distance=()=>Infinity,kind="primary",firstTarget=true,zocCount=null,areFriendly=(x,y)=>x.side===y.side,areHostile=null}={}){
  const m={hitAdd:0,evadeAdd:0,criticalAdd:0,criticalMultiplier:1.5,defendReduction:50,damageBonus:0,incomingReduction:0,ignoreDefPercent:0,names:[]};
  const living=units.filter(v=>v.hp>0),adjacent=u=>living.some(v=>v.id!==u.id&&areFriendly(u,v)&&distance(u.cell,v.cell)===1);
  const third= living.some(v=>v.id!==a.id&&v.id!==b.id&&(distance(a.cell,v.cell)===1||distance(b.cell,v.cell)===1));
  const zocSources=zocCount??new Set([a,...living.filter(v=>v.id!==a.id)].filter(v=> (areHostile?areHostile(v,b):v.side===a.side)&&v.hp>0&&v.range>=1&&(v.minRange??1)<=1&&distance(v.cell,b.cell)===1).map(v=>v.id)).size;
  const hpRatio=u=>u.maxHp>0?u.hp/u.maxHp:1;
  function apply(u,offense){for(const d of effective(u)){let used=false;
   if(offense&&d.hitPt!==undefined){m.hitAdd+=d.hitPt;used=true}
   if(!offense&&response==="evade"&&d.evadePt!==undefined){m.evadeAdd+=d.evadePt;used=true}
   if(offense&&d.criticalPt!==undefined){m.criticalAdd+=d.criticalPt;used=true}
   if(offense&&d.criticalMultiplier!==undefined){m.criticalMultiplier=Math.max(m.criticalMultiplier,d.criticalMultiplier);used=true}
   if((d.id==="solidarity"&&adjacent(u))||(d.id==="skirmish"&&!adjacent(u))){if(offense){m.hitAdd+=d.id==="solidarity"?5:10;used=true}else if(response==="evade"){m.evadeAdd+=d.id==="solidarity"?5:10;used=true}}
   if(!offense&&response==="defend"&&d.id==="ironwall"){m.defendReduction=65;used=true}
   if(offense){
    const bonus=d.id==="duel"&&!third?.15:d.id==="encirclement"&&zocSources>=2?.15:d.id==="desperation"&&hpRatio(a)<=.3?.2:d.id==="counter_mastery"&&kind==="counter"?.15:d.id==="opening_attack"&&kind==="primary"&&hpRatio(b)===1?.15:d.id==="finishing_attack"&&kind==="primary"&&hpRatio(b)<=.3?.15:d.id==="charge"&&kind==="primary"&&firstTarget&&(a.movedSteps??0)>=3?.2:0;
    if(bonus){m.damageBonus+=bonus;used=true}
    if(d.id==="armor_slayer"&&(b.passiveClassId==="heavy-armor"||b.classId==="heavy-armor"||b.movementClass==="heavy")){m.damageBonus+=.25;used=true}
    if(d.id==="defense_insight"&&response==="defend"){m.damageBonus+=.2;used=true}
    if(d.series==="penetration"){m.ignoreDefPercent=Math.max(m.ignoreDefPercent,d.rank*10);used=true}
    if(d.id==="encirclement_mastery"&&zocSources>=2){m.ignoreDefPercent=Math.max(m.ignoreDefPercent,20);used=true}
    if(d.id==="fatigue_exploit"){const n=Math.min(.25,Math.max(0,(b.maxSta??10)-(b.sta??b.maxSta??10))*.05);if(n){m.damageBonus+=n;used=true}}
    if(d.id==="snipe"&&kind==="primary"&&!a.moved&&(a.movedSteps??0)===0){m.hitAdd+=15;used=true}
   }
   if(!offense&&d.id==="defensive_formation"&&adjacent(u)){m.incomingReduction=10;used=true}
   if(used)m.names.push({id:d.id,name:d.name,side:offense?"attacker":"defender"});
  }}
  apply(a,true);apply(b,false);
  const commander=living.find(u=>u.id!==a.id&&areFriendly(a,u)&&distance(u.cell,a.cell)===1&&has(u,"command"));
  if(commander){m.hitAdd+=10;m.names.push({id:"command",name:by.command.name,side:"attacker",sourceId:commander.id})}
  m.damageBonus=Math.min(.4,m.damageBonus);return m
 }
 function canGrit(u){return has(u,"grit")&&!u.gritUsed&&u.maxHp>0&&u.hp>0&&u.hp/u.maxHp>=.3}
 function applyMobility(u){if(has(u,"fleet"))u.move=Math.min(80,u.move+1);if(has(u,"long_range")&&["bow","longbow","crossbow"].includes(u.weaponType)&&u.range>0)u.range++;return u}
 function start(u){if(has(u,"focus")&&Number.isInteger(u.sp)&&Number.isInteger(u.maxSp)){const before=u.sp;u.sp=Math.min(u.maxSp,u.sp+2);return u.sp-before}return 0}
 function recoverSp(u){if(u.hp<=0||!has(u,"discipline")||!Number.isInteger(u.sp)||!Number.isInteger(u.maxSp))return 0;const before=u.sp;u.sp=Math.min(u.maxSp,u.sp+1);return u.sp-before}
 function supportCost(u,cost){return has(u,"support_mastery")&&cost>0?Math.max(1,cost-1):cost}
 function coverPercent(u,percent){return has(u,"support_shot_mastery")?Math.max(65,percent):percent}
 function heal(u,amount){if(u.hp<=0||!Number.isFinite(u.maxHp)||u.maxHp<=0||!Number.isFinite(amount)||amount<=0)return 0;const prior=u.hp;u.hp=Math.min(u.maxHp,u.hp+Math.floor(amount*(has(u,"healing_mastery")?1.25:1)));return u.hp-prior}
 function recoverHp(u){if(u.hp<=0||!Number.isFinite(u.maxHp)||u.maxHp<=0)return 0;const rate=has(u,"natural_heal")?.1:has(u,"self_heal")?.05:0;if(!rate)return 0;return heal(u,Math.max(1,Math.floor(u.maxHp*rate)))}
 return {definitions:clone(definitions),categories:clone(categories),keys,budget,cost,initial,inspect,change,catalogSkills,fromCharacter,active,attach,modifiers,has,staminaProfile,fatiguePenalty,extraFatigue,reduceExtra,fatigueSkills,fatiguePlan,onKill,resetCycle,canGrit,applyMobility,start,recoverSp,recoverHp,heal,supportCost,coverPercent}
})([
  {
    "id": "focus",
    "name": "精神集中",
    "series": "focus",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 3,
    "legacyCost": 3,
    "requires": [],
    "implemented": true,
    "effect": "ステージ開始時SP+2",
    "uiCategory": "recovery",
    "historicalMinLevel": 5
  },
  {
    "id": "discipline",
    "name": "精神統制",
    "series": "discipline",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": 6,
    "requires": [
      "focus"
    ],
    "implemented": true,
    "effect": "自陣営ターン開始時SP回復+1",
    "uiCategory": "recovery",
    "historicalMinLevel": 15
  },
  {
    "id": "precision",
    "name": "精密攻撃Ⅰ",
    "series": "precision",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 3,
    "legacyCost": 4,
    "requires": [],
    "implemented": true,
    "effect": "命中+10pt",
    "hitPt": 10,
    "uiCategory": "accuracy",
    "historicalMinLevel": 5
  },
  {
    "id": "vital",
    "name": "急所狙いⅠ",
    "series": "vital",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 2,
    "legacyCost": 4,
    "requires": [],
    "implemented": true,
    "effect": "会心率+5pt",
    "criticalPt": 5,
    "uiCategory": "critical",
    "historicalMinLevel": 5
  },
  {
    "id": "grit",
    "name": "底力",
    "series": "grit",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": 5,
    "requires": [],
    "implemented": true,
    "effect": "攻撃直前HP30%以上で致死ダメージをHP1で耐える",
    "uiCategory": "defense",
    "historicalMinLevel": 15
  },
  {
    "id": "solidarity",
    "name": "連帯",
    "series": "solidarity",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 4,
    "legacyCost": 4,
    "requires": [],
    "implemented": true,
    "effect": "味方隣接時、命中・回避+5pt",
    "uiCategory": "teamwork",
    "historicalMinLevel": 5
  },
  {
    "id": "encirclement",
    "name": "包囲戦術",
    "series": "encirclement",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": 5,
    "requires": [],
    "implemented": true,
    "effect": "ZOC包囲成立時、基本包囲補正とは別にダメージ1.15倍",
    "uiCategory": "teamwork",
    "historicalMinLevel": 10
  },
  {
    "id": "duel",
    "name": "一騎打ち",
    "series": "duel",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": 5,
    "requires": [],
    "implemented": true,
    "effect": "両当事者に他ユニットが隣接しない場合ダメージ1.15倍",
    "uiCategory": "offense",
    "historicalMinLevel": 10
  },
  {
    "id": "skirmish",
    "name": "遊撃戦術",
    "series": "skirmish",
    "rank": 1,
    "classIds": [
      "mobile-infantry"
    ],
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": 5,
    "requires": [],
    "implemented": true,
    "effect": "味方非隣接時、命中・回避+10pt",
    "uiCategory": "teamwork",
    "historicalMinLevel": 10
  },
  {
    "id": "ironwall",
    "name": "鉄壁",
    "series": "ironwall",
    "rank": 1,
    "classIds": [
      "heavy-armor"
    ],
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": 5,
    "requires": [],
    "implemented": true,
    "effect": "防御時の軽減率65%",
    "uiCategory": "defense",
    "historicalMinLevel": 10
  },
  {
    "id": "charge",
    "name": "疾風迅雷",
    "series": "charge",
    "rank": 1,
    "classIds": [
      "cavalry"
    ],
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": 5,
    "requires": [],
    "implemented": true,
    "effect": "実移動3ヘックス以上の最初の攻撃1.2倍",
    "uiCategory": "offense",
    "historicalMinLevel": 10
  },
  {
    "id": "snipe",
    "name": "狙撃",
    "series": "snipe",
    "rank": 1,
    "classIds": [
      "archer"
    ],
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": 5,
    "requires": [],
    "implemented": true,
    "effect": "移動なしの主攻撃で命中+15pt",
    "uiCategory": "accuracy",
    "historicalMinLevel": 10
  },
  {
    "id": "command",
    "name": "戦術指揮",
    "series": "command",
    "rank": 1,
    "classIds": [
      "tactician"
    ],
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": 6,
    "requires": [],
    "implemented": true,
    "effect": "隣接味方の命中+10pt（自身除外・重複なし）",
    "uiCategory": "teamwork",
    "historicalMinLevel": 10
  },
  {
    "id": "precision_2",
    "name": "精密攻撃Ⅱ",
    "series": "precision",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [
      "precision"
    ],
    "implemented": true,
    "effect": "命中+20pt",
    "hitPt": 20,
    "uiCategory": "accuracy",
    "historicalMinLevel": 15
  },
  {
    "id": "precision_3",
    "name": "精密攻撃Ⅲ",
    "series": "precision",
    "rank": 3,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [
      "precision_2"
    ],
    "implemented": true,
    "effect": "命中+30pt",
    "hitPt": 30,
    "uiCategory": "accuracy",
    "historicalMinLevel": 25
  },
  {
    "id": "evade_1",
    "name": "回避術Ⅰ",
    "series": "evade",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 3,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "回避選択判定+10pt",
    "evadePt": 10,
    "uiCategory": "accuracy",
    "historicalMinLevel": 5
  },
  {
    "id": "evade_2",
    "name": "回避術Ⅱ",
    "series": "evade",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [
      "evade_1"
    ],
    "implemented": true,
    "effect": "回避選択判定+20pt",
    "evadePt": 20,
    "uiCategory": "accuracy",
    "historicalMinLevel": 15
  },
  {
    "id": "evade_3",
    "name": "回避術Ⅲ",
    "series": "evade",
    "rank": 3,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [
      "evade_2"
    ],
    "implemented": true,
    "effect": "回避選択判定+30pt",
    "evadePt": 30,
    "uiCategory": "accuracy",
    "historicalMinLevel": 25
  },
  {
    "id": "vital_2",
    "name": "急所狙いⅡ",
    "series": "vital",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 4,
    "legacyCost": null,
    "requires": [
      "vital"
    ],
    "implemented": true,
    "effect": "会心率+10pt",
    "criticalPt": 10,
    "uiCategory": "critical",
    "historicalMinLevel": 15
  },
  {
    "id": "vital_3",
    "name": "急所狙いⅢ",
    "series": "vital",
    "rank": 3,
    "classIds": null,
    "minLevel": null,
    "pointCost": 7,
    "legacyCost": null,
    "requires": [
      "vital_2"
    ],
    "implemented": true,
    "effect": "会心率+20pt",
    "criticalPt": 20,
    "uiCategory": "critical",
    "historicalMinLevel": 25
  },
  {
    "id": "critical_power_1",
    "name": "会心強撃Ⅰ",
    "series": "critical_power",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 3,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "会心威力1.6倍（基本1.5倍案）",
    "criticalMultiplier": 1.6,
    "uiCategory": "critical",
    "historicalMinLevel": 10
  },
  {
    "id": "critical_power_2",
    "name": "会心強撃Ⅱ",
    "series": "critical_power",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [
      "critical_power_1"
    ],
    "implemented": true,
    "effect": "会心威力1.8倍（基本1.5倍案）",
    "criticalMultiplier": 1.8,
    "uiCategory": "critical",
    "historicalMinLevel": 20
  },
  {
    "id": "critical_power_3",
    "name": "会心強撃Ⅲ",
    "series": "critical_power",
    "rank": 3,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [
      "critical_power_2"
    ],
    "implemented": true,
    "effect": "会心威力2倍（基本1.5倍案）",
    "criticalMultiplier": 2,
    "uiCategory": "critical",
    "historicalMinLevel": 30
  },
  {
    "id": "fleet",
    "name": "健脚",
    "series": "fleet",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 10,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "MOV+1",
    "uiCategory": "mobility",
    "historicalMinLevel": 15
  },
  {
    "id": "long_range",
    "name": "遠距離射撃",
    "series": "long_range",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 12,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "弓・弩の最大射程+1",
    "uiCategory": "mobility",
    "historicalMinLevel": 20
  },
  {
    "id": "self_heal",
    "name": "自己治癒",
    "series": "healing",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "自軍ターン開始時最大HP5%回復、最低1",
    "uiCategory": "recovery",
    "historicalMinLevel": 10
  },
  {
    "id": "natural_heal",
    "name": "自然治癒",
    "series": "healing",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [
      "self_heal"
    ],
    "implemented": true,
    "effect": "自己治癒を最大HP10%回復へ置換",
    "uiCategory": "recovery",
    "historicalMinLevel": 25
  },
  {
    "id": "counter_mastery",
    "name": "反撃の心得",
    "series": "counter_mastery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "反撃ダメージ1.15倍",
    "uiCategory": "offense",
    "historicalMinLevel": 10
  },
  {
    "id": "desperation",
    "name": "背水の陣",
    "series": "desperation",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "HP30%以下で攻撃1.2倍",
    "uiCategory": "offense",
    "historicalMinLevel": 15
  },
  {
    "id": "terrain_mastery",
    "name": "地形適応",
    "series": "terrain_mastery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "悪路移動コスト-1、最低1",
    "uiCategory": "mobility",
    "historicalMinLevel": 10
  },
  {
    "id": "defensive_formation",
    "name": "防御陣形",
    "series": "defensive_formation",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "味方隣接時被ダメージ10%軽減",
    "uiCategory": "defense",
    "historicalMinLevel": 10
  },
  {
    "id": "battle_morale",
    "name": "戦意高揚",
    "series": "battle_morale",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "敵撃破時SP+1、自軍周期1回",
    "uiCategory": "recovery",
    "historicalMinLevel": 15
  },
  {
    "id": "opening_attack",
    "name": "先制戦術",
    "series": "opening_attack",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "満HPの敵への主攻撃1.15倍",
    "uiCategory": "offense",
    "historicalMinLevel": 10
  },
  {
    "id": "finishing_attack",
    "name": "追撃戦術",
    "series": "finishing_attack",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "HP30%以下の敵への主攻撃1.15倍",
    "uiCategory": "offense",
    "historicalMinLevel": 10
  },
  {
    "id": "healing_mastery",
    "name": "救護の心得",
    "series": "healing_mastery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 4,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "被HP回復量1.25倍",
    "uiCategory": "recovery",
    "historicalMinLevel": 10
  },
  {
    "id": "support_shot_mastery",
    "name": "援護の心得",
    "series": "support_shot_mastery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "援護射撃威力50→65%",
    "uiCategory": "teamwork",
    "historicalMinLevel": 15
  },
  {
    "id": "support_mastery",
    "name": "戦術熟練",
    "series": "support_mastery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 10,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "連携アクティブ消費SP-1、最低1",
    "uiCategory": "teamwork",
    "historicalMinLevel": 20
  },
  {
    "id": "canto",
    "name": "再移動",
    "series": "canto",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "攻撃後残MOVで移動、通常地形/ZOC適用、再攻撃/アイテム/休息不可、強行軍残量も候補",
    "uiCategory": "mobility",
    "historicalMinLevel": 15
  },
  {
    "id": "preemptive_counter",
    "name": "先制反撃",
    "series": "preemptive_counter",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 10,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "合法反撃選択時50%先に反撃、撃破時敵攻撃なし、反撃二重なし、疲労通常蓄積",
    "uiCategory": "offense",
    "historicalMinLevel": 20
  },
  {
    "id": "rest_mastery",
    "name": "休息術",
    "series": "rest_mastery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 4,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "休息時STA回復+2",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 10
  },
  {
    "id": "veteran",
    "name": "百戦錬磨",
    "series": "veteran",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "自陣営1周期につき最初の追加疲労を1軽減。通常戦闘消費は必ず発生（試作）",
    "uiCategory": "stamina",
    "trialPrice": true
  },
  {
    "id": "intimidation",
    "name": "威圧",
    "series": "intimidation",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "主攻撃した敵のSTA追加-1、ミスでも",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 10
  },
  {
    "id": "suppressive_shot",
    "name": "牽制射撃",
    "series": "suppressive_shot",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "遠隔攻撃命中時敵STA追加-1",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 10
  },
  {
    "id": "psychological_warfare",
    "name": "心理戦",
    "series": "psychological_warfare",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "疲労付与アクティブ効果+1",
    "uiCategory": "stamina",
    "trialPrice": true
  },
  {
    "id": "fatigue_exploit",
    "name": "疲労看破",
    "series": "fatigue_exploit",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "敵STA欠損1につきダメージ+5%、最大+25%",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 15
  },
  {
    "id": "leadership",
    "name": "統率力",
    "series": "leadership",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "隣接味方の疲労補正30%軽減",
    "uiCategory": "teamwork",
    "trialPrice": true,
    "historicalMinLevel": 15
  },
  {
    "id": "demoralize",
    "name": "戦意喪失",
    "series": "demoralize",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "敵撃破時その敵に隣接する敵STA-1",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 15
  },
  {
    "id": "armor_slayer",
    "name": "重装兵特効",
    "series": "armor_slayer",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "対重装兵ダメージ1.25倍",
    "uiCategory": "armor",
    "trialPrice": true
  },
  {
    "id": "defense_insight",
    "name": "防御看破",
    "series": "defense_insight",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "防御選択中の敵へのダメージ1.2倍",
    "uiCategory": "armor",
    "trialPrice": true
  },
  {
    "id": "encirclement_mastery",
    "name": "包囲熟練",
    "series": "encirclement_mastery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "包囲成立時敵DEF20%無視",
    "uiCategory": "armor",
    "trialPrice": true
  },
  {
    "id": "endurance_1",
    "name": "持久力Ⅰ",
    "series": "endurance",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 3,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "最大STA+2",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 5
  },
  {
    "id": "endurance_2",
    "name": "持久力Ⅱ",
    "series": "endurance",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [
      "endurance_1"
    ],
    "implemented": true,
    "effect": "最大STA+4",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 15
  },
  {
    "id": "endurance_3",
    "name": "持久力Ⅲ",
    "series": "endurance",
    "rank": 3,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [
      "endurance_2"
    ],
    "implemented": true,
    "effect": "最大STA+6",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 25
  },
  {
    "id": "stamina_recovery_1",
    "name": "回復力Ⅰ",
    "series": "stamina_recovery",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 6,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "自然STA回復+1",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 10
  },
  {
    "id": "stamina_recovery_2",
    "name": "回復力Ⅱ",
    "series": "stamina_recovery",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 10,
    "legacyCost": null,
    "requires": [
      "stamina_recovery_1"
    ],
    "implemented": true,
    "effect": "自然STA回復+2",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 20
  },
  {
    "id": "composure_1",
    "name": "冷静Ⅰ",
    "series": "composure",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 3,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "疲労補正軽減%25",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 5
  },
  {
    "id": "composure_2",
    "name": "冷静Ⅱ",
    "series": "composure",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [
      "composure_1"
    ],
    "implemented": true,
    "effect": "疲労補正軽減%50",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 15
  },
  {
    "id": "composure_3",
    "name": "冷静Ⅲ",
    "series": "composure",
    "rank": 3,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [
      "composure_2"
    ],
    "implemented": true,
    "effect": "疲労補正軽減%75",
    "uiCategory": "stamina",
    "trialPrice": true,
    "historicalMinLevel": 25
  },
  {
    "id": "penetration_1",
    "name": "貫通術Ⅰ",
    "series": "penetration",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 3,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "敵DEF無視%10",
    "uiCategory": "armor",
    "trialPrice": true
  },
  {
    "id": "penetration_2",
    "name": "貫通術Ⅱ",
    "series": "penetration",
    "rank": 2,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [
      "penetration_1"
    ],
    "implemented": true,
    "effect": "敵DEF無視%20",
    "uiCategory": "armor",
    "trialPrice": true
  },
  {
    "id": "penetration_3",
    "name": "貫通術Ⅲ",
    "series": "penetration",
    "rank": 3,
    "classIds": null,
    "minLevel": null,
    "pointCost": 8,
    "legacyCost": null,
    "requires": [
      "penetration_2"
    ],
    "implemented": true,
    "effect": "敵DEF無視%30",
    "uiCategory": "armor",
    "trialPrice": true
  },
  {
    "id": "tactic_resistance",
    "name": "計略耐性",
    "series": "tactic_resistance",
    "rank": 1,
    "classIds": null,
    "minLevel": null,
    "pointCost": 5,
    "legacyCost": null,
    "requires": [],
    "implemented": true,
    "effect": "挑発・偽報成功率-15pt、威嚇による士気低下25%軽減",
    "uiCategory": "teamwork",
    "trialPrice": true
  }
],[{"id":"accuracy","name":"命中・回避","skillIds":["precision","precision_2","precision_3","evade_1","evade_2","evade_3","snipe"]},{"id":"critical","name":"会心","skillIds":["vital","vital_2","vital_3","critical_power_1","critical_power_2","critical_power_3"]},{"id":"offense","name":"攻撃・反撃","skillIds":["duel","charge","counter_mastery","desperation","opening_attack","finishing_attack","preemptive_counter"]},{"id":"defense","name":"防御・生存","skillIds":["grit","ironwall","defensive_formation"]},{"id":"mobility","name":"移動・射程","skillIds":["fleet","long_range","terrain_mastery","canto"]},{"id":"recovery","name":"HP・SP回復","skillIds":["focus","discipline","self_heal","natural_heal","battle_morale","healing_mastery"]},{"id":"stamina","name":"疲労・持久力","skillIds":["endurance_1","endurance_2","endurance_3","stamina_recovery_1","stamina_recovery_2","composure_1","composure_2","composure_3","rest_mastery","veteran","intimidation","suppressive_shot","psychological_warfare","fatigue_exploit","demoralize"]},{"id":"teamwork","name":"連携・指揮","skillIds":["solidarity","encirclement","skirmish","command","support_shot_mastery","support_mastery","leadership","tactic_resistance"]},{"id":"armor","name":"装甲・防御対策","skillIds":["penetration_1","penetration_2","penetration_3","armor_slayer","defense_insight","encirclement_mastery"]}]);if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaPassives=api;})(typeof globalThis!=="undefined"?globalThis:this);
