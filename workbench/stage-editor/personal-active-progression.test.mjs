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
