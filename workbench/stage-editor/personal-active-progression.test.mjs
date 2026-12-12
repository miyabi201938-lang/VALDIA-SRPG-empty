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
