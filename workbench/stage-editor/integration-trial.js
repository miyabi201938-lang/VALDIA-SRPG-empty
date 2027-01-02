// 仮設定・正式本体未接続。統合試験ホスト。
(function(root){const M=typeof module!=="undefined"&&module.exports?require('./model.js'):root.ValdiaStage,R=typeof module!=="undefined"&&module.exports?require('./runtime.js'):root.ValdiaStageRuntime,A=typeof module!=="undefined"&&module.exports?require('../enemy-ai/battle-adapter.js'):root.ValdiaEnemyRuntime;const api=(function integration(M,R,A){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(x,m)=>{if(!x)throw Error(m)};
function sample(rules,mode="split"){
 const cells={},objects=[];for(let r=0;r<5;r++)for(let c=0;c<8;c++){cells[c+","+r]="plain-grass-day-master-no-tufts-560x440";if(c===3&&r!==2)objects.push({id:"decal-river-straight-composite",c,r,layer:"decoration"})}
 const map={format:"valdia-hex-map",version:3,geometry:{type:"regular-hex-flat-side",oddRowOffsetX:256.7},cols:8,rows:5,cells,objects,terrainOverrides:{"4,2":{moveCost:2,defenseBonus:1,avoidBonus:10}}};
 const chars={leader:{name:"試験隊長",faction:"ally",movementClass:"infantry",hp:40,move:4,range:1,atk:14,def:4,dex:8,agi:6},partner:{name:"試験重装兵",faction:"ally",movementClass:"heavy",hp:35,move:3,range:1,atk:12,def:6,dex:6,agi:4},soldier:{name:"試験兵",faction:"enemy",movementClass:"infantry",hp:18,move:3,range:1,atk:7,def:2,dex:5,agi:4},reserve:{name:"試験予備兵",faction:"enemy",movementClass:"infantry",hp:15,move:4,range:1,atk:6,def:2,dex:5,agi:4}};
 const d=M.fresh(map,"trial-v1");d.id="integration-trial";d.title="統合試験（仮設定）";d.alertMode="firstAttack";
 const p=(id,characterId,cell,group=null)=>({id,characterId,cell,side:chars[characterId].faction,level:1,movementClass:chars[characterId].movementClass,group});
 d.placements=[p("leader-fixed","leader","5,2"),p("a1","soldier","4,2","A"),p("a2","soldier","2,2","A"),p("b1","reserve","1,3",mode==="allA"?"A":"B")];
 d.deployment={cells:["5,1","6,1","5,3","6,3"],min:2,max:2,required:["leader","partner"]};
 const g=(id,conditions,delayRounds)=>({id,name:id+"部隊",start:{mode:"all",conditions,delayRounds},mission:{profile:"assault"}});
 d.groups=[g("A",[{type:"groupAttacked"}],0)];if(mode!=="allA")d.groups.push(g("B",[{type:"groupEngaged",groupId:"A"}],1));
 d.defeat={type:"defeatCharacter",characterId:"leader"};
 d.events=[{id:"trial-talk",name:"戦闘前会話",once:true,trigger:{type:"beforeBattle",first:"leader",second:"soldier",directional:false},actions:[{type:"dialogue",path:"workbench/stage-editor/trial-dialogue.json"}]}];
 return {stage:d,characters:chars,rules:clone(rules),availableIds:["leader","partner"],levels:{partner:1}}
}
// v0.23: pure post-movement policy. Does not mutate units, spend SP or draw RNG.
function chooseEnemyAction({actor,target=null,units,combat,skills,stamina,planAction}){
 const normal=()=>({action:planAction,skillIds:[]});
 if(!combat||!stamina||!actor||actor.hp<=0||actor.acted)return normal();
 const state=stamina.read(actor);
 const threatened=units.some(u=>u.hp>0&&combat.canAttack(u,actor));
 if(planAction==="wait"&&state.current/state.max<=.3&&!threatened)return {action:"rest",skillIds:[]};
 if(planAction!=="attack"||!target||!skills||!combat.canAttack(actor,target))return normal();
 const reaction=combat.chooseReaction(actor,target),base=combat.forecast(actor,target,reaction);
 // Weigh actual capped damage, kills, counter risk, and new debuffs. Preserve SP unless useful.
 const value=f=>{const hitSurvives=Math.max(0,f.hitChance-f.killChance);return f.expectedDamage+f.killChance*target.maxHp*.6-f.counterExpected*.7+
  (hitSurvives*(f.extraFatigue?.onHit??0)+(1-f.hitChance)*(f.extraFatigue?.onMiss??0))*.6+
  hitSurvives*Math.max(0,(f.armorBreakOnHit??0)-(target.armorBreakPercent??0))*Math.max(0,target.def)*.01};
 const baseline=value(base);let best={action:"attack",skillIds:[],gain:0};
 for(const def of skills.available(actor,"before_attack")){
  const p=skills.plan(actor,[def.id],"before_attack"),view=p.modifiers.rangeAdd&&actor.range>0?{...actor,range:actor.range+p.modifiers.rangeAdd}:actor;
  if(!combat.canAttack(view,target))continue;
  const f=combat.forecast(view,target,combat.chooseReaction(view,target),p.modifiers),gain=value(f)-baseline-p.cost*Math.min(1.5,Math.max(.65,target.maxHp*.015));
  if(gain>best.gain+.000001)best={action:"attack",skillIds:[def.id],gain};
 }
 return best
}
// Enemy reaction skills: compare legal single-skill choices against the existing default reaction.
// Support choices are pure; the shared support engine alone spends resources.
function chooseEnemySupport({type,actor,target,options,lookup,combat,distance,modifiers={},orderModifiers=()=>({})}){
 const forecast=(a,b,m)=>combat.forecast(a,b,combat.chooseReaction(a,b),m);
 const attackValue=(f,b)=>f.expectedDamage+f.killChance*b.maxHp*.6-f.counterExpected*.5;
 const risk=(f,b)=>f.expectedDamage/Math.max(1,b.hp)*10+f.killChance*12;
 if(!options.length)return null;
 const base=type==="cover_shot"?null:forecast(actor,target,modifiers);let best=null,bestScore=.00001;
 for(const o of options){
  const u=lookup(o.unitId),b=lookup(o.targetId);if(!u||!b||u.hp<=0||b.hp<=0)continue;
  let value=0;
  if(type==="attack_order"){const m=orderModifiers(o),f=forecast(actor,target,{...modifiers,...m,hitAdd:(modifiers.hitAdd??0)+(m.hitAdd??0)});value=attackValue(f,target)-attackValue(base,target)-o.cost*.8}
  else if(type==="defense_order"){const f=forecast(actor,target,{...modifiers,incomingReduction:Math.max(modifiers.incomingReduction??0,o.effects.incoming_reduction_percent??0),evadeAdd:(modifiers.evadeAdd??0)+(o.effects.evade_check_pt??0)});value=risk(base,target)-risk(f,target)-o.cost*.25}
  else if(type==="bodyguard"){const d=distance(actor.cell,u.cell),view={...actor,minRange:Math.min(actor.minRange??1,d),range:Math.max(actor.range,d)},f=forecast(view,u,{...modifiers,incomingReduction:Math.max(modifiers.incomingReduction??0,o.effects.incoming_reduction_percent??0)});if(f.killChance>=.5)continue;value=risk(base,target)-risk(f,u)-o.cost*.35}
  else if(type==="cover_shot"){const f=forecast(u,b,{damageMultiplier:o.effects.additional_strike_percent/100,attackKind:"cover"});value=f.expectedDamage+f.killChance*b.maxHp*.6-o.cost*.8}
  if(Number.isFinite(value)&&value>bestScore){best=o;bestScore=value}
 }
 return best
}
function chooseEnemyReaction({defender,defaultResponse,options,skills,predict}){
 const base={response:defaultResponse,skills:[]};
 if(!skills||defender?.side!=="enemy"||defender.hp<=0)return base;
 const risk=({cautious:1.3,retreat:1.5,guard:1.2,assault:.85,support:1.15,commander:1.2})[defender.ai?.profile]??1;
 const score=(f,cost)=>risk*(f.expectedDamage+(f.killChance??0)*defender.hp*1.5)-(f.counterExpected??0)*.65+cost*.8;
 const baseline=score(predict(defaultResponse,[]),0);let best=base,bestScore=baseline;
 for(const response of options)for(const def of skills.available(defender,"self_attacked",response)){
  const ids=[def.id],p=skills.plan(defender,ids,"self_attacked",response),value=score(predict(response,ids),p.cost);
  if(Number.isFinite(value)&&value<bestScore-1e-6){best={response,skills:ids};bestScore=value}
 }
 return best
}
// v0.32: re-evaluate only planned attacks at the committed cell, preserving retreat/wait missions.
function chooseEnemyTarget({actor,units,combat,skills,stamina,distance,context,plannedTargetId,allowRange=false,tauntTargetId=null,supportValue=()=>0,areFriendly=(a,b)=>a.side===b.side,areHostile=(a,b)=>b.side==="ally"}){
 if(!actor||actor.side!=="enemy"||actor.hp<=0||actor.acted||!combat||!context)return null;
 const visible=new Set(context.visibleIds),friends=units.filter(u=>areFriendly(actor,u)&&u.id!==actor.id&&u.hp>0);
 const {attack=1,risk=1,flank=0,training=.5}=context;
 let best=null;
 for(const target of units){
  if(!areHostile(actor,target)||target.hp<=0||!visible.has(target.id)||tauntTargetId&&target.id!==tauntTargetId)continue;
  const normal= combat.canAttack(actor,target),options=normal?[chooseEnemyAction({actor,target,units,combat,skills,stamina,planAction:"attack"}).skillIds]:allowRange&&!actor.moved&&skills?skills.available(actor,"before_attack").filter(s=>s.effects.some(e=>e.type==="max_range_add")).map(s=>[s.id]):[];
  for(const ids of options){
  const p=skills?skills.plan(actor,ids,"before_attack"):{cost:0,modifiers:{}},view=p.modifiers.rangeAdd&&actor.range>0?{...actor,range:actor.range+p.modifiers.rangeAdd}:actor;
  if(!combat.canAttack(view,target))continue;
  const f=combat.forecast(view,target,combat.chooseReaction(view,target),p.modifiers);
  const surround=friends.filter(u=>distance(u.cell,target.cell)===1).length;
  const hitSurvives=Math.max(0,f.hitChance-f.killChance);
  const debuff=(hitSurvives*(f.extraFatigue?.onHit??0)+(1-f.hitChance)*(f.extraFatigue?.onMiss??0))*.6+hitSurvives*Math.max(0,(f.armorBreakOnHit??0)-(target.armorBreakPercent??0))*Math.max(0,target.def)*.01;
  const score=attack*(2+f.expectedDamage/target.maxHp*12+f.killChance*8+supportValue(view,target,p.modifiers,f))-risk*(.6+training)*f.counterExpected/actor.maxHp*13+flank*Math.min(3,surround)*(.4+training)+12*debuff/target.maxHp-12*p.cost*Math.min(1.5,Math.max(.65,target.maxHp*.015))/target.maxHp;
  if(!Number.isFinite(score))continue;
  const tie=best&&Math.abs(score-best.score)<=1e-6,prefer=target.id===plannedTargetId||(best?.targetId!==plannedTargetId&&target.id<best?.targetId);
  if(!best||score>best.score+1e-6||tie&&prefer)best={targetId:target.id,skillIds:ids,score}
  }
 }
 return best
}
// v0.33: use the existing skill catalog, not invented enemy-only abilities.
function enemySkillVariants(actor,skills,combat){
 if(!skills||!combat||actor.moved||actor.acted||actor.hp<=0)return [];
 const result=[];
 for(const [timing,kind,key] of [["before_move","move","moveAdd"],["before_attack","range","rangeAdd"]]){
  for(const def of skills.available(actor,timing)){
   const p=skills.plan(actor,[def.id],timing),add=p.modifiers[key];if(!add||(kind==="range"&&actor.range<=0))continue;
   result.push({id:def.id,kind,cost:p.cost,[key]:add,...(kind==="range"?{forecast:(a,b)=>combat.forecast(a,b,combat.chooseReaction(a,b),p.modifiers)}:{})})
  }
 }
 return result
}
// v0.24: wait-only fatigue policy and conservative post-attack retreat.
function chooseEnemyFatigue({actor,units,distance,stamina,passiveFactory,cells,areFriendly,areHostile}){
 if(!stamina||!passiveFactory||!actor||actor.hp<=0||actor.acted)return null;
 const defs=passiveFactory.fatigueSkills(actor);if(!defs.length)return null;
 const anchors=cells.filter(k=>distance(actor.cell,k)<=3);let best=null,bestGain=0;
 for(const def of defs)for(const anchor of anchors){
  const p=passiveFactory.fatiguePlan(actor,def.id,anchor,{units,distance,stamina,cells,areFriendly,areHostile});
  const benefit=p.targets.reduce((sum,t)=>{
   const u=units.find(v=>v.id===t.id),max=stamina.read(u).max;
   const tier=n=>n/max<.2?2:n/max<.4?1:0;
   return sum+Math.abs(t.after-t.before)*1.5+Math.abs(tier(t.after)-tier(t.before));
  },0);
  const gain=benefit-p.spCost*.8;
  if(gain>bestGain+1e-6){best=p;bestGain=gain}
 }
 return best
}
function chooseEnemyCanto({actor,units,combat,route,areHostile=null}){
 if(!actor||actor.hp<=0||!combat||!route)return null;
 const risk=cell=>units.filter(u=>(areHostile?areHostile(actor,u):u.side==="ally")&&u.hp>0&&combat.canAttack(u,{...actor,cell})).length;
 let best=null,bestRisk=risk(actor.cell),bestCost=Infinity;
 for(const [cell,cost] of route.distance){
  if(cell===actor.cell||units.some(u=>u.id!==actor.id&&u.hp>0&&u.cell===cell))continue;
  const n=risk(cell);
  if(n<bestRisk||(best!==null&&n===bestRisk&&cost<bestCost)){best=cell;bestRisk=n;bestCost=cost}
 }
 return best
}
// Battle-local XP ledger; registered field growth is applied only at action boundaries.
const xpPolicy=Object.freeze({perLevel:100,maxLevel:50,actionCap:60,miss:1,hit:2,damageWeight:20,kill:20,support:5,fatiguePerPoint:2,healWeight:20});
function createExperience(units,initial={},saved=null){
 const rows=new Map(),seen=new Set(),groups=new Map(),events=[];
 const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 for(const u of units.filter(u=>u.side==="ally")){
  const lv=u.level??1,exp=Object.hasOwn(initial,u.id)?initial[u.id]:(u.experience??0);
  need(int(lv,1,50)&&int(exp,0,99)&&(lv<50||exp===0),"経験値初期値不正");
  rows.set(u.id,{id:u.id,characterId:u.characterId,startLevel:lv,startExp:exp,level:lv,exp,earned:0});
 }
 function credit({eventId,groupId=eventId,actorId,kind,amount,targetId=null}){
  need(typeof eventId==="string"&&eventId.length&&typeof groupId==="string"&&groupId.length&&int(amount,0,100000),"経験値イベント不正");
  if(seen.has(eventId))return 0;seen.add(eventId);
  const r=rows.get(actorId);if(!r)return 0;
  const key=JSON.stringify([actorId,groupId]),used=groups.get(key)??0;
  const n=Math.max(0,Math.min(amount,xpPolicy.actionCap-used,(50-r.level)*100-r.exp));
  groups.set(key,used+n);const total=r.exp+n;r.earned+=n;r.level+=Math.floor(total/100);r.exp=r.level===50?0:total%100;
  events.push({eventId,groupId,actorId,kind,targetId,amount:n});return n
 }
 function strike({eventId,groupId,actor,target,before,after,hit,kind}){
  if(actor.side!=="ally"||target.side!=="enemy"||before<=0)return 0;
  need(int(before,1,target.maxHp)&&int(after,0,before),"経験値HP不正");
  const base=hit?xpPolicy.hit+Math.ceil(xpPolicy.damageWeight*(before-after)/target.maxHp)+(after===0?xpPolicy.kill:0):xpPolicy.miss;
  const diff=Math.max(-5,Math.min(5,(target.level??1)-(actor.level??1)));
  return credit({eventId,groupId,actorId:actor.id,kind,amount:Math.max(1,Math.floor(base*(1+diff*.1))),targetId:target.id})
 }
 const snapshot=()=>({policy:{...xpPolicy},units:clone([...rows.values()]),events:clone(events)});
 if(saved!==null){
  need(saved&&saved.version===1&&saved.snapshot&&JSON.stringify(saved.snapshot.policy)===JSON.stringify(xpPolicy)&&Array.isArray(saved.snapshot.events)&&Array.isArray(saved.seen)&&new Set(saved.seen).size===saved.seen.length&&saved.seen.every(x=>typeof x==="string"&&x.length>0),"経験値中断履歴不正");
  for(const e of saved.snapshot.events){need(e&&rows.has(e.actorId)&&saved.seen.includes(e.eventId)&&!seen.has(e.eventId)&&credit(e)===e.amount,"経験値履歴の重複・上限不正")}
  need(JSON.stringify(snapshot())===JSON.stringify(saved.snapshot),"経験値集計不一致");
  seen.clear();for(const k of saved.seen)seen.add(k)
 }
 return {strike,credit,snapshot,progress:()=>clone([...rows.values()]),levels:()=>[...rows.values()].map(r=>({id:r.id,level:r.level})),checkpoint:()=>({version:1,snapshot:snapshot(),seen:[...seen]})}
}
// Trial item definitions: explicit, replaceable when the item design is finalized.
const recoveryItems=Object.freeze({medicine:Object.freeze({id:"medicine",name:"傷薬",percent:30}),revive_kit:Object.freeze({id:"revive_kit",name:"蘇生キット",percent:25})});
function validateItems(items={}){
 need(items&&typeof items==="object"&&!Array.isArray(items)&&Object.entries(items).every(([k,n])=>Object.hasOwn(recoveryItems,k)&&Number.isSafeInteger(n)&&n>=0&&n<=999),"アイテム在庫不正");return clone(items)
}
function recoveryPlan(actor,target,kind,id,{distance,passiveFactory=null,items=actor?.items??{},units=[],canRevive=()=>true,areFriendly=(a,b)=>a.side===b.side,playerControlled=u=>u.side==="ally"}){
 need(actor&&target&&actor.hp>0&&!actor.acted&&areFriendly(actor,target)&&["ally","enemy"].includes(actor.side)&&Number.isInteger(target.maxHp)&&target.hp<target.maxHp,"回復対象・行動条件不正");
 let name,percent,cost=0;const revive=kind==="item"&&id==="revive_kit";need(revive?target.hp===0:target.hp>0,"回復・蘇生対象不正");
 if(kind==="skill"){
  const s=actor.skillDefinitions?.find(s=>s.id===id);
  need(s&&s.kind==="active"&&s.timing==="own_action"&&s.target==="ally"&&s.duration==="instant"&&s.normalActionCost===1&&s.allowAfterAction===false&&s.noChain===true&&s.effects?.length===1&&s.effects[0].type==="heal_max_hp_percent"&&Number.isInteger(s.effects[0].value)&&s.effects[0].value>0&&s.effects[0].value<=100&&Number.isInteger(s.spCost)&&s.spCost>=0&&actor.sp>=s.spCost,"回復スキル未習得・SP不足・未対応");
  const c=s.conditions??{};need(Object.keys(c).every(k=>["allyDistanceMax","bothAlive","excludeSelf","targetInjured"].includes(k))&&Number.isInteger(c.allyDistanceMax)&&c.allyDistanceMax>=0&&distance(actor.cell,target.cell)<=c.allyDistanceMax&&(!c.excludeSelf||actor.id!==target.id),"回復射程・条件不正");
  name=s.name;percent=s.effects[0].value;cost=s.spCost
 }else{
  const item=Object.hasOwn(recoveryItems,id)?recoveryItems[id]:null;
  need(kind==="item"&&item&&(playerControlled(actor)||actor.side==="enemy"&&id==="medicine")&&(items[id]??0)>0&&(revive?actor.id!==target.id&&distance(actor.cell,target.cell)===1&&canRevive(target)&&!units.some(u=>u.id!==target.id&&u.hp>0&&u.cell===target.cell):actor.id===target.id),"アイテム不足・対象不正");name=item.name;percent=item.percent
 }
 const base=Math.max(1,Math.floor(target.maxHp*percent/100)),copy=clone(target);
 const amount=revive?base:passiveFactory?passiveFactory.heal(copy,base):Math.min(copy.maxHp-copy.hp,base);
 need(amount>0,"回復効果なし");
 return {kind,id,name,revive,actorId:actor.id,targetId:target.id,targetName:target.name,before:target.hp,after:target.hp+amount,amount,base,cost,remaining:kind==="item"?items[id]:null}
}
// v0.34: evaluate learned healing skills with the same recovery rules as the player.
function enemyRecoveryOptions(actor,allies,{distance,passiveFactory=null,areFriendly=(a,b)=>a.side===b.side}){
 if(actor?.side!=="enemy"||actor.hp<=0||actor.acted)return [];
 const result=[];
 for(const d of actor.skillDefinitions??[]){
  if(d.kind!=="active"||d.timing!=="own_action"||d.effects?.length!==1||d.effects[0].type!=="heal_max_hp_percent")continue;
  for(const target of allies){
   if(!areFriendly(actor,target)||target.hp<=0||target.hp>=target.maxHp)continue;
   let p;try{p=recoveryPlan(actor,target,"skill",d.id,{distance,passiveFactory,areFriendly})}catch{continue}
   // Favor substantial healing and threatened low HP, conserve SP for tiny wounds.
   const utility=Math.max(0,Math.min(1,p.amount/target.maxHp*(1+1.5*(1-target.hp/target.maxHp))-.025*p.cost));
   if(utility>0)result.push({abilityId:d.id,targetId:target.id,utility})
  }
 }
 return result
}
// Battle-local morale, independent of HP/SP/STA. All changes occur on committed events.
const moralePolicy=Object.freeze({allyInitial:.85,enemyInitial:1,kill:.04,nearLoss:.08,groupLoss:.08,commanderLoss:.16,revive:.08,relief:.08,recover:.03,nearRadius:2,rallyAlone:.04,rallyAlly:.08,rallyCommander:.12,rallyFloor:.45});
const moraleClamp=v=>Math.round(Math.max(0,Math.min(1,v))*1000)/1000;
function initMorale(u){
 if(!["ally","enemy"].includes(u.side))return;
 const v=u.ai?.morale??(u.side==="ally"?moralePolicy.allyInitial:moralePolicy.enemyInitial),t=u.ai?.training??.5;
 need(Number.isFinite(v)&&v>=0&&v<=1&&Number.isFinite(t)&&t>=0&&t<=1,"初期士気・練度不正");
 u.initialMorale=moraleClamp(v);u.currentMorale=u.initialMorale
}
function moraleChange(u,amount){
 if(!u||u.hp<=0||!Number.isFinite(u.currentMorale))return 0;
 const prior=u.currentMorale,training=u.ai?.training??.5,resistance=amount<0?(1-.5*training)*(u.side==="ally"?.65:1):1;
 u.currentMorale=moraleClamp(prior+amount*resistance);return Math.round((u.currentMorale-prior)*1000)/1000
}
// Instant morale-only tactics. Reuse the battle's existing training resistance and clamp.
const tacticResists=u=>Array.isArray(u?.passiveIds)&&u.passiveIds.includes("tactic_resistance");
function tacticChance(base,b){const morale=b.currentMorale??b.ai?.morale??1,training=b.ai?.training??.5;
 need(Number.isFinite(morale)&&morale>=0&&morale<=1&&Number.isFinite(training)&&training>=0&&training<=1,"士気・練度不正");
 return Math.max(20,Math.min(90,Math.round(base+40*(.5-morale)+30*(.5-training)-(tacticResists(b)?15:0))))
}
function falseReportPlan(a,b,distance,{areHostile=(a,b)=>a.side!==b.side}={}){
 need(a?.side==="ally"&&b?.side==="enemy"&&areHostile(a,b)&&a.hp>0&&b.hp>0&&!a.acted&&!b.falseReport,"偽報対象・行動条件不正");
 const d=a.skillDefinitions?.find(s=>s.id==="false_report");
 need(d?.kind==="active"&&d.timing==="own_action"&&d.target==="enemy"&&d.duration==="next_enemy_turn"&&d.normalActionCost===1&&Number.isInteger(d.spCost)&&d.spCost>=0&&a.sp>=d.spCost&&d.effects?.length===1&&d.effects[0].type==="false_report_percent"&&Number.isInteger(d.effects[0].value)&&d.effects[0].value>=0&&d.effects[0].value<=100,"偽報未習得・SP不足");
 need(Number.isInteger(d.conditions?.enemyDistanceMax)&&d.conditions.enemyDistanceMax>=1&&distance(a.cell,b.cell)<=d.conditions.enemyDistanceMax,"偽報射程外");
 return {kind:"false_report",id:d.id,name:d.name,actorId:a.id,targetId:b.id,targetName:b.name,cost:d.spCost,chance:tacticChance(Math.min(100,d.effects[0].value+(a.armorEffects?.tacticChance??0)),b)}
}
function moraleTacticPlan(a,b,skillId,distance,{areFriendly=(a,b)=>a.side===b.side,areHostile=(a,b)=>a.side!==b.side}={}){
 need(a&&b&&a.hp>0&&b.hp>0&&a.id!==b.id&&["ally","enemy"].includes(a.side)&&["ally","enemy"].includes(b.side)&&!a.acted,"計略対象・行動条件不正");
 const d=a.skillDefinitions?.find(s=>s.id===skillId),e=d?.effects?.[0],loss=e?.type==="morale_loss_percent",gain=e?.type==="morale_gain_percent";
 need(d?.kind==="active"&&d.timing==="own_action"&&d.duration==="instant"&&d.normalActionCost===1&&d.effects.length===1&&(loss||gain)&&d.target===(loss?"enemy":"ally")&&Number.isInteger(d.spCost)&&d.spCost>=0&&a.sp>=d.spCost&&Number.isInteger(e.value)&&e.value>=0&&e.value<=100,"計略未習得・SP不足・定義不正");
 need(loss?areHostile(a,b):areFriendly(a,b),"計略対象陣営不正");
 const range=d.conditions?.[loss?"enemyDistanceMax":"allyDistanceMax"];
 need(Number.isInteger(range)&&range>=1&&distance(a.cell,b.cell)<=range,"計略射程外");
 need(Number.isFinite(b.currentMorale)&&b.currentMorale>=0&&b.currentMorale<=1,"士気不正");
 const projected={...b},amount=(loss?-1:1)*e.value/100*(loss&&tacticResists(b)?.75:1),delta=moraleChange(projected,amount);
 need(delta!==0,"士気変化なし");
 return {kind:"morale",id:d.id,name:d.name,actorId:a.id,targetId:b.id,targetName:b.name,cost:d.spCost,before:b.currentMorale,after:projected.currentMorale,delta,amount}
}
// Personal morale commands use battle-local morale, not a second consumable resource.
// Pure enemy area candidates; score only visible opposing units using the common geometry and forecasts.
function enemyAreaOptions(actor,visibleEnemies,areaBattle,{areHostile=(a,b)=>b.side==="ally"}={}){
 if(!areaBattle||actor?.side!=="enemy"||actor.hp<=0||actor.acted||visibleEnemies.length<2)return [];
 const foes=visibleEnemies.filter(u=>areHostile(actor,u)&&u.hp>0),byId=new Map(foes.map(u=>[u.id,u])),out=[],seen=new Set();
 for(const d of areaBattle.list(actor))for(const anchor of areaBattle.anchors(actor,d.id)){
  const p=areaBattle.prepare(actor,d.id,anchor,foes);
  if(p.targets.length<2)continue;
  const key=d.id+"|"+p.targets.map(t=>t.id).join("|");if(seen.has(key))continue;seen.add(key);
  let damageRatio=0,kills=0,counterRatio=0;
  for(const t of p.targets){const b=byId.get(t.id),f=t.prediction;damageRatio+=f.expectedDamage/b.maxHp;kills+=f.killChance;counterRatio+=f.counterExpected/actor.maxHp}
  out.push({abilityId:d.id,anchor,targetCount:p.targets.length,damageRatio,kills,counterRatio,cost:p.cost})
 }
 return out
}
function enemyMoraleOptions(actor,friends,visibleEnemies,distance,relations={}){
 if(actor?.side!=="enemy"||actor.hp<=0||actor.acted)return [];
 const defs=(actor.skillDefinitions??[]).filter(s=>s.effects?.some(e=>["morale_loss_percent","morale_gain_percent"].includes(e.type)));
 const out=[];
 for(const d of defs)for(const b of [...friends,...visibleEnemies]){
  let p;try{p=moraleTacticPlan(actor,b,d.id,distance,relations)}catch{continue}
  // Rally a panicked or wavering comrade first; player-controlled targets never panic.
  const gain=p.after>p.before,change=Math.abs(p.delta);
  let utility=gain?change*1.5:change*.9;
  if(gain&&b.aiPanic===true&&p.after>=moralePolicy.rallyFloor)utility+=.45;
  else if(gain&&p.before<.45)utility+=.2;
  if(!gain&&p.before>=.8&&p.after<.8)utility+=.08;
  utility=Math.max(0,Math.min(1,utility-p.cost*.035));
  if(utility>0)out.push({...p,abilityId:d.id,utility})
 }
 return out
}
function personalMoralePlan(a,skillId,units,distance,{areFriendly=(a,b)=>a.side===b.side}={}){
 need(a?.side==="ally"&&a.hp>0&&!a.acted&&Number.isFinite(a.currentMorale),"固有士気技能使用不可");
 const d=a.skillDefinitions?.find(s=>s.id===skillId),e=d?.effects?.[0],cond=d?.conditions??{},source=d?.sourceSkillId??d?.id;
 const self=source==="mira_resolve",group=source==="lucas_courage";
 need((self||group)&&d.kind==="active"&&d.timing==="own_action"&&d.duration==="instant"&&d.normalActionCost===1&&d.target==="self"&&d.unlock?.type==="character_level"&&d.characterIds?.includes(a.characterId)&&d.effects.length===1&&e?.type==="personal_morale_gain_percent"&&Number.isInteger(e.value)&&e.value>=0&&e.value<=100&&Number.isInteger(d.spCost)&&d.spCost>=0&&a.sp>=d.spCost,"固有士気技能未習得・SP不足");
 need(self?a.characterId==="mira":a.characterId==="lucas","固有技能対象人物不正");
 if(self)need(Number.isInteger(cond.selfMoraleMaxPercent)&&a.currentMorale*100<=cond.selfMoraleMaxPercent+1e-9,"士気が高いため使用不可");
 if(group)need(Number.isInteger(cond.selfMoraleMinPercent)&&a.currentMorale*100+1e-9>=cond.selfMoraleMinPercent&&Number.isInteger(cond.allyDistanceMax)&&cond.allyDistanceMax>=1,"士気不足・範囲不正");
 const candidates=self?[a]:units.filter(b=>b.id!==a.id&&areFriendly(a,b)&&b.hp>0&&distance(a.cell,b.cell)<=cond.allyDistanceMax);
 const amount=e.value/100,targets=candidates.map(b=>{const view={...b},delta=moraleChange(view,amount);return {id:b.id,name:b.name,before:b.currentMorale,after:view.currentMorale,delta}}).filter(b=>b.delta!==0);
 need(targets.length>0,"士気変化なし");
 return {kind:"personal_morale",id:d.id,name:d.name,actorId:a.id,targetId:a.id,cost:d.spCost,amount,targets}
}
function moraleLoss(attacker,defender,units,groups,distance,{areFriendly=(a,b)=>a.side===b.side,areHostile=(a,b)=>a.side!==b.side}={}){
 const group=groups.find(g=>g.id===defender.group),rows=[];
 const add=(u,amount)=>{const delta=moraleChange(u,amount);if(delta)rows.push({id:u.id,delta})};
 if(areHostile(attacker,defender))add(attacker,moralePolicy.kill);
 for(const u of units){if(u.id===defender.id||!areFriendly(defender,u)||u.hp<=0)continue;
  const same=!!group&&u.group===group.id,near=distance(u.cell,defender.cell)<=moralePolicy.nearRadius;
  const amount=(same?moralePolicy.groupLoss:near?moralePolicy.nearLoss:0)+(same&&group.commander===defender.id?moralePolicy.commanderLoss:0);
  if(amount)add(u,-amount)
 }
 return rows
}
// Provisional stratagem definition; opt-in test loadout, not a production character unlock.
const tauntCandidate=()=>({id:"taunt",name:"挑発",kind:"active",timing:"own_action",target:"enemy",spCost:3,normalActionCost:1,duration:"next_enemy_turn",conditions:{enemyDistanceMax:3},effects:[{type:"taunt",value:65}]});
function tauntPlan(a,b,distance,{areHostile=(a,b)=>a.side!==b.side}={}){
 need(a?.side==="ally"&&b?.side==="enemy"&&areHostile(a,b)&&a.hp>0&&b.hp>0&&!a.acted&&!b.tauntedBy,"挑発対象・行動条件不正");
 const d=a.skillDefinitions?.find(s=>s.id==="taunt");
 need(d?.kind==="active"&&d.timing==="own_action"&&d.target==="enemy"&&d.duration==="next_enemy_turn"&&d.normalActionCost===1&&Number.isInteger(d.spCost)&&d.spCost>=0&&a.sp>=d.spCost&&d.effects?.length===1&&d.effects[0].type==="taunt"&&Number.isInteger(d.effects[0].value)&&d.effects[0].value>=0&&d.effects[0].value<=100,"挑発未習得・SP不足");
 need(Number.isInteger(d.conditions?.enemyDistanceMax)&&d.conditions.enemyDistanceMax>=1&&distance(a.cell,b.cell)<=d.conditions.enemyDistanceMax,"挑発射程外");
 const morale=b.currentMorale??b.ai?.morale??1,training=b.ai?.training??.5;
 need(Number.isFinite(morale)&&morale>=0&&morale<=1&&Number.isFinite(training)&&training>=0&&training<=1,"士気・練度不正");
 const chance=tacticChance(Math.min(100,d.effects[0].value+(a.armorEffects?.tacticChance??0)),b);
 return {actorId:a.id,targetId:b.id,targetName:b.name,name:d.name,cost:d.spCost,chance,morale,training}
}
// Initial class skills; values are provisional and shared by all actors of a side.
const bridgeSkillSettings=Object.freeze([
 Object.freeze({id:"bridge_destroy",name:"橋梁破壊",action:"destroy",spCost:3,minLevel:5,range:1,battleLimit:1}),
 Object.freeze({id:"bridge_repair",name:"応急修復",action:"repair",spCost:5,minLevel:5,range:1,battleLimit:1})
]);
// Provisional progression tuning: adjust this single threshold after Lv100 balancing.
const doubleActionAgi=40;
const actionLimit=u=>Number.isFinite(u?.agi)&&u.agi>=doubleActionAgi?2:1;
function create(input,{dialogue=async()=>true,movie=null,onChange=()=>{},spawn=null,combatFactory=null,rng=null,chooseResponse=null,skillFactory=null,skillCatalog=[],areaFactory=null,areaGeometry=null,areaDefinitions={},supportFactory=null,chooseSupport=null,chooseDefense=null,passiveFactory=null,passiveLoadouts={},initialExperience={},zocEnabled=false,itemCapacity=()=>({}),trialTaunt=false,onConfirmedStrike=null,onConfirmedExchange=null,onUnitMove=null,fieldGrowth=null,onFieldLevelUp=null,onExperienceGain=null,onTurnBanner=null,factionTrial=false,developmentTest=false}={}){
 need(input?.stage?.factionConfig===undefined||factionTrial===true,"多陣営戦は実戦ホスト接続前です");
 const {stage,characters,rules,availableIds,levels}=clone(input),opened=M.open(stage,rules,characters),map=opened.map;
 const factions=stage.factionConfig?(typeof module!=="undefined"&&module.exports?require("./faction-rules.js"):root.ValdiaFactionRules).create(stage.factionConfig):null;
 if(factions)need(combatFactory,"多陣営試験は共通戦闘必須");
 const relations=factions?{areFriendly:factions.areFriendly,areHostile:factions.areHostile,playerControlled:factions.playerControlled}:{};
 const friendly=factions?factions.areFriendly:(a,b)=>a.side===b.side,hostile=factions?factions.areHostile:(a,b)=>a.side!==b.side&&a.side!=="neutral"&&b.side!=="neutral";
 let factionAI=null,activeFaction=null;
 // Only the built-in RNG is restorable; externally injected trial RNGs retain their old behavior.
 const externalRng=rng!==null;
 let rngState=null;
 if(!externalRng)rng=()=>{if(rngState===null)rngState=(Math.random()*4294967296)>>>0;rngState=(rngState+0x6D2B79F5)>>>0;let t=rngState;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
 else need(typeof rng==="function","乱数処理不正");
 const canonical=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const same=(a,b)=>canonical(a)===canonical(b);
 const fingerprint=x=>{const str=canonical(x);let a=2166136261,b=0x9e3779b9;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}return str.length+":"+(a>>>0).toString(16)+":"+(b>>>0).toString(16)};
 const inputFingerprint={stage,characters,rules,availableIds,levels,skillCatalog,areaDefinitions,passiveLoadouts,initialExperience,zocEnabled,trialTaunt,common:!!combatFactory,skills:!!skillFactory,area:!!areaFactory,support:!!supportFactory,passive:!!passiveFactory};
 const inputId=fingerprint(inputFingerprint);
 const oldChargeCost=defs=>defs.map(d=>(d.sourceSkillId??d.id)==="cavalry_charge"&&d.spCost===5?{...d,spCost:4}:d);
 const legacyChargeInputId=fingerprint({...inputFingerprint,skillCatalog:oldChargeCost(skillCatalog)});
 const initialOverrides=map.exportOverrides();
 const waves=opened.reinforcementWaves,activatedWaves=new Map(),reinforcementSpawns=[],spawnedIds=new Set(),expiredWaves=new Set();
 const arrivalQueue=[];
 const waveByKey=new Map(waves.map(w=>[w.key,w])),futureEnemyIds=waves.flatMap(w=>w.action.units.map(u=>u.id));
 const pendingWaves=()=>waves.filter(w=>w.action.required&&(!activatedWaves.has(w.key)||!expiredWaves.has(w.key)&&w.action.units.some(u=>!spawnedIds.has(u.id))));
 const pendingFactions=()=>factions?[...new Set(pendingWaves().map(w=>w.action.units[0].factionId))]:[];
 const pendingEnemyReinforcement=()=>factions?pendingFactions().some(id=>factions.relation(factions.player,id)==="hostile"):pendingWaves().length>0;
 function tryWave(w){
  const h=activatedWaves.get(w.key);if(!h||expiredWaves.has(w.key))return;const shared=Array.isArray(w.action.spawnCells),arrived=()=>shared?w.action.units.every(u=>spawnedIds.has(u.id)):w.action.units.some(u=>spawnedIds.has(u.id)),hadArrival=arrived();
  const occupied=new Set(units.filter(v=>v.hp>0).map(v=>v.cell)),pending=w.action.units.filter(u=>!spawnedIds.has(u.id)).map(spec=>{const {cells,...p}=spec,options=M.spawnCandidates(w.action,spec),u=makeUnits([{...p,cell:options[0]}])[0];return {id:u.id,u,cells:options.filter(k=>!occupied.has(k)&&map.effect(k,terrainClass(u)).canEnter)}});
  const placement=shared?M.matchSpawnCells(pending):null;
  for(const row of pending){const u=row.u,cell=shared?placement.get(u.id):row.cells.find(k=>!occupied.has(k));if(!cell)continue;occupied.add(cell);
   u.cell=cell;u.acted=true;units.push(u);spawnedIds.add(u.id);reinforcementSpawns.push({id:u.id,cell,completedRounds});say((factions?stage.factionConfig.factions.find(f=>f.id===u.factionId).name+"増援出現： ":"敵増援出現： ")+u.name+"（"+cell+"）");
  }
  if(!hadArrival&&arrived()&&stage.events.some(e=>e.trigger.type==="reinforcementArrival"&&e.trigger.waveKey===w.key))arrivalQueue.push(w.key);
  if(completedRounds>=h.completedRounds+w.action.retryRounds&&w.action.units.some(u=>!spawnedIds.has(u.id))){expiredWaves.add(w.key);say("増援出現期限終了：出現できなかった部隊は到着せず")}
 }
 function restoreReinforcements(c){
  const h=c.reinforcements;need(waves.length?!!h:h===undefined,"増援保存履歴の有無不一致");if(!h)return;
  need(Array.isArray(h.activated)&&Array.isArray(h.spawned)&&h.activated.length<=waves.length&&h.spawned.length<=futureEnemyIds.length&&Array.isArray(c.events?.once)&&Array.isArray(c.events?.done)&&integer(c.completedRounds,0,9998),"増援保存履歴不正");
  const expected=waves.filter(w=>c.events.once.includes(w.eventId));
  need(h.activated.length===expected.length,"増援イベント履歴不一致");
  for(const a of h.activated){
   const w=waveByKey.get(a?.key),e=stage.events.find(e=>e.id===w?.eventId),m=/^(n-[1-9][0-9]*)\/(.+)$/.exec(a?.token??"");
   need(w&&e&&expected.includes(w)&&!activatedWaves.has(w.key)&&m&&m[2]===w.key&&c.events.done.includes(m[1])&&integer(a.completedRounds,0,c.completedRounds),"増援発生履歴不正");
   need(e.trigger.type!=="round"||a.completedRounds===e.trigger.round-1,"増援ターン不一致");need(e.trigger.type!=="stageStart"||a.completedRounds===0&&m[1]==="n-1","開始増援不正");activatedWaves.set(w.key,clone(a));
  }
  let lastRound=0;
  for(const row of h.spawned){
   const w=waves.find(v=>v.action.units.some(u=>u.id===row?.id)),spec=w?.action.units.find(u=>u.id===row.id),a=w&&activatedWaves.get(w.key);
   need(spec&&a&&!spawnedIds.has(row.id)&&M.spawnCandidates(w.action,spec).includes(row.cell)&&integer(row.completedRounds,Math.max(lastRound,a.completedRounds),Math.min(c.completedRounds,a.completedRounds+w.action.retryRounds)),"増援出現履歴不正");
   const {cells,...p}=spec;units.push(makeUnits([{...p,cell:row.cell}])[0]);spawnedIds.add(row.id);reinforcementSpawns.push(clone(row));lastRound=row.completedRounds;
  }
  for(const w of expected){const a=activatedWaves.get(w.key);if(c.completedRounds>=a.completedRounds+w.action.retryRounds&&w.action.units.some(u=>!spawnedIds.has(u.id)))expiredWaves.add(w.key)}
 }
 const goalEvents=stage.events.filter(e=>e.actions.some(a=>a.type==="changeGoals")),goalHistory=[];
 const relationEvents=stage.events.filter(e=>e.actions.some(a=>a.type==="changeRelation")),relationHistory=[];
 function applyRelation(a){factions.setRelation(a.a,a.b,a.relation)}
 function restoreRelations(c){
  if(!factions){need(c.factionRelations===undefined&&c.relationHistory===undefined,"旧章の陣営履歴不正");return}
  const history=c.relationHistory;need(Array.isArray(history)&&history.length<=4000&&c.factionRelations,"陣営変更履歴不足");
  const expected=new Map();for(const e of relationEvents)if(c.events.once.includes(e.id))e.actions.forEach((a,i)=>{if(a.type==="changeRelation")expected.set(e.id+"/"+i,{a,e})});
  need(history.length===expected.size,"陣営変更件数不一致");let lastSerial=0,lastRound=0,lastEvent=-1,lastAction=-1;
  for(const row of history){const m=/^(n-([1-9][0-9]*))\/([A-Za-z][A-Za-z0-9_-]*)\/([0-9]+)$/.exec(row?.token??"");need(m&&integer(row.completedRounds,0,c.completedRounds)&&c.events.done.includes(m[1]),"陣営変更通知不正");
   const n=Number(m[2]),key=m[3]+"/"+m[4],def=expected.get(key),ei=stage.events.findIndex(e=>e.id===m[3]),ai=Number(m[4]);need(def&&n>=lastSerial&&row.completedRounds>=lastRound&&(n>lastSerial||row.completedRounds===lastRound&&(ei>lastEvent||ei===lastEvent&&ai>lastAction)),"陣営変更順序不正");
   const t=def.e.trigger;need(t.type!=="round"||t.round===row.completedRounds+1,"陣営変更ターン不一致");need(t.type!=="stageStart"||row.completedRounds===0&&n===1,"開始陣営変更不正");applyRelation(def.a);relationHistory.push(clone(row));expected.delete(key);lastSerial=n;lastRound=row.completedRounds;lastEvent=ei;lastAction=ai
  }
  need(same(factions.snapshot(),c.factionRelations),"陣営変更結果不一致");
 }
 let goals={victory:clone(stage.victory),defeat:clone(stage.defeat)};
 const goalDefinitions=[stage.victory,stage.defeat,...goalEvents.flatMap(e=>e.actions.filter(a=>a.type==="changeGoals").flatMap(a=>[a.victory,a.defeat].filter(Boolean)))];
 // Future arrival cells must remain usable; no future condition text is exposed.
 const goalBridgeProtected=cell=>goalDefinitions.some(g=>goalProtects(g,cell));
 const splitGoalExchange=stage.events.some(e=>["hpBelow","defeated"].includes(e.trigger.type)&&e.actions.some(a=>["changeGoals","reinforcement","changeRelation"].includes(a.type)));
 function applyGoalChange(a,round){
  const convert=g=>{const v=clone(g);if(v.type==="surviveRounds"&&v.from==="event"){v.round+=round;delete v.from;need(v.round<=9999,"変更後の期限が上限を超えています")}if(v.goals)v.goals=v.goals.map(convert);return v};
  const next={...goals};for(const k of ["victory","defeat"])if(Object.hasOwn(a,k))next[k]=convert(a[k]);goals=next;
 }
 function restoreGoals(c){
  const history=c.goalHistory??[];need(Array.isArray(history)&&history.length<=4000,"目標変更履歴不正");
  need(!goalEvents.length||Array.isArray(c.goalHistory),"目標変更履歴不足");
  const expected=new Map();for(const e of goalEvents)if(c.events.once.includes(e.id))e.actions.forEach((a,i)=>{if(a.type==="changeGoals")expected.set(e.id+"/"+i,{a,e})});
  need(history.length===expected.size,"目標変更件数不一致");
  let lastSerial=0,lastRound=0,lastEventIndex=-1,lastActionIndex=-1;
  for(const h of history){
   need(h&&typeof h.token==="string"&&integer(h.completedRounds,0,c.completedRounds),"目標変更履歴不正");
   const m=/^(n-([1-9][0-9]*))\/([A-Za-z][A-Za-z0-9_-]*)\/([0-9]+)$/.exec(h.token);need(m&&c.events.done.includes(m[1]),"目標変更通知不正");
   const n=Number(m[2]),key=m[3]+"/"+m[4],def=expected.get(key);need(def,"目標変更イベント不一致");
   const eventIndex=stage.events.findIndex(e=>e.id===m[3]),actionIndex=Number(m[4]);
   need(n>=lastSerial&&h.completedRounds>=lastRound&&(n>lastSerial||h.completedRounds===lastRound&&(eventIndex>lastEventIndex||eventIndex===lastEventIndex&&actionIndex>lastActionIndex)),"目標変更順序不正");
   const t=def.e.trigger;need(t.type!=="round"||t.round===h.completedRounds+1,"目標変更ターン不一致");need(t.type!=="stageStart"||h.completedRounds===0&&n===1,"開始時目標変更不正");
   applyGoalChange(def.a,h.completedRounds);goalHistory.push(clone(h));expected.delete(key);lastSerial=n;lastRound=h.completedRounds;lastEventIndex=eventIndex;lastActionIndex=actionIndex;
  }
 }
 let testInvulnerable=false;
 let units=[],phase="deploy",result=null,busy=false,fault=null,runtime=null,events=null,serial=0,completedRounds=0,defeated=[],logs=[],confirmedAttack=null,xp=null,xpSerial=0,xpAreaGroup=null;
 const bridgeUses={bridge_destroy:0,bridge_repair:0},bridgeHistory=[];let deploymentChoices=null;
 const say=s=>{logs.push(s);if(logs.length>200)logs.shift();onChange()};
 const snapshot=()=>({stageId:stage.id,designVersion:stage.designVersion,phase,busy,fault,result,goals:clone(goals),goalRevision:goalHistory.length,round:phase==="enemy"?completedRounds+1:runtime?.snapshot().state.round??1,completedRounds,squads:runtime?.snapshot().state.facts??{},alerted:runtime?.snapshot().state.alerted??false,units:clone(units),logs:[...logs],experience:xp?.snapshot()??null,...(factions?{activeFaction:activeFaction??factions.player,factionRelations:factions.snapshot()}: {})});
 function changed(){onChange()}
 async function run(fn,actionActor=null){need(!busy&&!fault,"処理中または試験停止中");const watchFirst=phase==="ally"&&firstAttackActor===null&&hasPostBattle;
  busy=true;changed();try{const value=await fn();await flushFieldLevels();
  if(watchFirst&&firstAttackActor!==null&&!result&&units.some(u=>u.side==="enemy"&&u.hp>0)){
   changed();await notice("afterFirstAllyBattle",{actorId:firstAttackActor})
  }
  if(actionActor&&phase==="ally")grantSecondAction(actionActor);
  return value}catch(e){fault=String(e.message??e);phase="fault";say("試験停止: "+fault);throw e}finally{busy=false;changed()}}
 function find(id){return units.find(u=>u.id===id)}
 // No new save ledger: the battle XP ledger plus the immutable deployment
 // record determine all field stats. Keep the deployed characterState intact.
 function advanceFieldUnit(u,level){
  if(!fieldGrowth||level===u.level)return null;
  const old=u.level,p=fieldGrowth(u,level),d=p.delta;
  need(p.level===level&&level>old&&["HP","ATK","DEF","AGI","DEX","SP"].every(k=>Number.isInteger(d[k])&&d[k]>=0),"戦闘成長値不正");
  u.level=level;u.maxHp+=d.HP;if(u.hp>0)u.hp+=d.HP;u.atk+=d.ATK;u.def+=d.DEF;u.agi+=d.AGI;u.dex+=d.DEX;u.maxSp+=d.SP;
  if(u.weaponProfiles)u.weaponProfiles=u.weaponProfiles.map(w=>({...w,atk:w.atk+d.ATK}));
  for(const k of ["skills","skillDefinitions","freePoints","passiveBuild"])if(p[k]!==undefined)u[k]=clone(p[k]);
  return {id:u.id,name:u.name,cell:u.cell,from:old,to:level,delta:clone(d),alive:u.hp>0}
 }
 const presentedExperience=new Map();
 async function flushFieldLevels(){
  if(!xp)return;
  for(const r of xp.progress()){
   const old=presentedExperience.get(r.id)??0,gained=r.earned-old;
   presentedExperience.set(r.id,r.earned);
   if(gained<=0||!onExperienceGain)continue;
   const u=find(r.id),total=r.startExp+old,beforeLevel=Math.min(50,r.startLevel+Math.floor(total/100)),beforeExp=beforeLevel===50?0:total%100;
   try{await onExperienceGain({id:r.id,name:u?.name??r.characterId,beforeLevel,beforeExp,level:r.level,exp:r.exp,gained})}catch(err){console.warn("Experience presentation failed",err)}
  }
  if(!fieldGrowth)return;
  for(const r of xp.levels()){const u=find(r.id);if(!u||r.level===u.level)continue;const e=advanceFieldUnit(u,r.level);if(!e)continue;
   say(e.name+" LEVEL UP! Lv"+e.from+" → "+e.to+" "+Object.entries(e.delta).filter(([,n])=>n>0).map(([k,n])=>k+" +"+n).join(" / "));
   if(onFieldLevelUp&&e.alive)try{await onFieldLevelUp(e)}catch(err){console.warn("Level-up presentation failed",err)}
  }
 }

 function moraleLog(rows,reason){if(rows.length)say("士気（"+reason+"） "+rows.map(x=>(find(x.id)?.name??x.id)+" "+(x.delta>0?"+":"")+Math.round(x.delta*1000)/10+"pt").join("／"))}
 function moraleOne(u,amount,reason){const delta=moraleChange(u,amount);if(delta)moraleLog([{id:u.id,delta}],reason)}
 function moraleRecover(side){
  if(!combat)return;
  for(const u of units.filter(u=>u.side===side&&u.hp>0&&u.currentMorale<u.initialMorale&&!u.aiPanic)){
   if(side==="enemy"){const g=runtime.groupFor(u.id),s=runtime.snapshot().state;if(!s.alerted||g&&!s.facts[g]?.active)continue}
   if(units.some(v=>v.side===side&&v.id!==u.id&&v.hp>0&&distance(v.cell,u.cell)<=2)&&!units.some(v=>v.side!==side&&v.side!=="neutral"&&v.hp>0&&canAttack(v,u)))moraleOne(u,Math.min(moralePolicy.recover,u.initialMorale-u.currentMorale),"再集結")
  }
 }
 const xpId=()=>"xp-"+(++xpSerial);
 function xpSupport(type,o){if(!xp||!o||type==="cover_shot")return;const eventId=xpId();xp.credit({eventId,actorId:o.unitId,kind:type,amount:xpPolicy.support,targetId:o.targetId??null})}
 function distance(a,b){const d=new Map([[a,0]]),q=[a];for(let i=0;i<q.length;i++){if(q[i]===b)return d.get(b);for(const k of map.neighbors(q[i]))if(!d.has(k)){d.set(k,d.get(q[i])+1);q.push(k)}}return Infinity}
 const zoc=(actor,cell,us=units)=>{
 if(!zocEnabled)return [];if(!factions)return map.zocSources(typeof actor==="string"?actor:actor.side,cell,us);
 const u=typeof actor==="string"?{factionId:actor==="ally"?factions.player:actor}:actor,adjacent=new Set(map.neighbors(cell));return us.filter(v=>v.hp>0&&v.id!==u.id&&hostile(u,v)&&v.range>=1&&(v.minRange??1)<=1&&adjacent.has(v.cell)).map(v=>v.id)
 };
 const countZoc=(a,b)=>zoc(b,b.cell,[...units.filter(u=>u.id!==a.id&&u.id!==b.id),a,b]).length;
 const combat=combatFactory?combatFactory.create({distance,terrain:(k,cls)=>map.effect(k,cls),rng,passiveRules:passiveFactory,readUnits:()=>units,zocCount:zocEnabled?countZoc:null,...relations}):null;
 const areaBattle=combat&&areaFactory&&areaGeometry?areaFactory.create({area:areaGeometry.create(map,relations),combat,definitions:clone(areaDefinitions)}):null;
 const simpleCanAttack=(a,b)=>!!a&&!!b&&a.hp>0&&b.hp>0&&a.side!==b.side&&a.side!=="neutral"&&b.side!=="neutral"&&a.range>0&&distance(a.cell,b.cell)>=Math.max(1,a.minRange??1)&&distance(a.cell,b.cell)<=a.range;
 const canAttack=combat?combat.canAttack:simpleCanAttack;
 const skills=combat?skillFactory:null;
 const sta=combat?combatFactory.stamina:null;
 const exchangeSta=(us,attackerIds)=>{if(sta)sta.exchange(us,attackerIds)};
 const recoverSta=side=>{if(sta)for(const u of units.filter(u=>u.side===side)){passiveFactory?.resetCycle(u);delete u.armorBreakPercent;const n=sta.recover(u);if(n)say(u.name+" STA +"+n)}};
 const afterExchange=(u,prediction)=>sta?sta.project(u,-(prediction?.defendStaCost??sta.config.combatCost)-(prediction?.extraFatigue?.onMiss??0)):u;
 const support=combat&&supportFactory?supportFactory.create({distance,canAttack,passiveRules:passiveFactory,...relations}):null;
 const skillPlan=(u,ids,timing,reaction="")=>{if(skills)return skills.plan(u,ids,timing,reaction);need(!ids.length,"スキル未接続");return {cost:0,names:[],modifiers:{}}};
 const recover=side=>{for(const u of units.filter(u=>u.side===side)){const n=(skills?skills.recover(u):0)+(combat&&passiveFactory?passiveFactory.recoverSp(u):0);if(n)say(u.name+" SP +"+n)}};
 const recoverPassiveHp=side=>{if(combat&&passiveFactory)for(const u of units.filter(u=>u.side===side)){const n=passiveFactory.recoverHp(u);if(n)say(u.name+" HP +"+n+"（自己治癒系）")}};
 const terrainClass=u=>u.terrainClassId??u.movementClass??"infantry";
  const damage=(a,b)=>{const t=map.effect(b.cell,terrainClass(b));return Math.max(1,Math.floor(a.atk-b.def*(1+(t.defensePercent??0)/100)-t.defenseBonus+1e-9))};
 const forecast=(a,b)=>{if(!combat)return {damage:damage(a,b),hitChance:1,counterExpected:0};const f=combat.forecast(a,b);return {...f,supportBonus:enemyAttackSupportValue(a,b,{},f)}};
 const attackView=(a,p)=>p.modifiers.rangeAdd&&a.range>0?{...a,baseAttackRange:a.range,baseMinRange:a.minRange,range:a.range+p.modifiers.rangeAdd}:a;
 const moveBudget=(a,p={modifiers:{}})=>Math.min(80,a.move+(p.modifiers.moveAdd??0));
 const routeFor=(a,budget)=>map.reachable(a.cell,budget,terrainClass(a),k=>units.some(u=>u.id!==a.id&&u.hp>0&&u.cell===k),a.moveCostDiscount??0,k=>zoc(a,k).length>0);
 const reach=(a,p={modifiers:{}})=>routeFor(a,a.moved?0:moveBudget(a,p));
 const remainingMove=a=>a.zocStopped?0:Math.max(0,(a.moveBudgetUsed??a.move)-(a.moveCostUsed??0));
 const canCanto=a=>phase==="ally"&&!result&&a?.side==="ally"&&a.hp>0&&a.acted&&a.cantoPending===true;
 function resetMovement(a){a.moved=false;a.movedSteps=0;a.moveCostUsed=0;a.zocStopped=false;delete a.moveBudgetUsed;a.cantoPending=false}
 function resetActionCycle(a){a.acted=false;delete a.secondActionUsed;resetMovement(a)}
 // Grant exactly once, after an actual action and its optional canto are finished.
 function grantSecondAction(a,announce=true){
  if(result||!a||a.hp<=0||!a.acted||a.cantoPending||a.secondActionUsed||actionLimit(a)!==2)return false;
  a.secondActionUsed=true;a.acted=false;resetMovement(a);if(announce)say(a.name+" 二回行動：あと1回");return true
 }
 function offerCanto(a){if(phase==="ally"&&!result&&a.hp>0&&passiveFactory?.has(a,"canto")&&remainingMove(a)>0&&routeFor(a,remainingMove(a)).distance.size>1){a.cantoPending=true;say(a.name+" 再移動可能（残りMOV "+remainingMove(a)+"）")}}
 // Visual classification uses the existing terrain asset bindings, never combat modifiers.
 const backgroundKinds={plain:"plain",road:"road",shrub:"forest",forest:"forest",deepForest:"forest",river:"water",bridge:"road",ford:"water",hill:"plain",wall:"fort",fort:"fort",building:"city",rubble:"city",rocky:"plain",mud:"plain"};
 function presentationTerrain(cell){
  const v=map.getCell(cell),ids=[v.ground,...v.middle,...v.objects].reverse();
  for(const asset of ids){const key=rules.bindings[asset];if(Object.hasOwn(backgroundKinds,key))return backgroundKinds[key]}
  return "plain";
 }
 function presentationContext(a,b){
  const sides=a.side===b.side&&factions?{ally:presentationTerrain(a.cell),enemy:presentationTerrain(b.cell)}:{[a.side]:presentationTerrain(a.cell),[b.side]:presentationTerrain(b.cell)};
  const view=stage.map.view??{};
  const timeOfDay=["morning","day","evening","night"].includes(view.timeOfDay)?view.timeOfDay:(view.night?"night":"day");
  return {terrain:presentationTerrain(b.cell),terrains:sides,timeOfDay,night:timeOfDay==="night",mapWeather:clone(view.weather??{})};
 }
 function goalProtects(g,cell){return g?.type==="reachCell"?g.cell===cell:g?.type==="reachZone"?stage.zones.some(z=>z.id===g.zoneId&&z.cells.includes(cell)):g?.goals?.some(x=>goalProtects(x,cell))??false}
 function outcomeNow(){return R.outcome({...stage,...goals},{units,completedRounds,defeatedCharacterIds:defeated,pendingEnemyReinforcement:pendingEnemyReinforcement(),...(factions?{factions,pendingFactions:pendingFactions()}: {})})}
 async function applyExchange(a,b,exchange,offensive=null){
  const activeCharge=offensive?.ids?.some(id=>(a.skillDefinitions??[]).some(d=>d.id===id&&(d.sourceSkillId??d.id)==="cavalry_charge"));
  const passiveCharge=passiveFactory?.has(a,"charge")&&a.movementClass==="cavalry";
  const charge=a.movedSteps>=3&&(activeCharge||passiveCharge);
  const events=onConfirmedExchange&&!splitGoalExchange?[]:null,after=events?[]:null;
  exchangeSta([a,b],[...(exchange.first?[a.id]:[]),...(exchange.counter?[b.id]:[])]);
  let ended=false;
  const battleTerrain=presentationTerrain(b.cell);
  async function strike(actor,target,value,kind){
   await applyStrike(actor,target,value,kind,events,after,{battleTerrain,...(charge&&kind===""?{approach:"charge",skillId:activeCharge?"cavalry_charge":"charge",movedSteps:a.movedSteps}:{})});
   if(after)ended=!!outcomeNow();else{await checkEnd();ended=!!result}
  }
  if(exchange.preemptive){say(b.name+" 先制反撃発動");await strike(b,a,exchange.counter,"先制反撃：")}
  if(!ended&&!result&&exchange.first&&a.hp>0&&b.hp>0&&(!factions||hostile(a,b)))await strike(a,b,exchange.first,"");
  if(!ended&&!result&&!exchange.preemptive&&exchange.counter&&(!factions||hostile(b,a)))await strike(b,a,exchange.counter,"反撃：");
  if(!ended&&!result&&exchange.followUp&&a.hp>0&&b.hp>0){const actor=exchange.followUpSide==="attacker"?a:b,target=actor===a?b:a;if(!factions||hostile(actor,target)){if(sta){sta.adjust(actor,-sta.cost(actor));sta.adjust(target,-sta.cost(target,false))}await strike(actor,target,exchange.followUp,"追撃：")}}
  if(events?.length){try{await onConfirmedExchange(events)}catch(e){console.warn("Battle presentation failed",e)}}
  if(after){for(const dispatch of after)await dispatch();await checkEnd()}
 }
 // UI-only range query. Movement/attack eligibility comes from the same combat and movement functions.
 function displayRanges(id,moveIds=[],attackIds=[]){
  const a=find(id);
  if(!a||a.hp<=0||busy||fault||phase!=="ally"||!["ally","enemy"].includes(a.side))return {move:[],attack:[]};
  const inspect=a.side==="enemy",active=inspect||available(id),canto=!inspect&&canCanto(a);
  if(!active&&!canto)return {move:[],attack:[]};
  const move=canto?[...routeFor(a,remainingMove(a)).distance.keys()]:active&&(inspect||!a.moved)?[...reach(a,inspect?undefined:skillPlan(a,moveIds,"before_move")).distance.keys()]:[];
  const attack=[];
  if(active&&!canto){
   const view=inspect?a:attackView(a,skillPlan(a,attackIds,"before_attack"));
   const occupied=new Map(units.filter(u=>u.hp>0).map(u=>[u.cell,u]));
   for(let r=0;r<map.rows;r++)for(let c=0;c<map.cols;c++){
    const cell=c+","+r,hostileFaction=factions?stage.factionConfig.factions.find(f=>factions.relation(a.factionId,f.id)==="hostile"):null;
    const target=occupied.get(cell)??(factions?(hostileFaction?{factionId:hostileFaction.id,side:hostileFaction.control==="player"?"ally":"enemy",hp:1,cell}:null):{side:a.side==="ally"?"enemy":"ally",hp:1,cell});
    if(target&&canAttack(view,target))attack.push(cell)
   }
  }
  return {move:move.filter(k=>k!==a.cell),attack};
 }
 // Synchronous read-only projection for tentative movement; never dispatch events or spend actual SP.
 function withProjectedMove(id,cell,moveIds,query){
  need(available(id)&&!busy&&!fault,"仮移動不可");const original=find(id),p=skillPlan(original,moveIds,"before_move"),route=reach(original,p);
  need(!original.moved&&cell!==original.cell&&route.distance.has(cell),"移動範囲外");
  const live=units;units=clone(live);
  try{
   const a=find(id);if(skills)skills.spend(a,p);
   a.moveBudgetUsed=moveBudget(a,p);a.moveCostUsed=route.distance.get(cell);a.movedSteps=pathLength(route,original.cell,cell);a.cell=cell;a.moved=true;a.zocStopped=zoc(a,cell).length>0;
   return clone(query(a))
  }finally{units=live}
 }
 function previewMove(id,cell,moveIds=[],targetId=null,attackIds=[],selection={}){
  return withProjectedMove(id,cell,moveIds,a=>{
   const offensive=skillPlan(a,attackIds,"before_attack"),view=attackView(a,offensive),targets=units.filter(u=>u.side==="enemy"&&canAttack(view,u)).map(u=>u.id);
   const b=find(targetId),ranges=displayRanges(id,[],attackIds);
   let prediction=null,orders=[],covers=[],chosen={order:"",cover:""},forecastDisplay=null;
   if(targets.includes(targetId)){
    if(support){const plan=singlePlan(a,b,attackIds,selection);prediction=plan.prediction;orders=plan.orders;covers=plan.covers;chosen=plan.selection;forecastDisplay={view:plan.view,actual:plan.actual,guard:plan.guard,defense:plan.defense,coverPrediction:plan.coverPrediction}}
    else prediction=combat?combat.forecast(view,b,combat.chooseReaction(view,b),offensive.modifiers):forecast(a,b);
   }
   return {targets,ranges,prediction,orders,covers,selection:chosen,sp:a.sp,forecastDisplay}
  })
 }
 // Same command eligibility and preview functions used before and after actual movement.
 function bridgeSkillOptions(id){
  if(!combat||!available(id)||busy||fault||stage.bridgeSkills?.allyEnabled===false)return [];
  const a=find(id);
  if((a.baseClassId??a.terrainClassId)!=="tactician"&&a.passiveClassId!=="tactician")return [];
  return bridgeSkillSettings.filter(d=>a.level>=d.minLevel).map(d=>{
   const anchors=bridgeUses[d.id]<d.battleLimit&&Number.isFinite(a.sp)&&a.sp>=d.spCost?map.neighbors(a.cell).filter(k=>{
    const b=map.bridgeAt(k);
    return b&&b.state===(d.action==="destroy"?"intact":"destroyed")&&!units.some(u=>u.hp>0&&u.cell===k)&&(!Array.isArray(stage.bridgeSkills?.allowedCells)||stage.bridgeSkills.allowedCells.includes(k))&&!(d.action==="destroy"&&goalBridgeProtected(k));
   }):[];
   return {...d,anchors,remaining:d.battleLimit-bridgeUses[d.id]}
  })
 }
 function bridgePreview(id,skillId,cell){
  const d=bridgeSkillOptions(id).find(v=>v.id===skillId);
  need(d?.anchors.includes(cell),"橋の操作対象外・SP不足・使用済み");
  const b=map.bridgeAt(cell);return {kind:"bridge",id:d.id,name:d.name,target:cell,targetName:b.name,action:d.action,cost:d.spCost,before:b.state,after:d.action==="destroy"?"destroyed":"intact",remaining:d.remaining,cells:[cell]}
 }
 function bridgeAction(id,skillId,cell){
  const p=bridgePreview(id,skillId,cell),a=find(id);
  return run(async()=>{
   map.setBridgeState({cell,action:p.action,isOccupied:k=>units.some(u=>u.hp>0&&u.cell===k)});
   a.sp-=p.cost;a.acted=true;a.cantoPending=false;bridgeUses[p.id]++;bridgeHistory.push({id:p.id,cell});
   say(a.name+" "+p.name+" → "+p.targetName+"（SP -"+p.cost+"）");await checkEnd();return p
  },a)
 }
 function actionOptions(id){
  need(available(id)&&!busy&&!fault,"行動不可");const a=find(id);
   // Command-window eligibility uses the same projected actor/SP/terrain as actual execution.
   const attack=skills?skills.available(a,"before_attack").map(s=>{const view=attackView(a,skillPlan(a,[s.id],"before_attack"));return {...s,disabled:!units.some(u=>u.side==="enemy"&&canAttack(view,u))}}):[];
   const area=areaBattle?areaBattle.list(a).map(s=>({...s,anchors:areaBattle.validAnchors(a,s.id,units)})):[];
   const fatigue=sta&&passiveFactory?passiveFactory.fatigueSkills(a,{includeUnavailable:true}).map(s=>({...s,anchors:a.sp>=s.spCost?fatigueAnchors(id,s.id):[]})):[];
   return clone({attack,move:skills?skills.available(a,"before_move"):[],area,fatigue,recovery:recoveryOptions(id),taunt:tauntOptions(id),morale:moraleTacticOptions(id),falseReport:falseReportOptions(id),personalMorale:personalMoraleOptions(id),bridge:bridgeSkillOptions(id),sp:a.sp,actor:{id:a.id,cell:a.cell,moved:a.moved,movedSteps:a.movedSteps,currentMorale:a.currentMorale,skillDefinitions:a.skillDefinitions??[]}})
 }
 function moveActionOptions(id,cell,moveIds=[]){return withProjectedMove(id,cell,moveIds,()=>actionOptions(id))}
 function actionPreview(id,command,selection={}){
  need(available(id)&&!busy&&!fault,"行動不可");
  const a=find(id);
  switch(command.kind){
   case "area":{const p=areaPlan(id,command.id,command.target,selection);need(p.targets.length,"範囲内に対象なし");return p}
   case "recovery":return recoveryPreview(id,command.source,command.id,command.target);
   case "fatigue":{const p=fatiguePreview(id,command.id,command.target);need(p.targets.length,"効果対象なし");return p}
   case "taunt":return tauntPreview(id,command.target);
   case "morale":return moraleTacticPreview(id,command.id,command.target);
   case "false_report":return falseReportPreview(id,command.target);
   case "personal_morale":return personalMoralePreview(id,command.id);
   case "bridge":return bridgePreview(id,command.id,command.target);
   case "rest":case "wait":return {kind:"wait",before:a.sta??null,after:sta?sta.project(a,sta.config.restRecovery+(a.staminaTraits?.restBonus??0)).sta:null};
   default:throw Error("未対応行動")
  }
 }
 function previewMoveAction(id,cell,moveIds,command,selection={}){
  return withProjectedMove(id,cell,moveIds,()=>actionPreview(id,command,selection))
 }
 function executeAction(id,command,miss=false,selection={}){
  actionPreview(id,command,selection);
  switch(command.kind){
   case "area":return areaAttack(id,command.id,command.target,miss,selection);
   case "recovery":return recoveryAction(id,command.source,command.id,command.target);
   case "fatigue":return fatigueAction(id,command.id,command.target);
   case "taunt":return tauntAction(id,command.target);
   case "morale":return moraleTacticAction(id,command.id,command.target);
   case "false_report":return falseReportAction(id,command.target);
   case "personal_morale":return personalMoraleAction(id,command.id);
   case "bridge":return bridgeAction(id,command.id,command.target);
   case "rest":case "wait":return wait(id);
  }
 }
 function pathLength(route,start,end){let n=0,k=end;while(k!==start){k=route.previous.get(k);need(k&&++n<=map.cols*map.rows,"移動経路不正")}return n}
 // Presentation only: the confirmed cell and arrival events stay at the original
 // state until the awaited visual move completes. No renderer is required.
 function routePath(route,start,end){const path=[end];while(path[0]!==start){const k=route.previous.get(path[0]);need(k&&path.length<=map.cols*map.rows,"移動経路不正");path.unshift(k)}return path}
 // Return the same route used by move/cantoMove; no mutation or event dispatch.
 function previewMovePath(id,cell,ids=[]){
  const a=find(id);need(!busy&&!fault,"移動不可");
  const canto=canCanto(a);need(canto||available(id)&&!a.moved,"移動不可");
  const route=canto?routeFor(a,remainingMove(a)):reach(a,skillPlan(a,ids,"before_move"));
  need(cell!==a.cell&&route.distance.has(cell),"移動範囲外");return routePath(route,a.cell,cell)
 }
 async function presentNpcMove(a,to,path,kind="move"){
  if(typeof onUnitMove!=="function"||a.cell===to)return;
  try{
   // The AI has already selected its path. Never find a new route for presentation.
   if(!Array.isArray(path)||path.length<2||path[0]!==a.cell||path.at(-1)!==to||path.some((k,i)=>i>0&&!map.neighbors(path[i-1]).includes(k)))throw Error("表示経路不正");
   await onUnitMove(Object.freeze({id:a.id,from:a.cell,to,path:Object.freeze(path.slice()),kind}));
  }catch(e){console.warn("Movement presentation failed; committing original move",e)}
 }

 const available=id=>{const a=find(id);return phase==="ally"&&a?.side==="ally"&&a.hp>0&&!a.acted};
 const rawNotice=async(type,extra={})=>events.dispatch({type,noticeId:"n-"+(++serial),confirmed:true,...extra});
 async function flushArrivals(){while(arrivalQueue.length)await rawNotice("reinforcementArrival",{waveKey:arrivalQueue.shift(),round:completedRounds+1})}
 const notice=async(type,extra={})=>{const out=await rawNotice(type,extra);await flushArrivals();return out};
 const hasPostBattle=stage.events.some(e=>e.trigger.type==="afterFirstAllyBattle");
 const tracksFirstAttack=hasPostBattle||stage.events.some(e=>e.trigger.type==="firstAllyAttack");let firstAttackActor=null;
 async function firstAttack(a){if(!tracksFirstAttack||firstAttackActor!==null||a.side!=="ally"||(factions&&!factions.playerControlled(a)))return;firstAttackActor=a.characterId;await notice("firstAllyAttack",{actorId:a.characterId})}
 const factionNotice=async(type,factionId)=>{const round=completedRounds+1;if(stage.events.some(e=>e.trigger.type===type&&e.trigger.round===round&&e.trigger.factionId===factionId))await notice(type,{round,factionId})};
 const playerId=()=>factions?factions.player:"ally";
 function scanFactionSight(){if(!factions||stage.alertMode!=="sight"||runtime.snapshot().state.alerted)return;const radius=stage.factionConfig.sightRadius??3;for(const observer of units.filter(u=>u.side==="enemy"&&u.hp>0)){const target=units.find(u=>u.hp>0&&hostile(observer,u)&&distance(observer.cell,u.cell)<=radius);if(target){runtime.notify({type:"detected",observerId:observer.id,detectedId:target.id,confirmed:true});break}}}
 const arrivalDefs=new Map(stage.events.filter(e=>e.trigger.type==="zoneArrival").map(e=>[M.arrivalKey(e.trigger),e.trigger])),arrivalHistory=new Map();
 async function zoneArrival(a,z){if(a.side!=="ally"||a.hp<=0||(factions&&!factions.playerControlled(a)))return;const party=units.filter(u=>u.side==="ally"&&u.hp>0&&(!factions||factions.playerControlled(u))),inside=party.filter(u=>z.cells.includes(u.cell)).length;for(const [key,t] of arrivalDefs){if(t.zoneId!==z.id||arrivalHistory.has(key)||!M.arrivalMet(t,a.characterId,inside,party.length))continue;arrivalHistory.set(key,a.characterId);await notice("zoneArrival",{conditionKey:key,zoneId:z.id,actorId:a.characterId})}}
 async function afterMove(a,oldCell){
  if(oldCell===a.cell)return;
  scanFactionSight();
  for(const z of stage.zones)if(!z.cells.includes(oldCell)&&z.cells.includes(a.cell)){await notice("enterZone",{zoneId:z.id,side:a.side});await zoneArrival(a,z);if(a.side==="ally"||factions)for(const g of stage.groups)if((!factions||factions.relation(a.factionId,g.factionId)==="hostile")&&g.start.conditions.some(c=>c.type==="proximity"&&c.zoneId===z.id))runtime.notify({type:"proximity",groupId:g.id,zoneId:z.id,confirmed:true})}
  for(const b of units.filter(b=>b.id!==a.id&&b.hp>0&&(factions?hostile(a,b):b.side!==a.side)&&b.characterId!==a.characterId))if(distance(a.cell,b.cell)===1&&distance(oldCell,b.cell)!==1)await notice("adjacent",{first:a.characterId,second:b.characterId});
 }
 async function checkEnd(){
  if(result)return;
  const o=outcomeNow();
  if(o){await notice(o);result=o;phase="ended";say(o==="victory"?"勝利":"敗北")}
 }
  async function applyStrike(attacker,defender,strike,kind,events=null,after=null,presentation=null){
   const old=defender.hp;
   if(developmentTest===true&&testInvulnerable&&(factions?factions.playerControlled(defender):defender.side==="ally")&&strike.hpAfter<old)strike={...strike,hpAfter:old,damage:0,gritUsed:false};
   // Presentation is observational; failure must not interrupt confirmed combat.
   if(!(developmentTest===true&&kind==="開発試験：")&&(events||onConfirmedStrike||splitGoalExchange&&onConfirmedExchange)){try{const event={attacker:clone(attacker),defender:clone(defender),strike:clone(strike),range:distance(attacker.cell,defender.cell),kind,...presentationContext(attacker,defender),...(presentation??{})};if(events)events.push(event);else if(onConfirmedStrike)await onConfirmedStrike(event);else await onConfirmedExchange([event])}catch(e){console.warn("Battle presentation failed",e)}}
   defender.hp=strike.hpAfter;
   if(xp){const eventId=xpId(),category=kind==="範囲："?"area":kind==="援護："?"cover":kind.includes("反撃")?"counter":"attack";xp.strike({eventId,groupId:category==="area"?(xpAreaGroup??eventId):eventId,actor:attacker,target:defender,before:old,after:defender.hp,hit:strike.hit,kind:category})}
   if(strike.gritUsed){defender.gritUsed=true;say(defender.name+" 底力発動（HP1で生存）")}
   say(kind+attacker.name+" → "+defender.name+(strike.hit?"："+strike.damage+"ダメージ"+(strike.critical?"（必殺）":""):strike.reason==="evade"?"：回避":"：ミス"));
   if(strike.armorBreakPercent&&defender.hp>0){defender.armorBreakPercent=Math.max(defender.armorBreakPercent??0,strike.armorBreakPercent);say(defender.name+" 崩し（DEF −"+defender.armorBreakPercent+"%）")}if(sta&&strike.veteranUsed){defender.veteranUsed=true;say(defender.name+" 百戦錬磨（追加疲労1軽減）")}if(sta&&strike.extraFatigue){const n=sta.adjust(defender,-strike.extraFatigue);if(n)say(defender.name+" 追加疲労（STA "+n+"）")}
   if(sta&&passiveFactory&&old>0&&defender.hp===0){const v=passiveFactory.onKill(attacker,defender,units,distance,relations);if(v.morale)say(attacker.name+" 戦意高揚（SP +1）");for(const u of v.targets){const r=passiveFactory.reduceExtra(u,1);if(r.prevented){u.veteranUsed=true;say(u.name+" 百戦錬磨（追加疲労1軽減）")}const n=sta.adjust(u,-r.amount);if(n)say(u.name+" 戦意喪失（STA "+n+"）")}}
   if(combat&&old>0&&defender.hp===0)moraleLog(moraleLoss(attacker,defender,units,stage.groups,distance,relations),"仲間の撃破・戦果");
   const post=async fn=>{if(after)after.push(fn);else await fn()};
   if(defender.hp<old){const data={characterId:defender.characterId,previousPercent:100*old/defender.maxHp,percent:100*defender.hp/defender.maxHp};await post(()=>notice("hpBelow",data))}
   if(defender.hp===0){if(!defeated.includes(defender.characterId))defeated.push(defender.characterId);await post(async()=>{runtime.notify({type:"loss",actorId:defender.id,confirmed:true});await notice("defeated",{characterId:defender.characterId});say(defender.name+" 撃破")})}
  }
 // Local, bounded bonus for actual eligible support at the proposed destination.
 // No reservations or consumption during movement planning.
 function enemyAttackSupportValue(a,b,modifiers={},base=null){
  if(!support||!combat||!runtime||a.side!=="enemy"||!hostile(a,b)||!combat.canAttack(a,b))return 0;
  const f=base??combat.forecast(a,b,combat.chooseReaction(a,b),modifiers),order=autoSupport("attack_order",a,b,[b],modifiers);
  const om=order?support.orderModifiers(order):{},p=order?combat.forecast(a,b,combat.chooseReaction(a,b),{...modifiers,...om,hitAdd:(modifiers.hitAdd??0)+(om.hitAdd??0)}):f;
  let bonus=order?12*Math.max(0,p.expectedDamage-f.expectedDamage)/b.maxHp+8*Math.max(0,p.killChance-f.killChance)-.2*order.cost:0;
  if(p.killChance<1&&p.counterExpected<a.hp){
   const shadow=units.map(u=>({...u}));if(order)shadow.find(u=>u.id===order.unitId).sp-=order.cost;
   const coverOptions=enemySupportOptions(support.options("cover_shot",{actor:a,target:b,units:shadow}));
   const cover=chooseEnemySupport({type:"cover_shot",actor:a,target:b,options:coverOptions,lookup:id=>shadow.find(u=>u.id===id),combat,distance});
   if(cover){const u=shadow.find(u=>u.id===cover.unitId),q=combat.forecast(u,b,combat.chooseReaction(u,b),{damageMultiplier:cover.effects.additional_strike_percent/100,attackKind:"cover"});bonus+=(1-p.killChance)*Math.max(0,12*q.expectedDamage/b.maxHp+8*q.killChance-.2*cover.cost)}
  }
  return Math.max(0,Math.min(3,bonus))
 }
 function enemySupportOptions(options){
  const state=runtime.snapshot().state;
  return options.filter(o=>{const u=find(o.unitId),g=runtime.groupFor(o.unitId),training=u.ai?.training??.5,morale=u.currentMorale??1;return u.side==="enemy"&&state.alerted&&(!g||state.facts[g]?.active)&&!u.aiPanic&&morale>.25-.1*training&&!u.aiWithdrawal&&!u.tauntedBy})
 }
 function autoSupport(type,a,b,targets=[b],modifiers={}){
  if(!support||!combat)return null;
  const options=enemySupportOptions(targets.flatMap(t=>support.options(type,{actor:a,target:t,units})));
  return chooseEnemySupport({type,actor:a,target:b,options,lookup:find,combat,distance,modifiers,orderModifiers:support.orderModifiers})
 }
 async function supportChoice(type,a,b,targets=[b],modifiers={}){
  if(!support)return null;
  const side=type==="bodyguard"||type==="defense_order"?b.side:a.side;
  if(side==="enemy"||factions&&!chooseSupport){const o=autoSupport(type,a,b,targets,modifiers);if(!o)return null;commitSupport(type,a,find(o.targetId),o);return o}
  if(side!=="ally"||!chooseSupport)return null;
  const options=targets.flatMap(t=>support.options(type,{actor:a,target:t,units}).map(o=>({...o,choiceId:o.id+"@"+t.id,targetName:t.name})));
  if(!options.length)return null;
  const id=await chooseSupport({type,actor:clone(a),target:clone(b),options:clone(options)});
  if(id==null)return null;
  const o=options.find(x=>x.choiceId===id);need(o,"支援選択不正");
  const v=support.commit(type,{actor:a,target:find(o.targetId),units},o.id);xpSupport(type,v);say(v.unitName+" "+v.skillName+"（SP -"+v.cost+"）");return v
 }
 async function cover(a,targets){
  if(result||a.hp<=0)return;
  const live=targets.filter(b=>b.hp>0);if(!live.length)return;
  const o=await supportChoice("cover_shot",a,live[0],live);if(!o)return;
  const u=find(o.unitId),b=find(o.targetId),response=combat.chooseReaction(u,b);
  const {first}=combat.resolvePrimary(u,b,response,{modifiers:{damageMultiplier:o.effects.additional_strike_percent/100,attackKind:"cover"}});
  exchangeSta([u,b],[u.id]);await applyStrike(u,b,first,"援護：");await checkEnd()
 }
 // The same defensive modifiers are used for forecast and confirmed strikes.
 function defensiveModifiers(base,reaction,defense=null,guard=null){return {...base,evadeAdd:(base.evadeAdd??0)+(reaction.evadeAdd??0)+(defense?.effects.evade_check_pt??0),defendReduction:reaction.defendReduction,incomingReduction:Math.max(base.incomingReduction??0,reaction.incomingReduction??0,defense?.effects.incoming_reduction_percent??0,guard?.effects.incoming_reduction_percent??0),extraFatigueReduction:Math.max(base.extraFatigueReduction??0,reaction.extraFatigueReduction??0)}}
 function singlePlan(a,original,attackIds=[],selection={},response=null,reactionIds=[]){
  need(combat&&support&&a&&original,"連携予測不可");
  const offensive=skillPlan(a,attackIds,"before_attack"),baseView=attackView(a,offensive);
  need(canAttack(baseView,original),"射程外");
  const automatic={};
  if(a.side==="enemy")automatic.order=autoSupport("attack_order",baseView,original,[original],offensive.modifiers)?.id??"";
  if(original.side==="enemy"){
   automatic.guard=autoSupport("bodyguard",baseView,original,[original],offensive.modifiers)?.id??"";
   const redirected=support.preview({actor:a,target:original,units,selection,automatic}).actual;
   const d=distance(baseView.cell,redirected.cell),v={...baseView,minRange:Math.min(baseView.minRange??1,d),range:Math.max(baseView.range,d)};
   automatic.defense=autoSupport("defense_order",v,redirected,[redirected],offensive.modifiers)?.id??"";
  }
  const p=support.preview({actor:a,target:original,units,selection,automatic}),b=p.actual;
  let view=baseView;if(p.guard){const d=distance(a.cell,b.cell);view={...view,minRange:Math.min(view.minRange??1,d),range:Math.max(view.range,d)}}
  const evacuation=p.defense?.effects.evade_check_pt!==undefined,options=evacuation?["evade"]:["defend","evade",...(combat.canAttack(b,a)?["counter"]:[])],defaultResponse=evacuation?"evade":combat.chooseReaction(view,b);
  const predict=(r,ids)=>{const d=skillPlan(b,ids,"self_attacked",r),o=support.orderModifiers(p.order);return combat.forecast(view,b,r,defensiveModifiers({...offensive.modifiers,...o,hitAdd:(offensive.modifiers.hitAdd??0)+(o.hitAdd??0)},d.modifiers,p.defense,p.guard))};
  const auto=b.side==="enemy"?chooseEnemyReaction({defender:b,defaultResponse,options,skills,predict}):null;
  const chosen=auto?.response??(options.includes(response)?response:defaultResponse);
  const choices=skills?skills.available(b,"self_attacked",chosen):[],ids=(auto?.skills??reactionIds).filter(id=>choices.some(x=>x.id===id));
  let defensive;try{defensive=skillPlan(b,ids,"self_attacked",chosen)}catch{defensive=skillPlan(b,[],"self_attacked",chosen)}
  const order=support.orderModifiers(p.order),modifiers=defensiveModifiers({...offensive.modifiers,...order,hitAdd:(offensive.modifiers.hitAdd??0)+(order.hitAdd??0)},defensive.modifiers,p.defense,p.guard);
  const prediction=combat.forecast(view,b,chosen,modifiers);
  const coverTarget=afterExchange(b,prediction),coverActor=p.cover?find(p.cover.unitId):null;
  const coverPrediction=coverActor?combat.forecast(coverActor,coverTarget,combat.chooseReaction(coverActor,coverTarget),{damageMultiplier:p.cover.effects.additional_strike_percent/100,attackKind:"cover"}):null;
  return {...p,view,offensive,defensive,options,response:chosen,reactionChoices:choices,reactionIds:defensive.ids??[],modifiers,prediction,coverPrediction}
 }
 function validateSelection(p,selection){for(const k of ["guard","defense","order","cover"])need((selection[k]??"")===p.selection[k],"支援選択が無効: "+k)}
 function commitSupport(type,a,b,o){if(!o)return;const v=support.commit(type,{actor:a,target:b,units},o.id);xpSupport(type,v);say(v.unitName+" "+v.skillName+"（SP -"+v.cost+"）")}
 async function plannedAttack(a,original,miss,attackIds,selection,response=null,reactionIds=[]){
  const p=singlePlan(a,original,attackIds,selection,response,reactionIds);validateSelection(p,selection);if(p.actual.side!=="enemy"){need(!response||p.response===response,"反応選択不正");need(p.reactionIds.join()===reactionIds.join(),"反応スキル不正");}
  const b=find(p.actualId);await notice("beforeBattle",{first:a.characterId,second:b.characterId});
  const confirmed=singlePlan(a,original,attackIds,selection,response,reactionIds);validateSelection(confirmed,selection);need(confirmed.actualId===b.id&&confirmed.response===p.response&&confirmed.reactionIds.join()===p.reactionIds.join()&&["guard","defense","order"].every(k=>confirmed[k]?.id===p[k]?.id),"戦闘条件変更");
  await firstAttack(a);commitSupport("attack_order",a,original,confirmed.order);commitSupport("bodyguard",a,original,confirmed.guard);commitSupport("defense_order",a,b,confirmed.defense);
  if(confirmed.guard)say(b.name+" が "+original.name+" を守護");
  if(a.side==="ally"||factions){confirmedAttack={actor:a.id,target:b.id,view:confirmed.view};try{runtime.notify({type:"attackStarted",actorId:a.id,defenderId:b.id,accepted:true})}finally{confirmedAttack=null}}
  const exchange=combat.resolve(confirmed.view,b,confirmed.response,{forceMiss:miss,modifiers:confirmed.modifiers});
  if(skills){skills.spend(a,confirmed.offensive);skills.spend(b,confirmed.defensive);for(const [u,q] of [[a,confirmed.offensive],[b,confirmed.defensive]])if(q.names.length)say(u.name+" "+q.names.join("・")+"（SP -"+q.cost+"）")}
  a.acted=true;await applyExchange(a,b,exchange,confirmed.offensive);
  if(!result&&a.hp>0&&b.hp>0&&confirmed.cover){const o=support.options("cover_shot",{actor:a,target:b,units}).find(o=>o.id===confirmed.cover.id);if(o){commitSupport("cover_shot",a,b,o);const u=find(o.unitId),{first}=combat.resolvePrimary(u,b,combat.chooseReaction(u,b),{modifiers:{damageMultiplier:o.effects.additional_strike_percent/100,attackKind:"cover"}});exchangeSta([u,b],[u.id]);await applyStrike(u,b,first,"援護：");await checkEnd()}}
  if(a.side==="enemy")await cover(a,[b]);
  await flushFieldLevels();offerCanto(a);return {accepted:true,damage:(exchange.first?.damage??0)+(exchange.followUpSide==="attacker"?(exchange.followUp?.damage??0):0),counterDamage:(exchange.counter?.damage??0)+(exchange.followUpSide==="defender"?(exchange.followUp?.damage??0):0),followUpDamage:exchange.followUp?.damage??0,followUpSide:exchange.followUpSide??null,targetId:b.id,preemptive:!!exchange.preemptive,interrupted:!exchange.first}
 }
 async function attack(a,b,miss,attackIds=[],selection=null){
  if(support&&selection!==null)return plannedAttack(a,b,miss,attackIds,selection);
  if(support&&chooseDefense&&a.side==="enemy"&&b.side==="ally"){
   const preview=(sel={},response=null,ids=[])=>clone(singlePlan(a,b,attackIds,sel,response,ids));
   const choice=await chooseDefense({attacker:clone(a),original:clone(b),preview});need(choice&&typeof choice==="object","防御選択不正");
   return plannedAttack(a,b,miss,attackIds,choice.selection??{},choice.response??null,choice.reactionIds??[])
  }
  const offensive=skillPlan(a,attackIds,"before_attack");let view=attackView(a,offensive);
  need(canAttack(view,b),"射程外");
  const order=support?await supportChoice("attack_order",view,b,[b],offensive.modifiers):null;if(order){const m=support.orderModifiers(order);Object.assign(offensive.modifiers,m,{hitAdd:(offensive.modifiers.hitAdd??0)+(m.hitAdd??0)})}
  const original=b,guard=support?await supportChoice("bodyguard",view,b,[b],offensive.modifiers):null;if(guard){b=find(guard.unitId);const d=distance(a.cell,b.cell);view={...view,minRange:Math.min(view.minRange??1,d),range:Math.max(view.range,d)};say(b.name+" が "+original.name+" を守護")}
  const defense=support?await supportChoice("defense_order",view,b,[b],offensive.modifiers):null;
  await notice("beforeBattle",{first:a.characterId,second:b.characterId});
  need(canAttack(view,b),"会話後の攻撃対象不正");await firstAttack(a);
  if(a.side==="ally"||factions){confirmedAttack={actor:a.id,target:b.id,view};try{runtime.notify({type:"attackStarted",actorId:a.id,defenderId:b.id,accepted:true})}finally{confirmedAttack=null}}
  let exchange;
  if(combat){
   const evacuation=defense?.effects.evade_check_pt!==undefined,defaultResponse=evacuation?"evade":combat.chooseReaction(view,b);
   const options=evacuation?["evade"]:["defend","evade",...(combat.canAttack(b,a)?["counter"]:[])];
   const predict=(response,ids=[])=>{const defensive=skillPlan(b,ids,"self_attacked",response);return combat.forecast(view,b,response,defensiveModifiers(offensive.modifiers,defensive.modifiers,defense,guard))};
   const variants=Object.fromEntries(options.map(k=>[k,skills?skills.available(b,"self_attacked",k).map(v=>({id:v.id,name:v.name,spCost:v.spCost,prediction:predict(k,[v.id])})):[]]));
   const choice=chooseResponse&&b.side==="ally"?await chooseResponse({attacker:clone(a),defender:clone(b),options,predictions:Object.fromEntries(options.map(k=>[k,predict(k)])),variants,defaultResponse}):b.side==="enemy"?chooseEnemyReaction({defender:b,defaultResponse,options,skills,predict}):defaultResponse;
   const response=typeof choice==="string"?choice:choice?.response,ids=typeof choice==="string"?[]:choice?.skills??[];
   need(options.includes(response),"反応選択不正");const defensive=skillPlan(b,ids,"self_attacked",response);
   exchange=combat.resolve(view,b,response,{forceMiss:miss,modifiers:defensiveModifiers(offensive.modifiers,defensive.modifiers,defense,guard)});
   if(skills){skills.spend(a,offensive);skills.spend(b,defensive);for(const [u,p] of [[a,offensive],[b,defensive]])if(p.names.length)say(u.name+" "+p.names.join("・")+"（SP -"+p.cost+"）")}

  }else{const n=miss?0:Math.min(b.hp,damage(a,b));exchange={first:{hit:!miss,critical:false,damage:n,hpAfter:b.hp-n},counter:null}}

  a.acted=true;await applyExchange(a,b,exchange,offensive);
  await cover(a,[b]);
  await flushFieldLevels();offerCanto(a);return {accepted:true,damage:(exchange.first?.damage??0)+(exchange.followUpSide==="attacker"?(exchange.followUp?.damage??0):0),counterDamage:(exchange.counter?.damage??0)+(exchange.followUpSide==="defender"?(exchange.followUp?.damage??0):0),followUpDamage:exchange.followUp?.damage??0,followUpSide:exchange.followUpSide??null,targetId:b.id,preemptive:!!exchange.preemptive,interrupted:!exchange.first}

 }
 async function start(choices){return begin(choices,null)}
 async function restore(saved){need(saved&&saved.version===1&&(saved.inputId===inputId||saved.inputId===legacyChargeInputId)&&Array.isArray(saved.choices)&&!externalRng,"戦闘中断保存の版・章・設定不一致");return begin(saved.choices,clone(saved))}
 function makeUnits(placements){
   const batch=placements.map(p=>{if(spawn){const u=spawn(clone(p));need(u&&Number.isFinite(u.hp)&&u.hp>0,"生成人物の能力が不正");return {...u,...p,terrainClassId:Object.hasOwn(rules.movementClasses,u.terrainClassId)?u.terrainClassId:p.movementClass,acted:false,moved:false,movedSteps:0}}const c=characters[p.characterId];need(c&&Number.isFinite(c.hp),"試験能力値が必要");return {...p,terrainClassId:Object.hasOwn(rules.movementClasses,c.terrainClassId)?c.terrainClassId:p.movementClass,name:c.name,maxHp:c.hp,hp:c.hp,move:c.move,range:c.range,atk:c.atk,def:c.def,dex:c.dex,agi:c.agi,ai:c.ai,weaponType:c.weaponType??null,sp:3,maxSp:10,skillDefinitions:clone([...skillCatalog.filter(s=>({leader:["power_strike","foresight"],partner:["fortify","bodyguard"],supportBow:["cover_shot"],supportTactician:["attack_order","defense_order","first_aid","taunt"]}[p.characterId]??[]).includes(s.id)),...(skills?.armorCandidates?.()??[]).filter(s=>(c.trialArmorSkills??[]).includes(s.id))]),acted:false,moved:false,movedSteps:0}});
   for(const u of batch.filter(u=>u.side==="enemy")){
    if(u.enemySkillsEnabled===false)u.skillDefinitions=[];
    const trait=u.enemyWeaponTrait??"standard";need(M.enemyWeaponTraitIds.includes(trait),"敵武器特性不正");
    need(trait==="standard"||combat&&u.range>0,"特殊武器は共通戦闘・武器ありの敵のみ");
    u.weaponTrait=trait;if(Array.isArray(u.weaponProfiles))u.weaponProfiles=u.weaponProfiles.filter(w=>w.id===u.weaponId).map(w=>({...w,weaponTrait:trait}));
   }
   if(combat&&passiveFactory)for(const u of batch){const explicit=Object.hasOwn(passiveLoadouts,u.characterId)?passiveLoadouts[u.characterId]:null;need(!(explicit&&u.passiveBuild),"パッシブ二重指定");const build=explicit??u.passiveBuild??null;if(build){need(build.level===u.level,"試作パッシブLv不一致");passiveFactory.attach(u,build);passiveFactory.applyMobility(u);passiveFactory.start(u)}}
   if(trialTaunt&&combat)for(const u of batch.filter(u=>u.characterId==="supportTactician"||u.id==="deploy-partner"&&u.passiveClassId==="tactician"))if(!u.skillDefinitions?.some(s=>s.id==="taunt"))u.skillDefinitions=[...(u.skillDefinitions??[]),clone(skillCatalog.find(s=>s.id==="taunt")??tauntCandidate())];
   if(sta)for(const u of batch)sta.init(u);
   for(const u of batch.filter(u=>u.side==="ally")){
    const bonus=validateItems(itemCapacity(clone(u)));u.itemCapacity=Object.fromEntries(Object.keys(recoveryItems).map(k=>[k,1+(bonus[k]??0)]));u.items=clone(u.itemCapacity);
   }
   for(const u of batch.filter(u=>u.side==="enemy"&&u.medicineCount!==undefined)){need(Number.isSafeInteger(u.medicineCount)&&u.medicineCount>=0&&u.medicineCount<=9,"敵傷薬数不正");u.items={medicine:u.medicineCount}}
   if(combat)for(const u of batch)initMorale(u);

  return batch
 }
 async function begin(choices,saved){
  need(phase==="deploy"&&!busy&&!fault,"出撃済み");
  const final=R.finalizeDeployment(stage,choices,rules,characters,availableIds,levels,{factionTrial});
  need(final.events.every(e=>e.actions.every(a=>(["dialogue","signal","changeGoals","changeRelation"].includes(a.type)||a.type==="reinforcement"&&Array.isArray(a.units)||a.type==="movie"&&typeof movie==="function"))),"試験未接続のイベントがあります");
  return run(async()=>{
   units=makeUnits(final.placements);
   if(saved)restoreReinforcements(saved);
   deploymentChoices=clone(choices);xp=createExperience(units,initialExperience,saved?.experience??null);presentedExperience.clear();for(const r of xp.progress())presentedExperience.set(r.id,r.earned);
   if(saved)restoreState(saved);
   runtime=A.create({map,config:final.squad,futureEnemyIds,...(factions?{externalFactionCycle:true,areHostile:hostile,areFriendly:friendly}:{}),savedCheckpoint:saved?.enemy??null,readUnits:()=>units,visibleIds:(a,us)=>us.filter(u=>(factions?hostile(a,u):u.side==="ally")&&u.hp>0).map(u=>u.id),canAttack:(a,b)=>confirmedAttack?.actor===a.id&&confirmedAttack.target===b.id?canAttack(confirmedAttack.view,b):canAttack(a,b),forecast,recoveryInfo:a=>{if(!sta)return null;const s=sta.read(a);let medicineGain=0;if((a.items?.medicine??0)>0&&a.hp<a.maxHp){try{medicineGain=recoveryPlan(a,a,"item","medicine",{distance,passiveFactory,...relations}).amount/a.maxHp}catch{}}return {staRatio:s.current/s.max,restGain:Math.min(s.max-s.current,sta.config.restRecovery+(a.staminaTraits?.restBonus??0))/s.max,medicineGain}},supportOptions:(a,friends)=>combat?enemyRecoveryOptions(a,friends,{distance,passiveFactory,...relations}):[],tacticOptions:(a,friends,foes)=>combat?enemyMoraleOptions(a,friends,foes,distance,relations):[],areaOptions:(a,foes)=>enemyAreaOptions(a,foes,areaBattle,relations),skillVariants:a=>enemySkillVariants(a,skills,combat),stopsAt:(k,a,us)=>zoc(a,k,us).length>0,onRelief:({actorId,groupId})=>{if(!combat)return;const actor=find(actorId);if(factions)say(actor.name+" "+groupId+"部隊救援合流");moraleOne(actor,moralePolicy.relief,"救援合流");for(const u of units.filter(u=>u.side==="enemy"&&u.hp>0&&u.group===groupId))moraleOne(u,moralePolicy.relief,"救援到着")},battleEnded:()=>result!==null,execute:()=>{throw Error("非同期実行が必要")}});
   if(factions){const FAI=typeof module!=="undefined"&&module.exports?require("./faction-ai.js"):root.ValdiaFactionAI,EA=typeof module!=="undefined"&&module.exports?require("../enemy-ai/engine.js"):root.ValdiaEnemyAI;factionAI=FAI.create({factions,turnOrder:stage.factionConfig.turnOrder,map,ai:EA,combat,readUnits:()=>units,distance,zocEnabled,planOverride:runtime.externalPlan})}
   events=R.createEvents(final.events,{dialogue:async(a,ctx)=>dialogue(a,ctx),...(movie?{movie:async(a,ctx)=>movie(a,ctx)}:{}),signal:async a=>{runtime.notify({type:"signal",signalId:a.signalId,confirmed:true});say("合図 "+a.signalId);return true},reinforcement:async(a,ctx)=>{const key=ctx.token.split("/").slice(1).join("/"),w=waveByKey.get(key);need(w&&!activatedWaves.has(key)&&!result,"増援実行不正");activatedWaves.set(key,{key,token:ctx.token,completedRounds});tryWave(w);return true},changeRelation:async(a,ctx)=>{need(factions&&!result,"陣営関係変更不可");applyRelation(a);for(const u of units)if(u.tauntedBy){const v=find(u.tauntedBy);if(!v||!hostile(u,v))delete u.tauntedBy}relationHistory.push({token:ctx.token,completedRounds});say("陣営関係変更： "+a.a+" / "+a.b+" → "+a.relation);scanFactionSight();return true},changeGoals:async(a,ctx)=>{need(!result,"勝敗確定後の目標変更不可");applyGoalChange(a,completedRounds);goalHistory.push({token:ctx.token,completedRounds});say("作戦目標変更：勝利 "+M.describeGoal(goals.victory,stage,characters)+" ／ 敗北 "+M.describeGoal(goals.defeat,stage,characters));return true}},saved?.events??null);
   phase="ally";if(saved){need(runtime.checkpoint().state.round===completedRounds+1&&outcomeNow()===null,"戦闘中断ターン・勝敗状態不正");return snapshot()}say("出撃確定");await notice("stageStart");await notice("round",{round:1});await factionNotice("factionStart",playerId());scanFactionSight();await checkEnd();return snapshot()
  })
 }
 // Restore only into a fresh deployment host. Never dispatch stageStart/round again.
 const mutableUnit=new Set(["cell","hp","sp","sta","acted","moved","movedSteps","moveCostUsed","moveBudgetUsed","zocStopped","cantoPending","secondActionUsed","currentMorale","tauntedBy","falseReport","aiPanic","aiWithdrawal","armorBreakPercent","gritUsed","veteranUsed","moraleUsed","items","weaponId","weaponType","atk","minRange","range","hitPt","criticalPt","weaponTrait"]);
 const weaponFields=["weaponId","weaponType","atk","minRange","range","hitPt","criticalPt","weaponTrait"];
 const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 function restoreState(c){
  need(Array.isArray(c.units)&&c.units.length===units.length&&new Set(c.units.map(u=>u?.id)).size===units.length&&integer(c.completedRounds,0,9998)&&integer(c.serial,2,1000000)&&integer(c.xpSerial,0,1000000)&&Array.isArray(c.defeated)&&new Set(c.defeated).size===c.defeated.length&&c.defeated.every(k=>units.some(u=>u.characterId===k))&&Array.isArray(c.logs)&&c.logs.length<=200&&c.logs.every(x=>typeof x==="string")&&Array.isArray(c.bridgeHistory)&&c.experience&&c.enemy&&c.events&&(c.rngState===null||integer(c.rngState,0,4294967295)),"戦闘中断状態不正");
  need(c.events.done?.length===c.serial&&c.events.done.every((v,i)=>v==="n-"+(i+1))&&c.experience.seen.every(v=>/^xp-[1-9][0-9]*$/.test(v)&&Number(v.slice(3))<=c.xpSerial)&&c.experience.snapshot.events.every(e=>/^xp-[1-9][0-9]*$/.test(e.groupId)&&Number(e.groupId.slice(3))<=c.xpSerial),"イベント・経験値連番不正");
  restoreGoals(c);restoreRelations(c);if(arrivalDefs.size){need(Array.isArray(c.zoneArrivals)&&c.zoneArrivals.length<=arrivalDefs.size,"区域到達履歴不正");for(const row of c.zoneArrivals){need(Array.isArray(row)&&row.length===2&&arrivalDefs.has(row[0])&&!arrivalHistory.has(row[0])&&units.some(u=>u.side==="ally"&&u.characterId===row[1]),"区域到達履歴不正");arrivalHistory.set(...row)}const expected=[...arrivalHistory].flatMap(([conditionKey,actorId])=>M.matchingEvents(stage.events,{type:"zoneArrival",conditionKey,actorId,confirmed:true}).map(e=>e.id)).sort();const actual=stage.events.filter(e=>e.trigger.type==="zoneArrival"&&c.events.once.includes(e.id)).map(e=>e.id).sort();need(same(expected,actual),"区域到達会話履歴不一致")}else need(c.zoneArrivals===undefined,"区域到達履歴不正");if(tracksFirstAttack){need(c.firstAttackActor===null||units.some(u=>u.side==="ally"&&u.characterId===c.firstAttackActor),"初回攻撃履歴不正");firstAttackActor=c.firstAttackActor;const played=stage.events.filter(e=>e.trigger.type==="firstAllyAttack"&&c.events.once.includes(e.id));const expected=firstAttackActor===null?[]:M.matchingEvents(stage.events,{type:"firstAllyAttack",actorId:firstAttackActor,confirmed:true});need(same(played.map(e=>e.id),expected.map(e=>e.id)),"初回攻撃会話履歴不一致")}else need(c.firstAttackActor===undefined,"初回攻撃履歴不正");
  for(const h of c.bridgeHistory){
   const d=bridgeSkillSettings.find(v=>v.id===h?.id);
   need(d&&bridgeUses[d.id]<d.battleLimit&&stage.bridgeSkills?.allyEnabled!==false&&(!Array.isArray(stage.bridgeSkills?.allowedCells)||stage.bridgeSkills.allowedCells.includes(h.cell))&&!(d.action==="destroy"&&goalBridgeProtected(h.cell)),"橋の変更履歴不正");
   map.setBridgeState({cell:h.cell,action:d.action,isOccupied:()=>false});bridgeUses[d.id]++;bridgeHistory.push(clone(h))
  }
  need(c.fieldGrowthVersion===undefined||c.fieldGrowthVersion===1&&!!fieldGrowth,"戦闘成長の中断版不一致");
  const earnedLevels=new Map(xp.levels().map(r=>[r.id,r.level])),occupied=new Set();
  for(let i=0;i<units.length;i++){
   const base=units[i],u=c.units[i];
   if(c.fieldGrowthVersion===1&&earnedLevels.has(base.id))advanceFieldUnit(base,earnedLevels.get(base.id));
   // Pre-balance v7 checkpoints arose from the same registry with DEX exactly 3 lower.
   // Normalize only the five approved allies and only the legacy checkpoint format.
   if(c.fieldGrowthVersion===undefined&&stage.designVersion==="chapter-one-roster-v7"&&base.side==="ally"&&["mira","gareth","lucas","gina","felix"].includes(base.characterId)&&u?.dex===base.dex-3)u.dex=base.dex;need(u&&u.id===base.id,"戦闘個体の順序・ID不一致");
   // Upgrade only the deterministic starter-passive delta in pre-update checkpoints.
   if(base.side==="ally"&&base.passiveBuild?.characterId===base.characterId&&u?.passiveBuild&&u.passiveBuild.characterId===undefined){
    const legacy=clone(base.passiveBuild);delete legacy.characterId;
    const starter=Object.keys(legacy.owned).find(id=>legacy.owned[id]===0);
    if(starter)delete legacy.owned[starter];
    const legacyIds=starter?base.passiveIds.filter(id=>id!==starter):base.passiveIds;
    if(same(legacy,u.passiveBuild)&&same(legacyIds,u.passiveIds)){u.passiveBuild=clone(base.passiveBuild);u.passiveIds=clone(base.passiveIds)}
   }
   if(Array.isArray(base.skillDefinitions)&&Array.isArray(u.skillDefinitions)&&same(oldChargeCost(base.skillDefinitions),u.skillDefinitions))u.skillDefinitions=clone(base.skillDefinitions);
   const stable=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!mutableUnit.has(k)));need(same(stable(base),stable(u)),"戦闘個体の出撃元不一致: "+base.id);
   need(integer(u.hp,0,base.maxHp)&&integer(u.sp,0,base.maxSp)&&typeof u.acted==="boolean"&&typeof u.moved==="boolean"&&integer(u.movedSteps,0,80)&&[u.moveCostUsed,u.moveBudgetUsed].every(v=>v===undefined||integer(v,0,80))&&["zocStopped","cantoPending","falseReport","gritUsed","veteranUsed","moraleUsed"].every(k=>u[k]===undefined||typeof u[k]==="boolean"),"戦闘個体の状態不正: "+base.id);
   need(u.secondActionUsed===undefined||u.secondActionUsed===true&&actionLimit(base)===2,"二回行動の中断状態不正");
   if(sta)need(Number.isFinite(u.sta)&&u.sta>=0&&u.sta<=base.maxSta,"疲労状態不正");
   if(base.initialMorale!==undefined)need(Number.isFinite(u.currentMorale)&&u.currentMorale>=0&&u.currentMorale<=1,"士気不正");
   if(u.tauntedBy!==undefined)need(units.some(v=>v.id===u.tauntedBy&&hostile(v,u)),"挑発履歴不正");
   if(u.armorBreakPercent!==undefined)need(Number.isFinite(u.armorBreakPercent)&&u.armorBreakPercent>=0&&u.armorBreakPercent<=100,"防御低下不正");
   if(base.items!==undefined){const stock=validateItems(u.items);need(same(Object.keys(stock).sort(),Object.keys(base.items).sort())&&Object.entries(stock).every(([k,n])=>n<=base.items[k]),"戦闘アイテム残数不正")}else need(u.items===undefined,"戦闘アイテム不正");
   let w=base;
   if(u.weaponId!==base.weaponId){const p=base.weaponProfiles?.find(v=>v.id===u.weaponId);need(base.side==="ally"&&p,"戦闘武器不正");w={weaponId:p.id,weaponType:p.weaponType,atk:p.atk,minRange:p.minRange,range:p.range+(passiveFactory?.has(base,"long_range")&&["bow","longbow","crossbow"].includes(p.weaponType)&&p.range>0?1:0),hitPt:p.hitPt,criticalPt:p.criticalPt,weaponTrait:p.weaponTrait??"standard"}}
   need(weaponFields.every(k=>same(u[k],w[k])),"戦闘武器性能不一致");
   map.getCell(u.cell);if(u.hp>0){need(!occupied.has(u.cell)&&map.effect(u.cell,terrainClass(u)).canEnter,"生存個体の配置不正");occupied.add(u.cell)}
  }
  units=clone(c.units);if(!c.fieldGrowthVersion&&fieldGrowth)for(const u of units){const lv=earnedLevels.get(u.id);if(lv!==undefined)advanceFieldUnit(u,lv)}completedRounds=c.completedRounds;serial=c.serial;xpSerial=c.xpSerial;defeated=clone(c.defeated);logs=clone(c.logs);rngState=c.rngState;
  if(support){need(c.support,"支援履歴不足");support.restore(c.support,units)}else need(c.support===null,"支援設定不一致")
 }
 function checkpoint(){
  need(developmentTest!==true&&!busy&&!fault&&phase==="ally"&&!result&&!confirmedAttack&&xpAreaGroup===null&&!externalRng,"確定済み味方ターンのみ中断保存可能");
  need(map.placementRevision()===bridgeHistory.length&&same(map.exportOverrides(),initialOverrides),"未対応の地形変更があります");
  // Initialize at first save even if the battle has not consumed randomness yet.
  if(rngState===null)rngState=(Math.random()*4294967296)>>>0;
  return {version:1,...(fieldGrowth?{fieldGrowthVersion:1}:{}),inputId,choices:clone(deploymentChoices),units:clone(units),completedRounds,serial,xpSerial,defeated:clone(defeated),logs:clone(logs),bridgeHistory:clone(bridgeHistory),experience:xp.checkpoint(),enemy:runtime.checkpoint(),events:events.snapshot(),...(arrivalDefs.size?{zoneArrivals:[...arrivalHistory]}:{}),...(tracksFirstAttack?{firstAttackActor}:{}),...(waves.length?{reinforcements:{activated:clone([...activatedWaves.values()]),spawned:clone(reinforcementSpawns)}}:{}),...(goalEvents.length?{goalHistory:clone(goalHistory)}:{}),...(factions?{factionRelations:factions.snapshot(),relationHistory:clone(relationHistory)}:{}),support:support?.checkpoint()??null,rngState}
 }
 function move(id,cell,ids=[]){need(available(id)&&!busy&&!fault,"移動不可");const a=find(id),p=skillPlan(a,ids,"before_move"),route=reach(a,p);need(!a.moved&&cell!==a.cell&&route.distance.has(cell),"移動範囲外");const steps=pathLength(route,a.cell,cell);return run(async()=>{const old=a.cell;if(skills){skills.spend(a,p);if(p.names.length)say(a.name+" "+p.names.join("・")+"（SP -"+p.cost+"）")}a.moveBudgetUsed=moveBudget(a,p);a.moveCostUsed=route.distance.get(cell);a.cell=cell;a.moved=true;a.zocStopped=zoc(a,cell).length>0;a.movedSteps=steps;say(a.name+" 移動 "+cell+"（"+steps+"ヘックス）");await afterMove(a,old);await checkEnd()})}
 function allyAttack(id,target,miss=false,attackIds=[],selection=null){need(available(id)&&!busy&&!fault&&find(target)?.side==="enemy","攻撃不可");const a=find(id),p=skillPlan(a,attackIds,"before_attack");need(canAttack(attackView(a,p),find(target)),"射程外");if(selection!==null){const plan=singlePlan(a,find(target),attackIds,selection);validateSelection(plan,selection)}return run(()=>attack(find(id),find(target),miss,attackIds,selection),a)}
 // Shared defensive reaction selection for each actual area target. No SP or RNG during prediction.
 function areaReaction(view,b,modifiers,defaultResponse,manual=null){
  const options=modifiers.evadeSupportOnly?["evade"]:["defend","evade",...(combat.canAttack(b,view)?["counter"]:[])];
  if(modifiers.evadeSupportOnly)defaultResponse="evade";
  const predict=(response,ids)=>{const p=skillPlan(b,ids,"self_attacked",response);return combat.forecast(view,b,response,defensiveModifiers(modifiers,p.modifiers))};
  const choice=manual??chooseEnemyReaction({defender:b,defaultResponse,options,skills,predict});
  need(options.includes(choice.response),"範囲防御反応不正");
  const plan=skillPlan(b,choice.skills,"self_attacked",choice.response);
  return {response:choice.response,reactionIds:choice.skills,reactionCost:plan.cost,prediction:predict(choice.response,choice.skills),plan,modifiers:defensiveModifiers(modifiers,plan.modifiers)}
 }
 // Area strikes never redirect: the geometric target list is fixed for both sides.
 function areaDefenseModifiers(modifiers,defense){return {...modifiers,...(defense?.effects.evade_check_pt!==undefined?{evadeSupportOnly:true}:{}),evadeAdd:(modifiers.evadeAdd??0)+(defense?.effects.evade_check_pt??0),incomingReduction:Math.max(modifiers.incomingReduction??0,defense?.effects.incoming_reduction_percent??0)}}
 function areaDefensePreview(view,b,modifiers,selection={},response=null,ids=[]){
  const defenses=support.options("defense_order",{actor:view,target:b,units}),defense=defenses.find(o=>o.id===selection.defense)??null;
  const m=areaDefenseModifiers(modifiers,defense),evacuation=defense?.effects.evade_check_pt!==undefined,options=evacuation?["evade"]:["defend","evade",...(combat.canAttack(b,view)?["counter"]:[])],chosen=options.includes(response)?response:evacuation?"evade":combat.chooseReaction(view,b);
  const reactionChoices=skills?skills.available(b,"self_attacked",chosen):[],legal=ids.filter(id=>reactionChoices.some(s=>s.id===id));
  const reaction=areaReaction(view,b,m,chosen,{response:chosen,skills:legal});
  return {...reaction,actual:clone(b),actualId:b.id,originalId:b.id,view,guards:[],guard:null,defenses,defense,options,reactionChoices,selection:{guard:"",defense:defense?.id??""}}
 }
 async function selectAreaDefense(view,b,modifiers,plannedDefense){
  if(b.side==="enemy"){
   const defense=plannedDefense&&support?enemySupportOptions(support.options("defense_order",{actor:view,target:b,units})).find(o=>o.id===plannedDefense.id):null;
   if(defense)commitSupport("defense_order",view,b,defense);
   return areaReaction(view,b,areaDefenseModifiers(modifiers,defense),combat.chooseReaction(view,b))
  }
  if(support&&chooseDefense&&support.options("defense_order",{actor:view,target:b,units}).length){
   const preview=(sel={},response=null,ids=[])=>clone(areaDefensePreview(view,b,modifiers,sel,response,ids));
   const choice=await chooseDefense({attacker:clone(view),original:clone(b),preview});need(choice&&typeof choice==="object","範囲防御選択不正");
   const p=areaDefensePreview(view,b,modifiers,choice.selection??{},choice.response??null,choice.reactionIds??[]);
   need(!choice.selection?.guard&&(choice.selection?.defense??"")===p.selection.defense&&(!choice.response||choice.response===p.response)&&(choice.reactionIds??[]).join()===p.reactionIds.join(),"範囲防御選択不正");
   if(p.defense)commitSupport("defense_order",view,b,p.defense);
   return p
  }
  const defense=support?await supportChoice("defense_order",view,b,[b],modifiers):null;
  return selectAreaReaction(view,b,areaDefenseModifiers(modifiers,defense))
 }
 async function selectAreaReaction(view,b,modifiers){
  const defaultResponse=modifiers.evadeSupportOnly?"evade":combat.chooseReaction(view,b);
  if(b.side!=="ally"||!chooseResponse)return areaReaction(view,b,modifiers,defaultResponse);
  const options=modifiers.evadeSupportOnly?["evade"]:["defend","evade",...(combat.canAttack(b,view)?["counter"]:[])];
  const predict=(response,ids=[])=>areaReaction(view,b,modifiers,defaultResponse,{response,skills:ids}).prediction;
  const variants=Object.fromEntries(options.map(k=>[k,skills?skills.available(b,"self_attacked",k).map(v=>({id:v.id,name:v.name,spCost:v.spCost,prediction:predict(k,[v.id])})):[]]));
  const raw=await chooseResponse({attacker:clone(view),defender:clone(b),options,predictions:Object.fromEntries(options.map(k=>[k,predict(k)])),variants,defaultResponse});
  const choice=typeof raw==="string"?{response:raw,skills:[]}:{response:raw?.response,skills:raw?.skills??[]};
  return areaReaction(view,b,modifiers,defaultResponse,choice)
 }
 function projectArea(a,skillId,anchor,selection={}){
  const p=areaBattle.prepare(a,skillId,anchor,units),targets=p.targets.map(t=>find(t.id)),first=targets[0];
  const orders=support&&first?support.options("attack_order",{actor:a,target:first,units}):[];
  const covers=support?targets.flatMap(b=>support.options("cover_shot",{actor:a,target:b,units}).map(o=>({...o,choiceId:o.id+"@"+b.id,targetName:b.name}))):[];
  const order=a.side==="enemy"&&first?autoSupport("attack_order",p.view,first,[first],p.modifiers):orders.find(o=>o.id===selection.order)??null,cover=covers.find(o=>o.choiceId===selection.cover)??null;
  if(order)Object.assign(p.modifiers,support.orderModifiers(order));
  // A local SP ledger and reservation set make successive forecasts resource-safe.
  const shadow=units.map(u=>({...u})),reserved=new Set(),lookup=id=>shadow.find(u=>u.id===id);
  p.targets=p.targets.map((t,i)=>{
   const b=lookup(t.id),mods={...p.modifiers,firstTarget:i===0};
   const options=support&&b.side==="enemy"?enemySupportOptions(support.options("defense_order",{actor:p.view,target:b,units:shadow})).filter(o=>!reserved.has(support.cycleKey(o,shadow))):[];
   const defense=chooseEnemySupport({type:"defense_order",actor:p.view,target:b,options,lookup,combat,distance,modifiers:mods});
   if(defense){reserved.add(support.cycleKey(defense,shadow));lookup(defense.unitId).sp-=defense.cost}
   const {response,reactionIds,reactionCost,prediction}=areaReaction(p.view,b,areaDefenseModifiers(mods,defense),t.response);b.sp-=reactionCost;
   return {...t,response,reactionIds,reactionCost,prediction,defense}
  });
  const coverTarget=cover?afterExchange(find(cover.targetId),p.targets.find(t=>t.id===cover.targetId)?.prediction):null,coverActor=cover?find(cover.unitId):null;
  const coverPrediction=cover?combat.forecast(coverActor,coverTarget,combat.chooseReaction(coverActor,coverTarget),{damageMultiplier:cover.effects.additional_strike_percent/100,attackKind:"cover"}):null;
  return {...p,orders,covers,order,cover,coverPrediction,selection:{order:order?.id??"",cover:cover?.choiceId??""}}
 }
 function areaPlan(id,skillId,anchor,selection={}){need(areaBattle&&available(id)&&!busy&&!fault,"範囲攻撃不可");return clone(projectArea(find(id),skillId,anchor,selection))}
 function validateAreaSelection(p,selection){for(const k of ["order","cover"])need((selection[k]??"")===p.selection[k],"範囲支援選択が無効: "+k)}
 function areaAttack(id,skillId,anchor,miss=false,selection=null){
  const a=find(id),p=areaPlan(id,skillId,anchor,selection??{});need(p.targets.length>0,"範囲内に対象がいません");if(selection!==null)validateAreaSelection(p,selection);
  return run(()=>commitArea(a,skillId,anchor,p,miss,selection),a)
 }
 async function commitArea(a,skillId,anchor,p,miss=false,selection=null){
   for(const t of p.targets){const b=find(t.id);await notice("beforeBattle",{first:a.characterId,second:b.characterId})}
   const confirmed=projectArea(a,skillId,anchor,selection??{});need(confirmed.targets.map(t=>t.id).join()===p.targets.map(t=>t.id).join(),"会話後の対象変更");if(selection!==null)validateAreaSelection(confirmed,selection);await firstAttack(a);
   if(a.side==="ally"||factions)for(const t of confirmed.targets){const b=find(t.id);confirmedAttack={actor:a.id,target:b.id,view:confirmed.view};try{runtime.notify({type:"attackStarted",actorId:a.id,defenderId:b.id,accepted:true})}finally{confirmedAttack=null}}
   if(selection!==null||a.side==="enemy"){commitSupport("attack_order",a,find(confirmed.targets[0].id),confirmed.order)}else{const order=await supportChoice("attack_order",confirmed.view,find(confirmed.targets[0].id),[find(confirmed.targets[0].id)],confirmed.modifiers);if(order)Object.assign(confirmed.modifiers,support.orderModifiers(order))}
   a.sp-=confirmed.cost;a.acted=true;say(a.name+" "+confirmed.name+"（SP -"+confirmed.cost+"）");
   const hits=[],counters=[],engaged=[],attackingIds=new Set();xpAreaGroup=xpId();
   for(const t of confirmed.targets){
    if(result||a.hp<=0)break;
    const b=find(t.id);if(b.hp<=0||factions&&!hostile(a,b))continue;engaged.push(b);
    const view={...confirmed.view,hp:a.hp,gritUsed:a.gritUsed,sp:a.sp},reaction=await selectAreaDefense(view,b,{...confirmed.modifiers,firstTarget:engaged.length===1},t.defense),opening=combat.resolveOpening(view,b,reaction.response,{forceMiss:miss,modifiers:reaction.modifiers});
    if(skills){skills.spend(b,reaction.plan);if(reaction.plan.names.length)say(b.name+" "+reaction.plan.names.join("・")+"（SP -"+reaction.plan.cost+"）")}
    if(opening.preemptive){attackingIds.add(b.id);say(b.name+" 先制反撃発動");await applyStrike(b,a,opening.counter,"先制反撃：");await checkEnd()}
    const first=opening.first;if(!result&&a.hp>0&&first&&(!factions||hostile(a,b))){attackingIds.add(a.id);await applyStrike(a,b,first,"範囲：");hits.push({targetId:b.id,damage:first.damage,hit:first.hit,critical:first.critical})}
    if(b.hp>0&&reaction.response==="counter"&&!opening.preemptive)counters.push(b.id)
   }
   await checkEnd();
   for(const id of counters){if(result||a.hp<=0)break;const b=find(id);if(!combat.canAttack(b,a))continue;attackingIds.add(b.id);const {first}=combat.resolvePrimary(b,a,"normal",{modifiers:{attackKind:"counter"}});await applyStrike(b,a,first,"反撃：");await checkEnd()}
   xpAreaGroup=null;exchangeSta([a,...engaged],[...attackingIds]);
   if(selection===null){await cover(a,confirmed.targets.map(t=>find(t.id)))}else if(!result&&a.hp>0&&confirmed.cover){const b=find(confirmed.cover.targetId),o=support.options("cover_shot",{actor:a,target:b,units}).find(o=>o.id===confirmed.cover.id);if(o){commitSupport("cover_shot",a,b,o);const u=find(o.unitId),{first}=combat.resolvePrimary(u,b,combat.chooseReaction(u,b),{modifiers:{damageMultiplier:o.effects.additional_strike_percent/100,attackKind:"cover"}});exchangeSta([u,b],[u.id]);await applyStrike(u,b,first,"援護：");await checkEnd()}}
   await flushFieldLevels();offerCanto(a);return {accepted:true,targets:hits,spCost:confirmed.cost}
 }
 const fatigueCells=Array.from({length:map.cols*map.rows},(_,i)=>(i%map.cols)+","+Math.floor(i/map.cols));
 function fatiguePreview(id,skillId,anchor){need(sta&&passiveFactory&&available(id)&&!busy&&!fault,"疲労スキル使用不可");return passiveFactory.fatiguePlan(find(id),skillId,anchor,{units,distance,stamina:sta,cells:fatigueCells,...relations})}
 function fatigueAnchors(id,skillId){if(!sta||!passiveFactory||!available(id)||busy||fault||!passiveFactory.fatigueSkills(find(id)).some(s=>s.id===skillId))return [];const a=find(id);return fatigueCells.filter(k=>distance(a.cell,k)<=3&&fatiguePreview(id,skillId,k).targets.length)}
 function commitFatigue(a,p){need(!a.acted&&a.hp>0&&a.sp>=p.spCost&&p.targets.length,"疲労スキル確定不可");a.sp-=p.spCost;a.acted=true;if(xp&&a.side==="ally"){const eventId=xpId();xp.credit({eventId,actorId:a.id,kind:"fatigue",amount:Math.floor(p.targets.reduce((n,t)=>n+Math.abs(t.after-t.before)*xpPolicy.fatiguePerPoint,0)+1e-9)})}for(const t of p.targets){const u=find(t.id);if(t.prevented)u.veteranUsed=true;sta.adjust(u,t.after-t.before)}say(a.name+" "+p.name+"（SP -"+p.spCost+"）");for(const t of p.targets)say(t.name+" STA "+t.before+"→"+t.after+(t.prevented?"（百戦錬磨）":""));return clone(p)}
 function fatigueAction(id,skillId,anchor){const p=fatiguePreview(id,skillId,anchor);need(p.targets.length,"効果対象なし");const a=find(id);return run(async()=>commitFatigue(a,p),a)}
 async function enemyCanto(a){
  if(result||a.hp<=0||!a.acted||!passiveFactory?.has(a,"canto")||remainingMove(a)<=0)return;
  const route=routeFor(a,remainingMove(a)),cell=chooseEnemyCanto({actor:a,units,combat,route,...relations});
  if(cell===null)return;
  const old=a.cell;if(onUnitMove)await presentNpcMove(a,cell,routePath(route,old,cell),"canto");a.moveCostUsed=(a.moveCostUsed??0)+route.distance.get(cell);a.cell=cell;a.moved=true;
  say(a.name+" 再移動 "+cell);await afterMove(a,old);await checkEnd()
 }
 const recoveryContext=a=>({distance,passiveFactory,items:a?.items??{},units,canRevive:u=>(!factions||factions.playerControlled(u))&&map.effect(u.cell,terrainClass(u)).canEnter,...relations});
 function tauntPreview(id,target){
  need(combat&&available(id)&&!busy&&!fault,"挑発使用不可");const state=runtime.snapshot().state,g=runtime.groupFor(target);
  need(state.alerted&&(!g||state.facts[g]?.active),"未警戒・未起動部隊は挑発不可");
  return tauntPlan(find(id),find(target),distance,relations)
 }
 function tauntOptions(id){
  if(!combat||!available(id)||busy||fault)return [];
  return units.filter(u=>u.side==="enemy"&&u.hp>0).flatMap(u=>{try{return [tauntPreview(id,u.id)]}catch{return []}})
 }
 function tauntAction(id,target){
  const p=tauntPreview(id,target),a=find(id),b=find(target);
  return run(async()=>{const roll=rng();need(Number.isFinite(roll)&&roll>=0&&roll<1,"乱数不正");a.sp-=p.cost;a.acted=true;a.cantoPending=false;const success=roll*100<p.chance;if(success)b.tauntedBy=a.id;say(a.name+" "+p.name+" → "+b.name+" "+(success?"成功":"失敗")+"（SP -"+p.cost+"）");await checkEnd();return {...p,success}},a)
 }
 function falseReportPreview(id,target){
  need(combat&&available(id)&&!busy&&!fault,"偽報使用不可");const state=runtime.snapshot().state,g=runtime.groupFor(target);
  need(state.alerted&&(!g||state.facts[g]?.active)&&runtime.hasPendingRelief(target),"未起動・救援任務対象外");
  return falseReportPlan(find(id),find(target),distance,relations)
 }
 function falseReportOptions(id){
  if(!combat||!available(id)||busy||fault||!find(id)?.skillDefinitions?.some(s=>s.id==="false_report"))return [];
  return units.filter(u=>u.side==="enemy"&&u.hp>0).flatMap(u=>{try{return [falseReportPreview(id,u.id)]}catch{return []}})
 }
 function falseReportAction(id,target){
  const p=falseReportPreview(id,target),a=find(id),b=find(target);
  return run(async()=>{const roll=rng();need(Number.isFinite(roll)&&roll>=0&&roll<1,"乱数不正");a.sp-=p.cost;a.acted=true;a.cantoPending=false;const success=roll*100<p.chance;if(success)b.falseReport=true;say(a.name+" "+p.name+" → "+b.name+" "+(success?"成功":"失敗")+"（SP -"+p.cost+"）");await checkEnd();return {...p,success}},a)
 }
 function personalMoralePreview(id,skillId){
  need(combat&&available(id)&&!busy&&!fault,"固有士気技能使用不可");return personalMoralePlan(find(id),skillId,units,distance,relations)
 }
 function personalMoraleOptions(id){
  if(!combat||!available(id)||busy||fault)return [];
  return (find(id).skillDefinitions??[]).filter(s=>s.effects?.some(e=>e.type==="personal_morale_gain_percent")).flatMap(d=>{try{return [personalMoralePreview(id,d.id)]}catch{return []}})
 }
 function personalMoraleAction(id,skillId){
  const p=personalMoralePreview(id,skillId),a=find(id);
  return run(async()=>{a.sp-=p.cost;a.acted=true;a.cantoPending=false;for(const t of p.targets)moraleOne(find(t.id),p.amount,p.name);say(a.name+" "+p.name+"（SP -"+p.cost+"）");await checkEnd();return p},a)
 }
 function moraleTacticPreview(id,skillId,target){
  need(combat&&available(id)&&!busy&&!fault,"士気計略使用不可");
  const a=find(id),b=find(target),p=moraleTacticPlan(a,b,skillId,distance,relations);
  if(hostile(a,b)){const state=runtime.snapshot().state,g=runtime.groupFor(target);need(state.alerted&&(!g||state.facts[g]?.active),"未警戒・未起動部隊は計略不可")}
  return p
 }
 function moraleTacticOptions(id){
  if(!combat||!available(id)||busy||fault)return [];
  const a=find(id),defs=(a.skillDefinitions??[]).filter(s=>s.effects?.some(e=>["morale_loss_percent","morale_gain_percent"].includes(e.type)));
  return defs.flatMap(d=>units.flatMap(b=>{try{return [moraleTacticPreview(id,d.id,b.id)]}catch{return []}}))
 }
 function commitMoraleTactic(a,b,p){
  a.sp-=p.cost;a.acted=true;a.cantoPending=false;moraleOne(b,p.amount,p.name);say(a.name+" "+p.name+" → "+b.name+"（SP -"+p.cost+"）")
 }
 function moraleTacticAction(id,skillId,target){
  const p=moraleTacticPreview(id,skillId,target),a=find(id),b=find(target);
  return run(async()=>{commitMoraleTactic(a,b,p);await checkEnd();return p},a)
 }
 function recoveryOptions(id){
  if(!combat||!available(id)||busy||fault)return [];
  const actor=find(id),choices=[];
  for(const [kind,ids] of [["skill",(actor.skillDefinitions??[]).map(s=>s.id)],["item",Object.keys(recoveryItems)]])for(const k of ids)for(const target of units.filter(u=>friendly(actor,u)&&u.hp<u.maxHp)){
   try{choices.push(recoveryPlan(actor,target,kind,k,recoveryContext(actor)))}catch{}
  }
  return choices
 }
 function recoveryPreview(id,kind,k,target){need(combat&&available(id)&&!busy&&!fault,"回復行動不可");return recoveryPlan(find(id),find(target),kind,k,recoveryContext(find(id)))}
 function commitRecovery(a,b,p){
  // Revalidate immediately before resource consumption; previews never mutate state.
  p=recoveryPlan(a,b,p.kind,p.id,recoveryContext(a));
  if(p.kind==="skill")a.sp-=p.cost;else a.items[p.id]--;
  b.hp=p.after;a.acted=true;a.cantoPending=false;if(p.revive){b.acted=true;b.moved=true;b.cantoPending=false;b.zocStopped=false;if(combat){moraleOne(b,moralePolicy.revive,"蘇生");moraleOne(a,moralePolicy.revive,"仲間の救出")}}
  const earned=a.side==="ally"?xp.credit({eventId:xpId(),actorId:a.id,kind:p.revive?"revive":"heal",amount:Math.ceil(xpPolicy.healWeight*p.amount/b.maxHp),targetId:b.id}):0;
  say(a.name+" "+p.name+" → "+b.name+" HP "+p.before+"→"+p.after+(p.kind==="skill"?"（SP -"+p.cost+"）":"（残り "+a.items[p.id]+"）")+(a.side==="ally"?" EXP +"+earned:""));
  return {...p,earned}
 }
 function recoveryAction(id,kind,k,target){
  const p=recoveryPreview(id,kind,k,target),a=find(id),b=find(target);
  return run(async()=>{const done=commitRecovery(a,b,p);await checkEnd();return done},a)
 }
 function weaponOptions(id){
  const a=find(id);
  if(!combat||a?.side!=="ally"||!available(id)||busy||fault||a.moved||!Array.isArray(a.weaponProfiles))return [];
  return clone(a.weaponProfiles.map(w=>({...w,active:w.id===a.weaponId,effectiveRange:w.range+(passiveFactory?.has(a,"long_range")&&["bow","longbow","crossbow"].includes(w.weaponType)&&w.range>0?1:0)})))
 }
 function switchWeapon(id,weaponId){
  const a=find(id),w=weaponOptions(id).find(w=>w.id===weaponId);need(w,"持ち替えは装備済み武器・自軍の移動前・行動前のみ");
  if(w.active)return {changed:false,weaponId};
  need([w.atk,w.minRange,w.range,w.hitPt,w.criticalPt].every(Number.isFinite)&&w.range>=w.minRange&&w.minRange>=1,"武器性能不正");
  Object.assign(a,{weaponId:w.id,weaponType:w.weaponType,atk:w.atk,minRange:w.minRange,range:w.effectiveRange,hitPt:w.hitPt,criticalPt:w.criticalPt,weaponTrait:w.weaponTrait??"standard"});
  say(a.name+" 武器持ち替え："+w.name);return {changed:true,weaponId}
 }
 function rest(id){need(sta&&available(id)&&!busy&&!fault,"休息不可");return wait(id)} // Compatibility alias for existing tests/callers.
 function cantoMove(id,cell){const a=find(id);need(canCanto(a)&&!busy&&!fault,"再移動不可");const route=routeFor(a,remainingMove(a));need(cell!==a.cell&&route.distance.has(cell),"再移動範囲外");return run(async()=>{const old=a.cell;a.cantoPending=false;a.moveCostUsed=(a.moveCostUsed??0)+route.distance.get(cell);a.cell=cell;a.moved=true;say(a.name+" 再移動 "+cell);await afterMove(a,old);await checkEnd()},a)}
 function wait(id){const a=find(id);need((available(id)||canCanto(a))&&!busy&&!fault,"待機不可");const n=!a.acted&&sta?sta.rest(a):0;a.cantoPending=false;a.acted=true;const again=grantSecondAction(a,false);say(a.name+" 待機"+(n?"（STA +"+n+"）":""));if(again)say(a.name+" 二回行動：あと1回");return n}
 async function announceTurn(side){
  if(!onTurnBanner||result)return;
  changed();
  try{await onTurnBanner(side)}catch(e){console.warn("Turn presentation skipped",e)}
 }
 async function multiFactionTurn(){
  need(phase==="ally"&&!busy&&!fault&&factionAI,"多陣営ターン終了不可");return run(async()=>{
   const reset=resetActionCycle;
   function upkeep(u,sp=true){passiveFactory?.resetCycle(u);delete u.armorBreakPercent;sta.recover(u);if(sp){skills?.recover(u);passiveFactory?.recoverSp(u)}passiveFactory?.recoverHp(u);
    const g=runtime.groupFor(u.id),s=runtime.snapshot().state;if(u.hp>0&&u.currentMorale<u.initialMorale&&!u.aiPanic&&(!g||s.facts[g]?.active)&&units.some(v=>v.id!==u.id&&v.hp>0&&friendly(u,v)&&distance(u.cell,v.cell)<=2)&&!units.some(v=>v.hp>0&&canAttack(v,u)))moraleOne(u,Math.min(moralePolicy.recover,u.initialMorale-u.currentMorale),"再集結")}
   for(const u of units)u.cantoPending=false;await factionNotice("factionEnd",playerId());await checkEnd();if(result)return snapshot();phase="enemy";
   await factionAI.runNpcCycle({battleEnded:()=>!!result,repeatActor:(plan,out)=>!plan.inactive&&out.accepted&&grantSecondAction(find(plan.actorId)),includeEmptyPhase:id=>stage.events.some(e=>["factionStart","factionEnd"].includes(e.trigger.type)&&e.trigger.factionId===id&&e.trigger.round===completedRounds+1),beginPhase:async(factionId,ids)=>{
    activeFaction=factionId;const batch=units.filter(u=>ids.includes(u.id)&&u.hp>0);support?.resetFaction(factionId,batch);for(const u of batch){reset(u);upkeep(u,completedRounds>0)}say(stage.factionConfig.factions.find(f=>f.id===factionId).name+"ターン");await announceTurn("enemy");await factionNotice("factionStart",factionId);scanFactionSight();await checkEnd();
   },endPhase:async factionId=>{if(!result){await factionNotice("factionEnd",factionId);await checkEnd()}},execute:async plan=>{
    const a=find(plan.actorId),old=a.cell,mp=skillPlan(a,plan.moveSkillIds??[],"before_move"),route=reach(a,mp);need(route.distance.get(plan.moveTo)===plan.moveCost,"多陣営移動経路不正");
    if(plan.inactive){a.acted=true;return {accepted:true}}
    if(mp.cost){need(plan.moveCost>a.move,"移動スキル不要");skills.spend(a,mp);say(a.name+" "+mp.names.join("・")+"（SP -"+mp.cost+"）")}
    if(a.falseReport)say(a.name+" 偽報・救援任務一時中断");if(plan.tauntTargetId)say(a.name+" 挑発に反応");
    if(onUnitMove)await presentNpcMove(a,plan.moveTo,plan.path);a.moveBudgetUsed=moveBudget(a,mp);a.moveCostUsed=plan.moveCost;a.movedSteps=pathLength(route,old,plan.moveTo);a.cell=plan.moveTo;a.moved=old!==a.cell;a.zocStopped=a.moved&&zoc(a,a.cell).length>0;
    if(a.moved)say(a.name+" 移動 "+a.cell);await afterMove(a,old);await checkEnd();if(result)return {accepted:false};
    if(Object.hasOwn(plan,"panic"))a.aiPanic=plan.panic;if(Object.hasOwn(plan,"recoveryMode"))a.aiWithdrawal=plan.recoveryMode;
    const finish=async out=>{await flushFieldLevels();runtime.completeExternalAction(plan,out);return out};
    if(plan.action==="attack"){const choice=chooseEnemyTarget({actor:a,units,combat,skills,stamina:sta,distance,context:runtime.attackContext(a.id),plannedTargetId:plan.targetId,allowRange:!!plan.rangeSkillId,tauntTargetId:plan.tauntTargetId,supportValue:enemyAttackSupportValue,...relations});
     if(choice){const outcome=await attack(a,find(choice.targetId),false,choice.skillIds);if(outcome.accepted)await enemyCanto(a);return finish(outcome)}}
    const friends=units.filter(u=>u.hp>0&&u.id!==a.id&&friendly(a,u)),foes=units.filter(u=>u.hp>0&&hostile(a,u));
    if(plan.action==="area"&&areaBattle&&!plan.panic&&!plan.tauntTargetId&&!plan.recoveryMode){const legal=enemyAreaOptions(a,foes,areaBattle,relations).find(x=>x.abilityId===plan.abilityId&&x.anchor===plan.areaAnchor);if(legal){const outcome=await commitArea(a,legal.abilityId,legal.anchor,projectArea(a,legal.abilityId,legal.anchor));if(outcome.accepted)await enemyCanto(a);return finish(outcome)}}
    if(plan.action==="tactic"&&!plan.panic&&!plan.tauntTargetId&&!plan.recoveryMode){const legal=enemyMoraleOptions(a,friends,foes,distance,relations).find(x=>x.abilityId===plan.abilityId&&x.targetId===plan.targetId);if(legal){commitMoraleTactic(a,find(legal.targetId),legal);await checkEnd();return finish({accepted:true})}}
    if(plan.action==="support"){const b=find(plan.targetId);if(b&&friendly(a,b)){let p=null;try{p=recoveryPlan(a,b,"skill",plan.abilityId,recoveryContext(a))}catch{}if(p){commitRecovery(a,b,p);await checkEnd();return finish({accepted:true})}}}
    if(plan.action==="medicine"&&!units.some(v=>canAttack(v,a))){let p=null;try{p=recoveryPlan(a,a,"item","medicine",recoveryContext(a))}catch{}if(p){commitRecovery(a,a,p);await checkEnd();return finish({accepted:true})}}
    if(plan.action==="rest"&&!units.some(v=>canAttack(v,a))){sta.rest(a);a.acted=true;return finish({accepted:true})}
    if(plan.action==="rally"&&!units.some(v=>canAttack(v,a)))moraleOne(a,Math.max(0,Math.min(moralePolicy.rallyAlone,Math.max(a.initialMorale,moralePolicy.rallyFloor)-a.currentMorale)),"統制立て直し");
    if(!plan.panic&&!plan.tauntTargetId&&!plan.recoveryMode){const f=chooseEnemyFatigue({actor:a,units,distance,stamina:sta,passiveFactory,cells:fatigueCells,...relations});if(f){commitFatigue(a,f);return finish({accepted:true})}}
    a.acted=true;say(a.name+" 待機");return finish({accepted:true})
   }});
   for(const u of units){delete u.tauntedBy;delete u.falseReport}activeFaction=null;if(!result){completedRounds++;runtime.completeExternalRound();phase="ally";const batch=units.filter(u=>factions.playerControlled(u));support?.resetFaction(factions.player,batch);for(const u of batch){reset(u);upkeep(u)}await notice("round",{round:completedRounds+1});for(const w of waves)tryWave(w);await flushArrivals();await factionNotice("factionStart",playerId());scanFactionSight();await checkEnd();await announceTurn("ally")}return snapshot()
  })
 }
 async function enemyTurn(){
  if(factions)return multiFactionTurn();
  need(phase==="ally"&&!busy&&!fault,"ターン終了不可");return run(async()=>{
   await factionNotice("factionEnd","ally");await checkEnd();if(result)return snapshot();
   for(const u of units.filter(u=>u.side==="enemy"))resetActionCycle(u)
   for(const u of units)u.cantoPending=false;
   phase="enemy";await announceTurn("enemy");support?.reset("enemy",units);await factionNotice("factionStart","enemy");await checkEnd();if(result)return snapshot();const start=runtime.beginEnemyTurn();recoverSta("enemy");if(start&&completedRounds>0)recover("enemy");recoverPassiveHp("enemy");if(start)moraleRecover("enemy");say(start?"敵ターン":"未警戒：敵行動なし");
   if(start){let steps=0;while(runtime.snapshot().phase==="enemy"&&!result){need(++steps<=2*units.length+1,"敵ターンのループ");await runtime.stepAsync(async plan=>{
    const a=find(plan.actorId),old=a.cell,mp=skillPlan(a,plan.moveSkillIds??[],"before_move");
    if(mp.cost){need(plan.moveTo!==old&&plan.moveCost>a.move&&reach(a,mp).distance.get(plan.moveTo)===plan.moveCost,"敵移動スキル経路不正");skills.spend(a,mp);say(a.name+" "+mp.names.join("・")+"（SP -"+mp.cost+"）")}
    if(combat&&Object.hasOwn(plan,"panic")){
     const was=a.aiPanic===true;a.aiPanic=plan.panic;
     if(was!==a.aiPanic)say(a.name+(a.aiPanic?" パニック発生":" 統制回復"))
    }
    if(plan.tauntTargetId)say(a.name+" 挑発に反応");
    if(a.falseReport===true)say(a.name+" 偽報・救援任務一時中断");
    if(plan.reliefGroupId&&!plan.recoveryMode&&!plan.tauntTargetId&&!plan.panic)say(a.name+(plan.reliefMode==="fallback"?" 救援先全滅・代替任務":" "+plan.reliefGroupId+"部隊救援"));
    if(onUnitMove)await presentNpcMove(a,plan.moveTo,plan.path);a.moveBudgetUsed=moveBudget(a,mp);a.moveCostUsed=plan.moveCost;a.cell=plan.moveTo;a.moved=old!==a.cell;a.zocStopped=a.moved&&zoc(a,a.cell).length>0;a.movedSteps=a.moved?Math.max(0,plan.path.length-1):0;if(a.moved)say(a.name+" 移動 "+a.cell);await afterMove(a,old);await checkEnd();
    if(result)return {accepted:false};
    if(plan.panic){
     a.acted=true;a.cantoPending=false;
     if(plan.action==="rally"&&!units.some(u=>u.side==="ally"&&u.hp>0&&canAttack(u,a))){
      const comrades=units.filter(u=>u.id!==a.id&&u.side==="enemy"&&u.hp>0&&!u.aiPanic&&u.currentMorale>=moralePolicy.rallyFloor&&distance(u.cell,a.cell)<=2);
      const commanders=new Set(stage.groups.map(g=>g.commander).filter(Boolean)),gain=comrades.some(u=>commanders.has(u.id)&&u.group===a.group)?moralePolicy.rallyCommander:comrades.length?moralePolicy.rallyAlly:moralePolicy.rallyAlone;
      moraleOne(a,Math.max(0,Math.min(gain,Math.max(a.initialMorale,moralePolicy.rallyFloor)-a.currentMorale)),"統制立て直し");say(a.name+" 態勢を整える");
     }else say(a.name+" パニック・危険回避");
     return {accepted:true,damage:0,action:plan.action==="rally"?"rally":"wait"}
    }
    if(combat&&Object.hasOwn(plan,"recoveryMode")){const prior=a.aiWithdrawal??null;a.aiWithdrawal=plan.recoveryMode;if(prior!==a.aiWithdrawal)say(a.name+(a.aiWithdrawal?" 戦術的後退（"+(a.aiWithdrawal==="fatigue"?"疲労":"負傷")+"）":" 戦線復帰"))}
    if(plan.action==="medicine"&&combat&&!units.some(u=>u.side==="ally"&&u.hp>0&&canAttack(u,a))){
     let p=null;try{p=recoveryPlan(a,a,"item","medicine",recoveryContext(a))}catch{}
     if(p){commitRecovery(a,a,p);await checkEnd();return {accepted:true,damage:0,action:"medicine"}}
    }
    if(plan.action==="rest"&&sta&&!units.some(u=>u.side==="ally"&&u.hp>0&&canAttack(u,a))){a.acted=true;const n=sta.rest(a);say(a.name+" 休息（STA +"+n+"）");return {accepted:true,damage:0,action:"rest"}}
    if(plan.action==="attack"){
     const choice=combat?chooseEnemyTarget({actor:a,units,combat,skills,stamina:sta,distance,context:runtime.attackContext(a.id),plannedTargetId:plan.targetId,allowRange:!!plan.rangeSkillId,tauntTargetId:plan.tauntTargetId,supportValue:enemyAttackSupportValue}):canAttack(a,find(plan.targetId))?{targetId:plan.targetId,skillIds:[]}:null;
     if(choice){
      if(choice.targetId!==plan.targetId)say(a.name+" 攻撃対象再評価 → "+find(choice.targetId).name);
      const outcome=await attack(a,find(choice.targetId),false,choice.skillIds);if(outcome.accepted)await enemyCanto(a);return {...outcome,action:"attack"}
     }
     a.acted=true;say(a.name+" 攻撃対象なし・待機");return {accepted:true,damage:0,action:"wait"}
    }
    if(plan.action==="area"&&areaBattle&&!plan.recoveryMode&&!plan.panic&&!plan.tauntTargetId){
     const context=runtime.attackContext(a.id),foes=units.filter(u=>u.side==="ally"&&u.hp>0&&context?.visibleIds.includes(u.id));
     const legal=enemyAreaOptions(a,foes,areaBattle).find(p=>p.abilityId===plan.abilityId&&p.anchor===plan.areaAnchor);
     if(legal){const p=projectArea(a,legal.abilityId,legal.anchor);const outcome=await commitArea(a,legal.abilityId,legal.anchor,p);if(outcome.accepted)await enemyCanto(a);return {...outcome,action:"area"}}
    }
    if(plan.action==="tactic"&&combat&&!plan.recoveryMode&&!plan.panic&&!plan.tauntTargetId){
     const context=runtime.attackContext(a.id),friends=units.filter(u=>u.side==="enemy"&&u.id!==a.id&&u.hp>0),foes=units.filter(u=>u.side==="ally"&&u.hp>0&&context?.visibleIds.includes(u.id));
     const legal=enemyMoraleOptions(a,friends,foes,distance).find(p=>p.abilityId===plan.abilityId&&p.targetId===plan.targetId);
     if(legal){commitMoraleTactic(a,find(legal.targetId),legal);await checkEnd();return {accepted:true,damage:0,action:"tactic",targetId:legal.targetId}}
    }
    if(plan.action==="support"){
     const legal=enemyRecoveryOptions(a,units.filter(u=>u.id!==a.id&&u.side===a.side),{distance,passiveFactory}).find(p=>p.abilityId===plan.abilityId&&p.targetId===plan.targetId);
     if(legal){commitRecovery(a,find(legal.targetId),{kind:"skill",id:legal.abilityId});await checkEnd();return {accepted:true,damage:0,action:"support",targetId:legal.targetId}}
    }
    const decision=chooseEnemyAction({actor:a,units,combat,skills,stamina:sta,planAction:"wait"});
    if(decision.action==="rest"){a.acted=true;const n=sta.rest(a);say(a.name+" 休息（STA +"+n+"）");return {accepted:true,damage:0,action:"rest"}}
    const fatigue=plan.tauntTargetId?null:chooseEnemyFatigue({actor:a,units,distance,stamina:sta,passiveFactory,cells:fatigueCells});
    if(fatigue){commitFatigue(a,fatigue);return {accepted:true,damage:0,action:"fatigue"}}
    a.acted=true;say(a.name+" 待機");return {accepted:true,damage:0}
   },(plan,out)=>out.accepted&&grantSecondAction(find(plan.actorId)));await flushFieldLevels();changed()}}
   if(!result){await factionNotice("factionEnd","enemy");await checkEnd()}
   for(const u of units){delete u.tauntedBy;delete u.falseReport;}
   if(!result){completedRounds++;for(const u of units.filter(u=>u.side==="ally"))resetActionCycle(u);phase="ally";support?.reset("ally",units);recover("ally");recoverSta("ally");recoverPassiveHp("ally");moraleRecover("ally");await notice("round",{round:runtime.snapshot().state.round});for(const w of waves)tryWave(w);await flushArrivals();await factionNotice("factionStart","ally");await checkEnd();await announceTurn("ally")}
   return snapshot()
  })
 }
 // Only provided to the isolated development host. Normal games have no
 // shortcut API, cannot generate a debug checkpoint, and retain their rules.
 function testReady(){need(developmentTest===true&&phase==="ally"&&!busy&&!fault&&!result,"開発試験は確定済みの味方ターンのみ")}
 const testHostile=u=>factions?factions.relation(factions.player,u.factionId)==="hostile":u.side==="enemy";
 const development={status:()=>({invulnerable:testInvulnerable}),enemyHpOne(){testReady();for(const u of units)if(testHostile(u)&&u.hp>0)u.hp=1;say("開発試験：敵のHPを1にしました")},invulnerable(on){testReady();testInvulnerable=on===true;say("開発試験：味方無敵 "+(testInvulnerable?"ON":"OFF"))},async defeatEnemies(){
  testReady();const actor=units.find(u=>u.hp>0&&(factions?factions.playerControlled(u):u.side==="ally"));need(actor,"味方がいません");
  await run(async()=>{
   // Use ordinary defeat notifications, XP accounting and goal checks. A
   // future reinforcement/alternative objective is never silently bypassed.
   for(const u of units.filter(u=>testHostile(u)&&u.hp>0)){if(result)break;if(u.hp<=0||!testHostile(u))continue;await applyStrike(actor,u,{hpAfter:0,hit:true,damage:u.hp,critical:false},"開発試験：");await checkEnd()}
   await checkEnd()
  });return snapshot()
 }};
 return {...(developmentTest===true?{development}:{}),previewMovePath,battlePreview:(id,target,attackIds=[],selection={})=>{need(available(id)&&!busy&&!fault,"予測不可");return clone(singlePlan(find(id),find(target),attackIds,selection))},areaSkills:id=>areaBattle&&available(id)&&!busy&&!fault?areaBattle.list(find(id)):[],areaAnchors:(id,skillId)=>areaBattle&&available(id)&&!busy&&!fault?areaBattle.anchors(find(id),skillId):[],areaPrediction:areaPlan,areaAttack,moveSkills:id=>available(id)&&!busy&&skills?skills.available(find(id),"before_move"):[],attackSkills:id=>available(id)&&!busy&&skills?skills.available(find(id),"before_attack"):[],prediction:(id,target,ids=[])=>{const a=find(id),b=find(target);const p=skillPlan(a,ids,"before_attack"),v=attackView(a,p);if(!canAttack(v,b))return null;return combat?combat.forecast(v,b,combat.chooseReaction(v,b),p.modifiers):forecast(a,b)},stage:clone(stage),map,displayRanges,previewMove,actionOptions,moveActionOptions,previewMoveAction,actionPreview,executeAction,zocSources:(side,cell)=>zoc(side,cell),characters:clone(characters),snapshot,start,checkpoint,restore,move,fatigueSkills:id=>sta&&passiveFactory&&available(id)&&!busy&&!fault?passiveFactory.fatigueSkills(find(id)):[],fatigueAnchors,fatiguePreview,fatigueAction,tauntOptions,tauntPreview,tauntAction,falseReportOptions,falseReportPreview,falseReportAction,personalMoraleOptions,personalMoralePreview,personalMoraleAction,moraleTacticOptions,moraleTacticPreview,moraleTacticAction,bridgeSkillOptions,bridgePreview,bridgeAction,recoveryOptions,recoveryPreview,recoveryAction,weaponOptions,switchWeapon,cantoMove,cantoRemaining:id=>canCanto(find(id))?remainingMove(find(id)):0,allyAttack,wait,rest,enemyTurn,reachable:(id,ids=[])=>canCanto(find(id))&&!busy&&!fault?[...routeFor(find(id),remainingMove(find(id))).distance.keys()]:available(id)&&!busy&&!fault&&!find(id).moved?[...reach(find(id),skillPlan(find(id),ids,"before_move")).distance.keys()]:[],targets:(id,ids=[])=>available(id)&&!busy&&!fault?units.filter(u=>u.side==="enemy"&&canAttack(attackView(find(id),skillPlan(find(id),ids,"before_attack")),u)).map(u=>u.id):[]}
}
return {sample,create,doubleActionAgi,actionLimit,bridgeSkillSettings,chooseEnemyAction,chooseEnemyTarget,enemySkillVariants,enemyRecoveryOptions,chooseEnemyReaction,chooseEnemySupport,tauntCandidate,tauntPlan,falseReportPlan,tacticChance,moraleTacticPlan,enemyMoraleOptions,enemyAreaOptions,personalMoralePlan,moralePolicy,initMorale,moraleChange,moraleLoss,chooseEnemyFatigue,chooseEnemyCanto,createExperience,xpPolicy,recoveryPlan,recoveryItems,validateItems};
})(M,R,A);if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaStageTrial=api;})(typeof globalThis!=="undefined"?globalThis:this);
