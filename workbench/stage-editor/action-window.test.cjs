// Pure command eligibility at a tentative cell; no actual unit, SP, or event mutation.
const fs=require("node:fs"),vm=require("node:vm");
const ui=fs.readFileSync(__dirname+"/integration-preview.js","utf8");
const choice=vm.runInNewContext(ui.slice(ui.indexOf("function skillUnavailableReason"),ui.indexOf("function clearMoveSkills"))+";mapSkillChoices");
const targetCells=vm.runInNewContext(ui.slice(ui.indexOf("function mapSkillTargetCells"),ui.indexOf("function selectMapSkillTarget"))+";mapSkillTargetCells",{moveSkillActor:{id:"a",cell:"2,2"}});
const assert=require("node:assert/strict"),I=require("./integration-trial.js"),rules=require("../terrain-effects/terrain-draft.json"),C=require("./combat-rules.js"),S=require("./skill-rules.js"),A=require("./area-battle.js"),G=require("./area-rules.js"),skillCatalog=require("../../tools/character-skills/catalog.json").skills;
const shortLines=vm.runInNewContext(ui.slice(ui.indexOf("function skillDetailLines"),ui.indexOf("function possessedSkills"))+ui.slice(ui.indexOf("function mapSkillShortLines"),ui.indexOf("function renderMapSkillList"))+";mapSkillShortLines");
(async()=>{
 const charge=skillCatalog.find(s=>s.id==="cavalry_charge");
 assert.equal(charge.spCost,5);assert.ok(require("../../tools/character-build-v2/design-library.json").entries.every(e=>e.design.skills.cavalry_charge.cost===5));
 const brief=shortLines({definition:charge});assert.equal(brief.length,2);assert.match(brief[0],/1\.4〜1\.8倍（最低＋6）/);assert.match(brief[1],/3マス/);
 const rider={hp:20,sp:4,maxSp:10,moved:true,movedSteps:3,acted:false,skillDefinitions:[charge]};
 assert.equal(S.available(rider,"before_attack").length,0);rider.sp=5;assert.equal(S.available(rider,"before_attack").length,1);
 const chargePlan=S.plan(rider,[charge.id],"before_attack");assert.equal(chargePlan.cost,5);assert.equal(chargePlan.modifiers.powerMultiplier,1.4);S.spend(rider,chargePlan);assert.equal(rider.sp,0);
 // A pre-SP5 checkpoint is still accepted with its exact prior catalog fingerprint.
 const oldCatalog=skillCatalog.map(s=>s.id==="cavalry_charge"?{...s,spCost:4}:s),oldOpt={combatFactory:C,skillFactory:S,skillCatalog:oldCatalog},newOpt={...oldOpt,skillCatalog};
 const oldGame=I.create(I.sample(rules),oldOpt);await oldGame.start([{characterId:"partner",cell:"6,1"}]);const oldCheckpoint=oldGame.checkpoint(),newGame=I.create(I.sample(rules),newOpt);await newGame.restore(oldCheckpoint);assert.deepEqual(newGame.snapshot(),oldGame.snapshot());
 const game=I.create(I.sample(rules),{combatFactory:C,skillFactory:S,skillCatalog,areaFactory:A,areaGeometry:G,areaDefinitions:{leader:[A.candidates()[0]]},zocEnabled:true});
 await game.start([{characterId:"partner",cell:"6,1"}]);const before=game.snapshot(),id="leader-fixed";
 const far=game.moveActionOptions(id,"5,3"),near=game.moveActionOptions(id,"4,1");
 assert.deepEqual(game.previewMove(id,"5,3").targets,[]);assert.equal(far.attack.find(s=>s.id==="power_strike").disabled,true);assert.deepEqual(far.area[0].anchors,[]);assert.deepEqual(far.move,[]);
 assert.deepEqual(game.previewMove(id,"4,1").targets,["a1"]);assert.equal(near.attack.find(s=>s.id==="power_strike").disabled,false);assert.ok(near.area[0].anchors.length>0);
 for(const anchor of near.area[0].anchors)assert.ok(game.previewMoveAction(id,"4,1",[],{kind:"area",id:near.area[0].id,target:anchor}).targets.length>0);
 const choices=choice(far,"skill");assert.ok(choices.some(o=>o.id==="power_strike"&&o.disabled));
 assert.equal(far.actor.moved,true);assert.equal(far.actor.cell,"5,3");
 const d={kind:"active",id:"heal",name:"回復",spCost:3,timing:"own_action"},m={kind:"active",id:"charge",name:"突撃",spCost:1,timing:"before_attack",conditions:{movedMin:3}},r={kind:"active",id:"guard",name:"守護",spCost:1,timing:"ally_attacked_before_reaction"};
 const unavailable=choice({sp:1,actor:{movedSteps:1,skillDefinitions:[d,m,r]}},"skill");
 assert.ok(unavailable.every(o=>o.disabled));assert.match(unavailable[0].reason,/SP不足/);assert.match(unavailable[1].reason,/3マス/);assert.match(unavailable[2].reason,/反応選択/);
 const grouped=choice({sp:5,actor:{skillDefinitions:[d]},recovery:[{kind:"skill",id:"heal",name:"回復",cost:3,targetId:"a"},{kind:"skill",id:"heal",name:"回復",cost:3,targetId:"b"}]},"skill");
 assert.equal(grouped.length,1);assert.equal(JSON.stringify(grouped[0].targets),'["a","b"]');
 assert.equal(JSON.stringify(targetCells(grouped[0],{units:[{id:"a",cell:"1,1"},{id:"b",cell:"3,3"}]})),'["2,2","3,3"]');
 assert.ok(!ui.includes("mapSkillAnchor"));assert.match(ui,/if\(target==null\).*setAttackConfirmButton\("mapSkillConfirm",false\)/);assert.match(ui,/if\(!before\|\|!attackConfirmationReady\(\)\)return/);
 assert.deepEqual(game.snapshot(),before);
 await game.move(id,"5,3");game.wait(id);const actor=game.snapshot().units.find(x=>x.id===id);assert.equal(actor.cell,"5,3");assert.equal(actor.acted,true);assert.equal(actor.sp,before.units.find(x=>x.id===id).sp);
 console.log("PASS projected target/SP eligibility, area anchors, immutability, wait commits once");
})().catch(e=>{console.error(e);process.exitCode=1});
