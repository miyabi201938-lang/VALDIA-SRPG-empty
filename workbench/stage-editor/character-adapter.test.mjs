// Node.js 22+; run from repository: node workbench/stage-editor/character-adapter.test.mjs
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {engine} from "../../tools/character-build-v2/model.js";
import {growthRules} from "../../tools/character-build-v2/growth-rules.js";
import {designer} from "../../tools/character-build-v2/designer.js";
import {registrationRuntime} from "../../tools/character-build-v2/registration-runtime.js";
const require=createRequire(import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const B=require("./character-adapter.js"),I=require("./integration-trial.js"),C=json("../../tools/class-equipment/catalog.json"),skills=json("../../tools/character-skills/catalog.json").skills,G=growthRules(),D=designer(C,skills,engine,G),R=registrationRuntime(C,skills,engine,G),entry=json("../../tools/character-build-v2/design-library.json").entries.find(e=>e.id==="initial-five-v1"),rules=json("../terrain-effects/terrain-draft.json");
const checks=[],ck=(x,n)=>{if(!x)throw Error(n);checks.push(n)},bad=(f,n)=>{let fail=false;try{f()}catch{fail=true}ck(fail,n)};
const orig=JSON.stringify(entry),design=D.addCharacter(entry.design,"trial-enemy","試験敵","mobile-infantry","enemy"),bridge=B.create({designer:D,registrationRuntime:R,entry:{...entry,design},seed:42}),p={id:"test-a",characterId:"mira",side:"ally",level:5,movementClass:"infantry"};
const a=bridge.spawn(p),a2=bridge.spawn(p);ck(JSON.stringify(a)===JSON.stringify(a2),"deterministic generation");ck(a.characterState.lv===5&&a.growthLedger.steps===4,"growth retained");ck(a.seed!==bridge.spawn({...p,id:"test-b"}).seed,"per placement seed");ck(a.weaponId==="iron_sword"&&a.minRange===1&&a.range===1,"weapon range");const archer=bridge.spawn({...p,id:"archer",characterId:"gina"});ck(archer.minRange>=2&&archer.range>=archer.minRange,"bow minimum range");bad(()=>bridge.spawn({...p,movementClass:"heavy"}),"class mismatch");ck(JSON.stringify(entry)===orig,"shared design unchanged");
const stage=I.sample(rules,"allA").stage,ids={leader:"mira",partner:"gareth",soldier:"trial-enemy",reserve:"trial-enemy"};stage.designVersion=entry.id;for(const u of stage.placements){u.characterId=ids[u.characterId];u.movementClass=bridge.characters[u.characterId].movementClass}stage.deployment.required=["mira","gareth"];stage.defeat.characterId="mira";stage.events[0].trigger.first="mira";stage.events[0].trigger.second="trial-enemy";
const enemy=stage.placements.find(p=>p.side==="enemy");
const usual=bridge.spawn(enemy),restricted=bridge.spawn({...enemy,enemySkillsEnabled:false});
ck(usual.skillDefinitions.length>0&&restricted.skillDefinitions.length===0,"per-enemy skill restriction");
ck(usual.hp===restricted.hp&&usual.atk===restricted.atk&&usual.def===restricted.def&&usual.sp===restricted.sp,"restriction preserves stats");
const limitedStage=JSON.parse(JSON.stringify(stage));limitedStage.placements.find(p=>p.id===enemy.id).enemySkillsEnabled=false;
const limited=bridge.prepare(limitedStage,rules,["mira","gareth"],{mira:5,gareth:3});
ck(limited.stage.placements.find(p=>p.id===enemy.id).enemySkillsEnabled===false,"restriction preserved in prepared stage");
bad(()=>bridge.prepare({...stage,placements:stage.placements.map(p=>p.side==="ally"?{...p,enemySkillsEnabled:false}:p)},rules,["mira","gareth"],{mira:5,gareth:3}),"ally restriction rejected");
bad(()=>bridge.prepare({...stage,placements:stage.placements.map(p=>p.id===enemy.id?{...p,enemySkillsEnabled:"false"}:p)},rules,["mira","gareth"],{mira:5,gareth:3}),"invalid restriction rejected");
const input=bridge.prepare(stage,rules,["mira","gareth"],{mira:5,gareth:3});ck(input.stage.placements[0].level===5,"current fixed ally level");bad(()=>bridge.prepare({...stage,designVersion:"other"},rules,["mira","gareth"],{mira:5,gareth:3}),"design version mismatch");const game=I.create(input,{spawn:bridge.spawn});await game.start([{characterId:"gareth",cell:"5,1"}]);const snap=game.snapshot();ck(snap.units.find(u=>u.id==="leader-fixed").characterState.lv===5,"generated leader in trial");ck(snap.units.find(u=>u.characterId==="gareth").characterState.lv===3,"generated free ally in trial");ck(snap.units.filter(u=>u.characterId==="trial-enemy").length===3,"shared enemy multiple instances");await game.allyAttack("leader-fixed","a1",true);ck(game.snapshot().alerted,"generated units trigger ambush");await game.enemyTurn();ck(game.snapshot().round===2||game.snapshot().phase==="ended","generated units enemy turn");console.log(checks.length+" PASS",checks);

const P=require("./passive-rules.js"),Combat=require("./combat-rules.js"),Skills=require("./skill-rules.js");
const withPassive=B.create({designer:D,registrationRuntime:R,entry:{...entry,design},seed:42,passiveRules:P});
for(const [id,passive] of Object.entries({mira:"skirmish",gareth:"ironwall",lucas:"charge",gina:"snipe",felix:"command"})){
 const u=withPassive.spawn({id:"starter-"+id,characterId:id,side:"ally",level:1,movementClass:withPassive.characters[id].movementClass});
 ck(u.characterState.owned[passive]===0&&u.freePoints===0&&P.active(u.passiveBuild).includes(passive),"free Lv1 starter "+id);
 const saved={state:u.characterState,growthLedger:u.growthLedger,seed:u.seed,experience:0};
 const reset=withPassive.edit(id,saved,{type:"reset"});ck(reset.state.owned[passive]===0,"reset retains "+id);
 const old={...u.characterState,owned:{}};ck(P.active(P.fromCharacter(old)).includes(passive),"legacy grant "+id);
 const forged={...u.passiveBuild,owned:{precision:0}};ck(!P.inspect(forged).ok,"arbitrary free skill rejected "+id)
}
async function checkCharge(stepsWanted,expected){
 const input=I.sample(rules,"allA");input.stage.events=[];if(stepsWanted>0)input.stage.placements.find(u=>u.id==="a1").cell=stepsWanted===2?"7,3":"7,0";input.stage.placements[0].movementClass="cavalry";input.characters.leader.movementClass="cavalry";input.characters.leader.move=8;input.stage.placements[0].level=10;
 const build=P.fromCharacter({id:"lucas",classId:"cavalry",lv:10,alloc:[0,0,0,0,0],owned:{charge:0}});
 const events=[],g=I.create(input,{combatFactory:Combat,skillFactory:Skills,skillCatalog:skills,passiveFactory:P,passiveLoadouts:{leader:build},onConfirmedStrike:e=>events.push(e),rng:()=>.5});
 await g.start([{characterId:"partner",cell:"6,1"}]);const id="leader-fixed";
 if(stepsWanted>0){
  const candidates=g.reachable(id).filter(k=>k!==g.snapshot().units.find(u=>u.id===id).cell);
  const k=candidates.find(k=>{try{return g.moveActionOptions(id,k).actor.movedSteps===stepsWanted&&g.previewMove(id,k).targets.length>0}catch{return false}});
  ck(!!k,"legal "+stepsWanted+"-step approach");await g.move(id,k)
 }
 const target=g.targets(id)[0];ck(!!target,"attack target available");
 await g.allyAttack(id,target,true);const first=events.find(e=>e.attacker.id===id&&e.kind==="");
 ck(!!first&&(first.approach==="charge")===expected,"ordinary attack approach "+stepsWanted);
 ck(events.filter(e=>e.kind!=="").every(e=>e.approach!=="charge"),"no charge counter/follow-up")
}
await checkCharge(0,false);await checkCharge(2,false);await checkCharge(3,true);
console.log("PASS starter passives and actual movement charge presentation");

const oldSpawn=placement=>{
 if(placement.side!=="ally")return withPassive.spawn(placement);
 const generated=withPassive.spawn(placement),state={...generated.characterState,owned:{}};
 return withPassive.spawn(placement,{state,growthLedger:generated.growthLedger,seed:generated.seed,experience:0})
};
const oldInput=withPassive.prepare(stage,rules,["mira","gareth"],{mira:5,gareth:3});
const opt={spawn:oldSpawn,combatFactory:Combat,passiveFactory:P};
const original=I.create(oldInput,opt);await original.start([{characterId:"gareth",cell:"5,1"}]);
const legacyCheckpoint=original.checkpoint();
for(const u of legacyCheckpoint.units.filter(u=>u.side==="ally")){
 delete u.passiveBuild.characterId;u.passiveBuild.owned={};u.passiveIds=[]
}
const restored=I.create(oldInput,opt);await restored.restore(legacyCheckpoint);
ck(restored.snapshot().units.find(u=>u.characterId==="mira").passiveIds.includes("skirmish"),"old suspended battle upgrades starter only");
console.log("PASS legacy checkpoint starter upgrade");
