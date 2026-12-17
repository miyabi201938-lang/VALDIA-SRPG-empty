// Pure command eligibility at a tentative cell; no actual unit, SP, or event mutation.
const assert=require("node:assert/strict"),I=require("./integration-trial.js"),rules=require("../terrain-effects/terrain-draft.json"),C=require("./combat-rules.js"),S=require("./skill-rules.js"),A=require("./area-battle.js"),G=require("./area-rules.js"),skillCatalog=require("../../tools/character-skills/catalog.json").skills;
(async()=>{
 const game=I.create(I.sample(rules),{combatFactory:C,skillFactory:S,skillCatalog,areaFactory:A,areaGeometry:G,areaDefinitions:{leader:[A.candidates()[0]]},zocEnabled:true});
 await game.start([{characterId:"partner",cell:"6,1"}]);const before=game.snapshot(),id="leader-fixed";
 const far=game.moveActionOptions(id,"5,3"),near=game.moveActionOptions(id,"4,1");
 assert.deepEqual(game.previewMove(id,"5,3").targets,[]);assert.equal(far.attack.find(s=>s.id==="power_strike").disabled,true);assert.deepEqual(far.area[0].anchors,[]);assert.deepEqual(far.move,[]);
 assert.deepEqual(game.previewMove(id,"4,1").targets,["a1"]);assert.equal(near.attack.find(s=>s.id==="power_strike").disabled,false);assert.ok(near.area[0].anchors.length>0);
 for(const anchor of near.area[0].anchors)assert.ok(game.previewMoveAction(id,"4,1",[],{kind:"area",id:near.area[0].id,target:anchor}).targets.length>0);
 assert.deepEqual(game.snapshot(),before);
 await game.move(id,"5,3");game.wait(id);const actor=game.snapshot().units.find(x=>x.id===id);assert.equal(actor.cell,"5,3");assert.equal(actor.acted,true);assert.equal(actor.sp,before.units.find(x=>x.id===id).sp);
 console.log("PASS projected target/SP eligibility, area anchors, immutability, wait commits once");
})().catch(e=>{console.error(e);process.exitCode=1});
