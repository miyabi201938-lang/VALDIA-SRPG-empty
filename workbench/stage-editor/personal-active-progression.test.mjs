import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {engine} from "../../tools/character-build-v2/model.js";
import {growthRules} from "../../tools/character-build-v2/growth-rules.js";
import {designer} from "../../tools/character-build-v2/designer.js";
import {registrationRuntime} from "../../tools/character-build-v2/registration-runtime.js";
const require=createRequire(import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const B=require("./character-adapter.js"),C=require("./combat-rules.js"),S=require("./skill-rules.js"),catalog=json("../../tools/class-equipment/catalog.json"),skills=json("../../tools/character-skills/catalog.json").skills,G=growthRules(),D=designer(catalog,skills,engine,G),R=registrationRuntime(catalog,skills,engine,G),library=json("../../tools/character-build-v2/design-library.json");
const old=library.entries.find(e=>e.id==="chapter-one-roster-v1"),entry=library.entries.find(e=>e.id==="chapter-one-roster-v2");
assert.ok(D.check(old.design)&&D.check(entry.design));assert.ok(R.check(D.registration(entry.design)).ok);
const bridge=B.create({designer:D,registrationRuntime:R,entry,seed:42,weaponTraits:C.weaponTraits}),previous=B.create({designer:D,registrationRuntime:R,entry:old,seed:42,weaponTraits:C.weaponTraits});
const spawn=(b,id,lv)=>b.spawn({id:"test-"+id,characterId:id,side:"ally",level:lv,cell:"0,0",movementClass:b.characters[id].movementClass});
const defs=(b,id,lv)=>spawn(b,id,lv).skillDefinitions;
const specs=[["mira","mira_resolve",10],["gareth","gareth_shatter",30],["lucas","lucas_rider_instinct",5],["lucas","lucas_courage",10],["lucas","lucas_gallop",25],["gina","gina_hunter_instinct",5],["gina","gina_leg_shot",15],["gina","gina_vital_shot",30]];
for(const [id,skill,lv] of specs){const key=skill+"--"+id;assert.ok(!defs(bridge,id,lv-1).some(s=>s.id===key));assert.ok(defs(bridge,id,lv).some(s=>s.id===key));assert.ok(!defs(previous,id,50).some(s=>s.id===key));for(const other of ["mira","gareth","lucas","gina","felix"].filter(x=>x!==id))assert.ok(!defs(bridge,other,50).some(s=>s.sourceSkillId===skill))}
for(const id of ["mira","gareth","lucas","gina","felix"])assert.deepEqual(defs(bridge,id,1),defs(previous,id,1));
const unit=id=>({...spawn(bridge,id,30),sp:10,maxSp:20,movedSteps:0,acted:false,moved:false});
let u=unit("gareth");let p=S.plan(u,["gareth_shatter--gareth"],"before_attack");assert.equal(p.modifiers.ignoreDefPercent,50);assert.equal(p.cost,5);assert.equal(u.sp,10);S.spend(u,p);assert.equal(u.sp,5);
u=unit("lucas");assert.equal(S.plan(u,["lucas_rider_instinct--lucas"],"self_attacked","evade").modifiers.evadeAdd,20);assert.throws(()=>S.plan(u,["lucas_rider_instinct--lucas"],"self_attacked","defend"));assert.equal(S.plan(u,["lucas_gallop--lucas"],"before_move").modifiers.moveAdd,3);assert.throws(()=>S.plan(u,["lucas_gallop--lucas","forced_march"],"before_move"),/同時使用不可/);u.moved=true;assert.throws(()=>S.plan(u,["lucas_gallop--lucas"],"before_move"));
u=unit("gina");p=S.plan(u,["gina_hunter_instinct--gina","gina_leg_shot--gina","gina_vital_shot--gina"],"before_attack");assert.equal(p.modifiers.hitAdd,25);assert.equal(p.modifiers.staminaDamage,2);assert.equal(p.modifiers.guaranteedCritical,true);assert.equal(p.cost,10);S.spend(u,p);assert.equal(u.sp,0);assert.throws(()=>S.plan(u,["gina_hunter_instinct--gina"],"before_attack"));
console.log("Personal active progression PASS: eight skills, level boundaries, character restrictions, old roster, initial skills and SP/effects");

const v3=library.entries.find(e=>e.id==="chapter-one-roster-v3");
assert.ok(D.check(v3.design));assert.ok(R.check(D.registration(v3.design)).ok);
const newer=B.create({designer:D,registrationRuntime:R,entry:v3,seed:42,weaponTraits:C.weaponTraits});
const extra=[["gareth","gareth_parry",10,"self_attacked","counter","incomingReduction",40],["gareth","gareth_break",20,"before_attack","","armorBreakPercent",25],["gareth","gareth_shock",25,"before_attack","","staminaDamage",3],["lucas","lucas_lance_precision",15,"before_attack","","hitAdd",20],["lucas","lucas_breakthrough",20,"before_attack","","guardBreakPt",25],["lucas","lucas_saddle_mastery",30,"self_attacked","evade","incomingReduction",50],["lucas","lucas_lone_charge",40,"before_attack","","damageMultiplier",1.5],["gina","gina_piercing_arrow",10,"before_attack","","ignoreDefPercent",30],["gina","gina_pursuit",20,"before_attack","","armorBreakPercent",25],["gina","gina_ambush",25,"self_attacked","evade","evadeAdd",25],["gina","gina_hawk_eye",40,"before_attack","","damageMultiplier",1.3]];
for(const [id,skill,lv,timing,reaction,mod,value] of extra){
 const key=skill+"--"+id;assert.ok(!defs(newer,id,lv-1).some(s=>s.id===key));assert.ok(!defs(bridge,id,50).some(s=>s.id===key));assert.ok(!defs(previous,id,50).some(s=>s.id===key));
 for(const other of ["mira","gareth","lucas","gina","felix"].filter(x=>x!==id))assert.ok(!defs(newer,other,50).some(s=>s.sourceSkillId===skill));
 const a={...spawn(newer,id,lv),sp:10,maxSp:20,movedSteps:3,acted:false,moved:true};
 const d=a.skillDefinitions.find(s=>s.id===key);assert.ok(d);const plan=S.plan(a,[key],timing,reaction);assert.equal(plan.modifiers[mod],value);assert.equal(plan.cost,d.spCost);assert.equal(a.sp,10);
 if(["lucas_lone_charge","gina_hawk_eye"].includes(skill))assert.equal(plan.modifiers.guaranteedHit,true);
 if(d.conditions.movedMin)assert.throws(()=>S.plan({...a,movedSteps:d.conditions.movedMin-1},[key],timing,reaction));
 if(reaction)assert.throws(()=>S.plan(a,[key],timing,"defend"));
 S.spend(a,plan);assert.equal(a.sp,10-d.spCost);assert.throws(()=>S.plan({...a,sp:d.spCost-1},[key],timing,reaction));
}
for(const [id,count] of Object.entries({mira:7,gareth:4,lucas:7,gina:7,felix:0})){
 assert.equal(Object.keys(v3.design.characters[id].personal).length,count);
 assert.deepEqual(defs(newer,id,1),defs(previous,id,1));
}
console.log("Personal active progression v3 PASS: eleven additional skills, 25 registered, old versions preserved");

const v4=library.entries.find(e=>e.id==="chapter-one-roster-v4"),P=require("./passive-rules.js"),U=require("./support-rules.js");
assert.ok(D.check(v4.design));assert.ok(R.check(D.registration(v4.design)).ok);
const finalBridge=B.create({designer:D,registrationRuntime:R,entry:v4,seed:42,weaponTraits:C.weaponTraits});
for(const id of ["mira","gareth","lucas","gina","felix"]){
 assert.equal(Object.keys(v4.design.characters[id].personal).length,7);
 assert.deepEqual(defs(finalBridge,id,1),defs(previous,id,1));
 for(const [skill,lv] of Object.entries(v4.design.characters[id].personal)){
  assert.ok(!defs(finalBridge,id,lv-1).some(s=>s.id===skill+"--"+id));
  assert.ok(defs(finalBridge,id,lv).some(s=>s.id===skill+"--"+id));
  for(const other of ["mira","gareth","lucas","gina","felix"].filter(x=>x!==id))assert.ok(!defs(finalBridge,other,50).some(s=>s.sourceSkillId===skill));
 }
}
const make=(id,cell,side="ally")=>({...spawn(finalBridge,id,40),id,characterId:id,cell,side,sp:20,maxSp:20,acted:false,movedSteps:0,maxSta:10,sta:5});
const distance=(a,b)=>Math.abs(Number(a.split(",")[0])-Number(b.split(",")[0]))+Math.abs(Number(a.split(",")[1])-Number(b.split(",")[1]));
const ga=make("gareth","1,0"),fe=make("felix","2,0"),mi=make("mira","0,0"),en=make("lucas","0,1","enemy"),all=[ga,fe,mi,en],cells=["0,0","1,0","2,0","0,1","1,1"];
for(const [skill,target,amount] of [["felix_analysis","0,1",-2],["felix_resupply","1,0",4],["felix_logistics","1,0",3]]){
 const id=skill+"--felix",before=JSON.stringify(all),plan=P.fatiguePlan(fe,id,target,{units:all,distance,stamina:C.stamina,cells});
 assert.equal(plan.amount,amount);assert.ok(plan.targets.length);assert.ok(plan.targets.every(t=>t.id!=="felix"&&t.after-t.before===amount));assert.equal(JSON.stringify(all),before);
 assert.ok(!P.fatigueSkills({...fe,sp:0}).some(s=>s.id===id));assert.ok(!P.fatigueSkills({...fe,acted:true}).some(s=>s.id===id));
}
const su=U.create({distance,canAttack:()=>true}),guardCtx={actor:en,target:mi,units:all},attackCtx={actor:mi,target:en,units:all};
const shield="gareth|gareth_shield_resolve--gareth",bastion="gareth|gareth_last_bastion--gareth";
assert.equal(su.options("bodyguard",guardCtx).length,3);assert.equal(su.preview({...guardCtx,selection:{guard:shield}}).actual.sp,16);assert.equal(ga.sp,20);
assert.equal(su.commit("bodyguard",guardCtx,shield).effects.incoming_reduction_percent,30);assert.equal(ga.sp,16);assert.equal(su.options("bodyguard",guardCtx).length,0);
const ss=su.checkpoint(),restored=U.create({distance,canAttack:()=>true});restored.restore(ss,all);assert.equal(restored.options("bodyguard",guardCtx).length,0);restored.reset("ally",all);
ga.cell="2,0";assert.deepEqual(restored.options("bodyguard",guardCtx).map(o=>o.id),[bastion]);ga.cell="1,0";
const orders=su.options("attack_order",attackCtx),eye=orders.find(o=>o.skillName==="戦術眼"),full=orders.find(o=>o.skillName==="総力指揮");assert.equal(su.orderModifiers(eye).hitAdd,25);assert.equal(su.orderModifiers(full).orderMultiplier,1.5);
su.commit("attack_order",attackCtx,full.id);assert.equal(fe.sp,13);assert.equal(su.options("attack_order",attackCtx).length,0);
const ds=su.options("defense_order",guardCtx);assert.equal(ds.find(o=>o.skillName==="退避指示").effects.evade_check_pt,25);assert.equal(ds.find(o=>o.skillName==="先読み").effects.incoming_reduction_percent,30);su.commit("defense_order",guardCtx,ds.find(o=>o.skillName==="先読み").id);assert.equal(fe.sp,8);assert.equal(su.options("defense_order",guardCtx).length,0);
const stance=S.plan(ga,["gareth_veteran_stance--gareth"],"self_attacked","defend");assert.equal(stance.modifiers.extraFatigueReduction,2);assert.throws(()=>S.plan(ga,["gareth_veteran_stance--gareth"],"self_attacked","evade"));
const cb=C.create({distance,terrain:()=>({}),rng:()=>0});ga.cell="0,0";en.cell="0,1";en.range=1;en.weaponTrait="fatigue";
const normal=cb.forecast(en,ga,"defend",{staminaDamage:3,guaranteedHit:true}),reduced=cb.forecast(en,ga,"defend",{staminaDamage:3,guaranteedHit:true,...stance.modifiers});
assert.equal(normal.extraFatigue.onHit-reduced.extraFatigue.onHit,2);assert.equal(normal.defendStaCost,reduced.defendStaCost);
console.log("Personal active progression v4 PASS: all 35 unlock boundaries, fatigue, support cycles, restore and defensive fatigue");

const rootSkills={mira:["power_strike","foresight"],gareth:["bodyguard","fortify"],lucas:["cavalry_charge","forced_march"],gina:["long_shot","cover_shot"],felix:["attack_order","defense_order"]};
let promotedCount=0;
for(const id of Object.keys(rootSkills)){
 const base=spawn(finalBridge,id,50),saved={state:base.characterState,growthLedger:base.growthLedger,seed:base.seed,experience:0};
 const root=base.baseClassId;
 const branches=catalog.classes.filter(c=>c.rootId===root&&c.id!==root);
 assert.equal(branches.length,2);
 for(const branch of branches){
  const promoted=finalBridge.edit(id,saved,{type:"class",id:branch.id});
  const placement={id:"promoted-"+id,characterId:id,side:"ally",level:50,movementClass:finalBridge.characters[id].movementClass};
  const actual=finalBridge.spawn(placement,promoted);
  assert.equal(actual.classId,branch.id);
  assert.deepEqual(promoted.growthLedger,saved.growthLedger);
  assert.equal(promoted.state.lv,saved.state.lv);
  for(const k of rootSkills[id]){
   assert.ok(actual.skillDefinitions.some(s=>s.id===k),branch.id+" lacks "+k);
   assert.ok(actual.characterState.history.includes(k));
  }
  for(const skill of Object.keys(v4.design.characters[id].personal))assert.ok(actual.skillDefinitions.some(s=>s.id===skill+"--"+id));
  for(const other of Object.keys(rootSkills).filter(x=>x!==id))for(const k of rootSkills[other])assert.ok(!actual.skillDefinitions.some(s=>s.id===k));
  if(id==="felix")assert.ok(P.fatigueSkills({...actual,sp:20,acted:false}).some(s=>s.id==="disrupt_order"));
  const returned=finalBridge.edit(id,promoted,{type:"class",id:root});
  assert.equal(returned.state.classId,root);
  const resumed=finalBridge.spawn(placement,returned);
  for(const k of rootSkills[id])assert.ok(resumed.skillDefinitions.some(s=>s.id===k));
  promotedCount++;
 }
}
assert.equal(promotedCount,10);
const I=require("./integration-trial.js");
assert.deepEqual(catalog.fieldActiveSkills.map(s=>[s.id,s.name,s.minLevel,s.spCost,s.range,s.battleLimit]),I.bridgeSkillSettings.map(s=>[s.id,s.name,s.minLevel,s.spCost,s.range,s.battleLimit]));
assert.ok(catalog.fieldActiveSkills.every(s=>s.rootClassId==="tactician"));
console.log("Class active inheritance PASS: all ten branches, seven personal actives, base actives, field skill metadata");

const v5=library.entries.find(e=>e.id==="chapter-one-roster-v5"),A=require("./area-battle.js");
assert.ok(D.check(v5.design));assert.ok(R.check(D.registration(v5.design)).ok);
const promotionBridge=B.create({designer:D,registrationRuntime:R,entry:v5,seed:42,weaponTraits:C.weaponTraits});
const promotionIds={ "assault-infantry":"assault_breaker","scout-infantry":"scout_feint","shield-guard":"shield_wall","assault-armor":"siege_sweep","shock-cavalry":"shock_charge","scout-cavalry":"light_skirmish","longbow-archer":"longbow_barrage","mobile-archer":"mobile_shot","field-commander":"field_command","signal-officer":"signal_command"};
const promoUnits={};
for(const id of Object.keys(rootSkills)){
 const base=spawn(promotionBridge,id,30),saved={state:base.characterState,growthLedger:base.growthLedger,seed:base.seed,experience:0},root=base.baseClassId;
 assert.deepEqual(v5.design.characters[id].growth[root],v4.design.characters[id].growth[root]);
 assert.deepEqual(v5.design.characters[id].personal,v4.design.characters[id].personal);
 assert.ok(!base.skillDefinitions.some(s=>Object.values(promotionIds).includes(s.id)));
 const branches=catalog.classes.filter(c=>c.rootId===root&&c.id!==root);
 const totals=branches.map(c=>v5.design.characters[id].growth[c.id].reduce((a,b)=>a+b,0));assert.equal(totals[0],totals[1]);
 for(const branch of branches){
  const changed=promotionBridge.edit(id,saved,{type:"class",id:branch.id});
  const placement={id:"promotion-"+id,characterId:id,side:"ally",level:30,movementClass:promotionBridge.characters[id].movementClass};
  const actual=promotionBridge.spawn(placement,changed);
  assert.deepEqual(changed.growthLedger,saved.growthLedger);
  assert.equal(changed.state.lv,30);
  const advanced=R.open(D.registration(v5.design)).advance(changed,31);
  assert.deepEqual(advanced.growthLedger.expected.map((n,i)=>n-changed.growthLedger.expected[i]),v5.design.characters[id].growth[branch.id]);
  assert.equal(advanced.growthLedger.steps,changed.growthLedger.steps+1);
  assert.deepEqual(actual.skillDefinitions.filter(s=>Object.values(promotionIds).includes(s.id)).map(s=>s.id),[promotionIds[branch.id]]);
  for(const k of rootSkills[id])assert.ok(actual.skillDefinitions.some(s=>s.id===k));
  promoUnits[branch.id]={...actual,id:"promo-"+id,characterId:id,side:"ally",level:30,cell:"1,0",sp:20,maxSp:20,acted:false,moved:false,movedSteps:3};
  const sibling=branches.find(c=>c.id!==branch.id),switched=promotionBridge.edit(id,changed,{type:"class",id:sibling.id});
  assert.deepEqual(promotionBridge.spawn(placement,switched).skillDefinitions.filter(s=>Object.values(promotionIds).includes(s.id)).map(s=>s.id),[promotionIds[sibling.id]]);
  const back=promotionBridge.edit(id,changed,{type:"class",id:root});
  assert.ok(!promotionBridge.spawn(placement,back).skillDefinitions.some(s=>Object.values(promotionIds).includes(s.id)));
 }
}
for(const [cls,timing,reaction,field,value] of [["assault-infantry","before_attack","","guardBreakPt",30],["scout-infantry","self_attacked","evade","evadeAdd",30],["shield-guard","self_attacked","defend","defendReduction",85],["shock-cavalry","before_attack","","damageMultiplier",1.3],["scout-cavalry","before_attack","","armorBreakPercent",25],["mobile-archer","before_attack","","rangeAdd",1]]){
 const a=promoUnits[cls],key=promotionIds[cls];assert.equal(S.plan(a,[key],timing,reaction).modifiers[field],value);
 const d=a.skillDefinitions.find(s=>s.id===key);if(d.conditions.movedMin)assert.throws(()=>S.plan({...a,movedSteps:0},[key],timing,reaction));
}
const ar=A.create({area:{},combat:{}});for(const cls of ["assault-armor","longbow-archer"]){const a={...promoUnits[cls],movedSteps:0};assert.ok(ar.list(a).some(s=>s.id===promotionIds[cls]));assert.equal(ar.list({...a,moved:true,movedSteps:1}).some(s=>s.id===promotionIds[cls]),cls==="assault-armor")}
const cmd=promoUnits["field-commander"],sig=promoUnits["signal-officer"],friend={...mi,id:"friend",cell:"0,0"},foe={...en,id:"foe",cell:"0,1"};
const ps=U.create({distance,canAttack:()=>true}),ac={actor:friend,target:foe,units:[friend,foe,cmd]};
const order=ps.options("attack_order",ac).find(o=>o.skillId==="field_command");assert.ok(order);assert.equal(ps.orderModifiers(order).orderMultiplier,1.3);assert.equal(ps.orderModifiers(order).hitAdd,20);ps.commit("attack_order",ac,order.id);assert.equal(ps.options("attack_order",ac).length,0);
sig.cell="4,0";const dc={actor:foe,target:friend,units:[friend,foe,sig]},def=ps.options("defense_order",dc).find(o=>o.skillId==="signal_command");assert.ok(def);assert.equal(def.effects.incoming_reduction_percent,30);assert.ok(!ps.options("defense_order",{...dc,units:[friend,foe,{...sig,cell:"5,0"}]}).length);
console.log("Promotion v5 PASS: ten exclusive skills, branch switching, equal paired growth budgets, support and area conditions");

const M=require("../../tools/character-graphics-editor/motion-model.js"),W=require("../../tools/battle-presentation-editor/weapon-motion.js"),V=require("../../tools/battle-presentation-editor/motion-integration.js");
const expectedWeapons={mira:"sword",gareth:"axe",lucas:"lance",gina:"bow",felix:"sword"};
let tested=0;
for(const id of Object.keys(rootSkills)){
 const base=spawn(promotionBridge,id,10),root=base.baseClassId;
 const initial={state:base.characterState,growthLedger:base.growthLedger,seed:base.seed,experience:17};
 const policy=promotionBridge.equipmentOptions(id,initial).weaponPolicy;
 const equipped=promotionBridge.edit(id,initial,{type:"weapons",ids:[policy.standardId,policy.standardId+"--light"]});
 const branches=catalog.classes.filter(c=>c.rootId===root&&c.id!==root);
 for(const branch of branches){
  let saved=equipped;const original=JSON.stringify(saved),option=promotionBridge.equipmentOptions(id,saved).classOptions.find(c=>c.id===branch.id),req=option.requirements;
  assert.equal(req.minLevel,10);assert.equal(req.level,10);assert.ok(req.points<=req.available);assert.equal(JSON.stringify(saved),original);
  for(const d of req.stats)for(let i=0;i<d.deficit;i++)saved=promotionBridge.edit(id,saved,{type:"raise",key:d.key});
  assert.equal(promotionBridge.inspectSaved(id,equipped).freePoints-promotionBridge.inspectSaved(id,saved).freePoints,req.points);
  const next=promotionBridge.edit(id,saved,{type:"class",id:branch.id});
  assert.deepEqual(next.state.weapons,equipped.state.weapons);assert.equal(next.experience,17);assert.deepEqual(next.growthLedger,initial.growthLedger);
  const placement={id:"visual-"+id,characterId:id,side:"ally",level:10,movementClass:promotionBridge.characters[id].movementClass};
  const u={...promotionBridge.spawn(placement,next),...placement};
  assert.equal(u.weaponType,expectedWeapons[id]);assert.equal(u.weaponProfiles[1].weaponType,u.weaponType);
  const e={id:"visual-foe",characterId:"enemy",side:"enemy",name:"敵",hp:20,maxHp:20,weaponType:"sword"};
  const scene=V.fromStrike({attacker:u,defender:e,strike:{hit:true,hpAfter:18},range:1});
  assert.equal(scene.motion.sides.ally.classId,branch.id);assert.equal(scene.motion.sides.ally.baseClassId,root);const motionWeapon=id==="lucas"?"spear":expectedWeapons[id];assert.equal(scene.motion.sides.ally.weapon,motionWeapon);
  const makeMotion=(key,cls,source="github")=>{const m=M.blank(id,motionWeapon,"attack",()=>key);m.classId=cls;m.frames=[{id:key+"-frame",source,assetId:source==="pending"?"":key+"-image",ms:120}];return M.normalizeMotion(m)};
  const basic=makeMotion("base-"+id,root),specific=makeMotion("branch-"+id,branch.id),pending=makeMotion("pending-"+id,branch.id,"pending");
  const selection=scene.motion.sides.ally;
  const pick=motions=>W.pick(M.normalize({...M.empty(),motions}),selection.character,selection.weapon,"attack",null,selection.classId,selection.baseClassId).motion?.id;
  assert.equal(pick([basic,specific]),specific.id);assert.equal(pick([basic,pending]),basic.id);assert.equal(pick([]),undefined);
  const restored=promotionBridge.edit(id,next,{type:"class",id:root});assert.deepEqual(restored.state.weapons,equipped.state.weapons);assert.equal(restored.experience,17);
  tested++;
 }
}
assert.equal(tested,10);
console.log("Promotion Lv10 PASS: actual point guidance, fixed primary and secondary weapons, confirmed class appearance and fallback for all ten branches");

 // Verify family reservation identity for distinct variants, including a restored cycle.
const reservation=U.create({distance,canAttack:()=>true}),felixVariants={...fe,sp:20,cell:"1,0"},ctx={actor:foe,target:friend,units:[friend,foe,felixVariants]};
const variants=reservation.options("defense_order",ctx);assert.ok(variants.length>=3);
assert.equal(new Set(variants.map(o=>reservation.cycleKey(o,ctx.units))).size,1);
reservation.commit("defense_order",ctx,variants[0].id);assert.equal(reservation.options("defense_order",ctx).length,0);
const resumedSupport=U.create({distance,canAttack:()=>true});resumedSupport.restore(reservation.checkpoint(),ctx.units);assert.equal(resumedSupport.options("defense_order",ctx).length,0);
 // Compare legal SP combinations with the actual common forecast. Full-SP, no passive/terrain/ZOC, not a chapter difficulty target.
const balance=C.create({distance,terrain:()=>({}),rng:()=>0.5}),results=[];
for(const level of [1,10,20,40]){
 const enemyId="almeria-garrison-infantry";
 const enemy={...promotionBridge.spawn({id:"balance-enemy",characterId:enemyId,side:"enemy",level,movementClass:promotionBridge.characters[enemyId].movementClass}),id:"balance-enemy",characterId:enemyId,side:"enemy",cell:"1,0"};
 for(const id of Object.keys(rootSkills)){
  const raw=spawn(promotionBridge,id,level),actor={...raw,id,characterId:id,side:"ally",cell:"0,0",movedSteps:id==="lucas"?3:0,acted:false,sp:raw.maxSp};
  const target={...enemy,cell:actor.minRange===2?"2,0":"1,0"};
  const normal=balance.forecast(actor,target,"normal");
  const available=S.available(actor,"before_attack");let best={damage:normal.damage,critical:normal.criticalDamage,cost:0,names:[],expected:normal.expectedDamage},legal=0;
  for(let mask=0;mask<2**available.length;mask++){
   const ids=available.filter((s,i)=>mask&(1<<i)).map(s=>s.id);
   if(available.filter((s,i)=>mask&(1<<i)).reduce((n,s)=>n+s.spCost,0)>actor.sp)continue;
   const plan=S.plan(actor,ids,"before_attack"),pred=balance.forecast({...actor,range:actor.range+plan.modifiers.rangeAdd},target,"normal",plan.modifiers);
   assert.ok(plan.cost<=actor.maxSp&&Number.isFinite(pred.damage)&&pred.damage>=1&&pred.hitChance>=0&&pred.hitChance<=1);
   if(pred.expectedDamage>best.expected+1e-8||Math.abs(pred.expectedDamage-best.expected)<1e-8&&plan.cost<best.cost)best={damage:pred.damage,critical:pred.criticalDamage,cost:plan.cost,names:plan.names,expected:pred.expectedDamage};
   legal++;
  }
  assert.ok(legal>0);assert.equal(actor.sp,actor.maxSp);
  const temp={...actor,sp:0};for(let n=0;n<20;n++)S.recover(temp);assert.equal(temp.sp,temp.maxSp);
  results.push({level,id,sp:actor.maxSp,targetHP:target.hp,normal:normal.damage,best:best.damage,crit:best.critical,cost:best.cost,skills:best.names,legal});
 }
}
console.log("SP BALANCE "+JSON.stringify(results));
 // Live enemy turn using real v5 Felix and Mira, with a fixture starting SP to exercise expensive support.
const battlefield=I.sample(json("../terrain-effects/terrain-draft.json"),"allA").stage;
battlefield.designVersion=v5.id;battlefield.events=[];battlefield.defeat.characterId="mira";
const enemyId="almeria-garrison-infantry";
for(const p of battlefield.placements){p.characterId=p.side==="ally"?"mira":enemyId;p.movementClass=promotionBridge.characters[p.characterId].movementClass}
battlefield.placements=battlefield.placements.filter(p=>p.side==="ally"||p.id==="a1");
for(const p of battlefield.placements.filter(p=>p.side==="enemy")){p.level=40;p.enemySkillsEnabled=false}
battlefield.deployment.required=["mira","felix"];
const input=promotionBridge.prepare(battlefield,json("../terrain-effects/terrain-draft.json"),["mira","felix"],{mira:40,felix:40});
const fixtureSpawn=p=>{const u=promotionBridge.spawn(p);return p.side==="ally"?{...u,sp:u.maxSp}:{...u,sp:0,move:1,hp:100,maxHp:100,atk:23,def:35,dex:25}};
let evacuationCount=0;const live=I.create(input,{spawn:fixtureSpawn,combatFactory:C,skillFactory:S,skillCatalog:skills,supportFactory:U,passiveFactory:P,chooseDefense:async info=>{
 const p=info.preview({},null,[]),o=p.defenses.find(s=>s.skillId==="felix_evacuation--felix");
 if(!o)return {selection:p.selection,response:"defend",reactionIds:[]};
 const before=JSON.stringify(live.snapshot()),q=info.preview({defense:o.id},"defend",[]);
 assert.deepEqual(q.options,["evade"]);assert.equal(q.response,"evade");assert.equal(JSON.stringify(live.snapshot()),before);
 const cleared=info.preview({},"defend",[]);assert.ok(cleared.options.includes("defend"));assert.equal(cleared.response,"defend");
 evacuationCount++;return {selection:q.selection,response:q.response,reactionIds:[]}
}});
await live.start([{characterId:"felix",cell:"6,3"}]);
await live.allyAttack("leader-fixed","a1",true,[],{});
await live.enemyTurn();
assert.ok(evacuationCount>0,JSON.stringify(live.snapshot().logs));assert.ok(evacuationCount<=1);
assert.ok(live.snapshot().logs.some(l=>String(l).includes("退避指示")));
const cp=live.checkpoint(),reloaded=I.create(input,{spawn:fixtureSpawn,combatFactory:C,skillFactory:S,skillCatalog:skills,supportFactory:U,passiveFactory:P});await reloaded.restore(cp);assert.deepEqual(reloaded.checkpoint(),cp);
console.log("Battle balance PASS: legal combinations, SP recovery caps, shared cycle reservation, live evacuation reaction and checkpoint");

const v6=library.entries.find(e=>e.id==="chapter-one-roster-v6");
assert.ok(D.check(v6.design));assert.ok(R.check(D.registration(v6.design)).ok);
const kitBridge=B.create({designer:D,registrationRuntime:R,entry:v6,seed:42,weaponTraits:C.weaponTraits,passiveRules:P});
const kitUnits={};
for(const id of Object.keys(rootSkills)){
 const u=spawn(kitBridge,id,40),saved={state:u.characterState,growthLedger:u.growthLedger,seed:u.seed,experience:0},options=kitBridge.equipmentOptions(id,saved);
 assert.equal(options.armorPolicy,"personal-kit");assert.deepEqual(options.slots,["body"]);assert.equal(options.armor.length,3);
 const original=JSON.stringify(saved);
 for(const k of options.armor){
  const next=kitBridge.edit(id,saved,{type:"armor",slot:"body",id:k.id});
  assert.deepEqual(next.state.armor,{body:k.id});assert.deepEqual(next.state.weapons,saved.state.weapons);assert.deepEqual(next.growthLedger,saved.growthLedger);
  const place={id:"kit-"+id,characterId:id,side:"ally",level:40,movementClass:kitBridge.characters[id].movementClass},unit=kitBridge.spawn(place,next);
  assert.equal(unit.armorSetId,k.id);assert.deepEqual(unit.armorEffects,catalog.armorSets.find(a=>a.id===k.id).effects);
  kitUnits[k.id]={...unit,...place,cell:"0,0",sp:20,maxSp:20,acted:false,movedSteps:3,sta:5,maxSta:10};
  for(const cls of catalog.classes.filter(c=>c.rootId===u.baseClassId&&c.id!==u.baseClassId)){
   const changed=kitBridge.edit(id,next,{type:"class",id:cls.id});assert.deepEqual(changed.state.armor,next.state.armor);
   assert.deepEqual(kitBridge.edit(id,changed,{type:"class",id:u.baseClassId}).state.armor,next.state.armor)
  }
 }
 assert.throws(()=>kitBridge.edit(id,saved,{type:"armor",slot:"body",id:"cloth"}));assert.throws(()=>kitBridge.edit(id,saved,{type:"armor",slot:"body",id:""}));assert.throws(()=>kitBridge.edit(id,saved,{type:"armor",slot:"head",id:"helmet"}));
 assert.throws(()=>kitBridge.edit(id,saved,{type:"armor",slot:"body",id:catalog.armorSets.find(a=>a.characterId!==id).id}));assert.equal(JSON.stringify(saved),original);
 const legacy=spawn(promotionBridge,id,40);assert.equal(promotionBridge.equipmentOptions(id,{state:legacy.characterState,growthLedger:legacy.growthLedger,seed:legacy.seed,experience:0}).armorPolicy,null);
}
const k=kitUnits,opponent={...en,id:"enemy-kit",cell:"1,0",side:"enemy",hp:100,maxHp:100,def:20,agi:5,dex:5,sta:10,maxSta:10};
assert.equal(balance.forecast(k.kit_gareth_siege,opponent,"normal").ignoreDefPercent,20);
assert.equal(balance.forecast(opponent,{...k.kit_mira_defense,cell:"0,0"},"normal").guardReduction,10);
assert.equal(balance.forecast(opponent,k.kit_mira_evade,"evade").rawEvade-balance.forecast(opponent,k.kit_mira_standard,"evade").rawEvade,20);
assert.equal(k.kit_lucas_mobile.move,k.kit_lucas_charge.move+1);
assert.equal(C.stamina.cost(k.kit_lucas_endurance),.8);assert.equal(C.stamina.cost({...k.kit_lucas_endurance,weaponTrait:"light"}),.4);assert.equal(C.stamina.cost(k.kit_lucas_endurance,false),1);
assert.ok(balance.forecast(k.kit_lucas_charge,opponent,"normal").damage>=balance.forecast({...k.kit_lucas_charge,movedSteps:0},opponent,"normal").damage);
assert.equal(balance.forecast(k.kit_gina_precision,{...opponent,cell:"2,0"},"normal").rawHit-balance.forecast({...k.kit_gina_precision,armorEffects:{}},{...opponent,cell:"2,0"},"normal").rawHit,10);
const hunt=balance.forecast(k.kit_gina_hunt,{...opponent,cell:"2,0"},"normal");assert.equal(hunt.criticalRate,20);assert.equal(hunt.extraFatigue.onHit,1);
const sukit=U.create({distance,canAttack:()=>true}),target={...k.kit_mira_standard,id:"friend-kit",cell:"1,0"},actor={...opponent,cell:"2,0"},escort={...k.kit_gareth_escort,cell:"0,0"},commander={...k.kit_felix_command,cell:"0,0"},archer={...k.kit_gina_cover,cell:"0,0"};
assert.equal(sukit.options("bodyguard",{actor,target,units:[actor,target,escort]}).find(o=>o.skillId==="bodyguard").cost,2);
assert.equal(sukit.options("defense_order",{actor,target,units:[actor,target,commander]}).find(o=>o.skillId==="defense_order").cost,2);
assert.equal(sukit.options("cover_shot",{actor:target,target:actor,units:[actor,target,archer]}).find(o=>o.skillId==="cover_shot").effects.additional_strike_percent,60);
const tactic={...k.kit_felix_tactic,currentMorale:.85},enemyT={...opponent,currentMorale:.5,ai:{training:.5}};assert.equal(I.tauntPlan(tactic,enemyT,distance).chance,I.tacticChance(75,enemyT));assert.equal(I.falseReportPlan(tactic,enemyT,distance).chance,I.tacticChance(75,enemyT));
const logistic={...k.kit_felix_logistics,cell:"0,0"},fp=P.fatiguePlan(logistic,"felix_resupply--felix","1,0",{units:[logistic,target],distance,stamina:C.stamina,cells:["0,0","1,0"]});assert.equal(fp.amount,5);
console.log("Personal armor kits PASS: 15 selections, ownership, class persistence, legacy, combat and support effects");

const kitSaveApi=require("./campaign-save.js"),kitData=new Map(),kitStorage={getItem:k=>kitData.get(k)??null,setItem:(k,v)=>kitData.set(k,v),removeItem:k=>kitData.delete(k)};
const kitStory={id:"armor-kit-test",designVersion:v6.id,stageIds:[battlefield.id],stageFiles:{[battlefield.id]:"stages/test/one.json"}};
const kitSave=kitSaveApi.create({bridge:kitBridge,storage:kitStorage,slot:"1",story:kitStory});
kitSave.initialize({campaignId:"kit-test",levels:{mira:40,felix:40}});
kitSave.edit("mira",{type:"armor",slot:"body",id:"kit_mira_evade"},0);
kitSave.edit("felix",{type:"armor",slot:"body",id:"kit_felix_logistics"},1);
const kitRaw=kitSave.exportJson(),kitCopy=kitSaveApi.create({bridge:kitBridge,storage:kitStorage,slot:"2",story:kitStory});kitCopy.restoreSlot(kitRaw,null);
assert.deepEqual(kitCopy.read().roster.mira.state.armor,{body:"kit_mira_evade"});assert.deepEqual(kitCopy.read().roster.felix.state.armor,{body:"kit_felix_logistics"});
const forged=JSON.parse(kitRaw);forged.roster.mira.state.armor={body:"kit_gareth_heavy"};assert.throws(()=>kitCopy.previewImport(JSON.stringify(forged)));
const kitStage=JSON.parse(JSON.stringify(battlefield));kitStage.designVersion=v6.id;
const kitRules=json("../terrain-effects/terrain-draft.json"),kitPlan=kitSave.prepare(kitStage,kitRules,["mira","felix"]),kitHost=I.create(kitPlan.input,{spawn:kitPlan.spawn,combatFactory:C,skillFactory:S,skillCatalog:skills,supportFactory:U,passiveFactory:P});
await kitHost.start([{characterId:"felix",cell:"6,3"}]);const kitCP=kitHost.checkpoint();
assert.equal(kitCP.units.find(u=>u.characterId==="mira").armorSetId,"kit_mira_evade");
kitSave.saveSuspend(kitPlan.ticket,kitCP,kitSave.managementSnapshot().raw);
const kitResume=kitSave.prepare(kitStage,kitRules,null,{resume:true}),kitReload=I.create(kitResume.input,{spawn:kitResume.spawn,combatFactory:C,skillFactory:S,skillCatalog:skills,supportFactory:U,passiveFactory:P});
await kitReload.restore(kitResume.checkpoint);assert.deepEqual(kitReload.checkpoint(),kitCP);
console.log("Personal armor campaign PASS: selection, backup, forged owner rejection and live suspend restoration");
