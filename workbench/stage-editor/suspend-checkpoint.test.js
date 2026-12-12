// Run: node workbench/stage-editor/suspend-checkpoint.test.js
"use strict";
const assert=require("node:assert/strict"),I=require("./integration-trial.js"),C=require("./combat-rules.js"),S=require("./support-rules.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
const copy=x=>JSON.parse(JSON.stringify(x));
async function main(){
 const input=I.sample(rules),choices=[{characterId:"partner",cell:"5,1"}];let talks=0;
 const opts={dialogue:async()=>{talks++;return true}};
 const g=I.create(input,opts);await g.start(choices);
 await g.allyAttack("leader-fixed","a1");g.wait("deploy-partner");
 const saved=g.checkpoint(),h=I.create(input,opts);await h.restore(copy(saved));
 assert.deepEqual(h.snapshot(),g.snapshot());assert.deepEqual(h.checkpoint(),saved);assert.equal(talks,1);
 assert.ok(saved.experience.snapshot.units[0].earned>0);
 await g.enemyTurn();await h.enemyTurn();assert.deepEqual(h.checkpoint(),g.checkpoint());assert.equal(talks,1);
 const commonOpts={...opts,combatFactory:C,skillFactory:K,skillCatalog:catalog,supportFactory:S};
 const x=I.create(input,commonOpts);await x.start(choices);
 const start=x.checkpoint(),y=I.create(input,commonOpts);await y.restore(copy(start));
 await x.allyAttack("leader-fixed","a1");await y.allyAttack("leader-fixed","a1");
 assert.deepEqual(x.checkpoint(),y.checkpoint());
 assert.ok(x.snapshot().units.some(u=>u.sta<u.maxSta));
 const moved=x.reachable("deploy-partner").find(k=>k!=="5,1");assert.ok(moved);
 await x.move("deploy-partner",moved);const mid=x.checkpoint(),z=I.create(input,commonOpts);await z.restore(copy(mid));
 assert.deepEqual(z.snapshot(),x.snapshot());assert.deepEqual(z.checkpoint(),mid);
 for(const mutate of [c=>c.version++,c=>c.inputId+="bad",c=>c.serial++,c=>c.units[0].hp=-1,c=>c.units[0].sp=999,c=>c.units[0].sta=-1,c=>c.units[0].cell=c.units.at(-1).cell,c=>c.units[0].maxHp++,c=>c.experience.snapshot.units[0].earned++,c=>c.rngState=-1,c=>c.support=null]){
  const invalid=copy(mid);mutate(invalid);await assert.rejects(()=>I.create(input,commonOpts).restore(invalid));
 }
 const changed=copy(input);changed.stage.title+=" changed";await assert.rejects(()=>I.create(changed,commonOpts).restore(mid));
 assert.throws(()=>I.create(input).checkpoint());await assert.rejects(()=>z.restore(mid));
 const external=I.create(input,{...opts,rng:()=>.5});await external.start(choices);assert.throws(()=>external.checkpoint());
 const bridgeRules=copy(rules);bridgeRules.bindings["trial-wood-bridge"]="bridge";bridgeRules.bridgeMasters={"trial-wood-bridge":{kind:"object",type:"bridge",name:"試験木橋",destruction:{kind:"bridge",repairable:true,image:"fixture"}}};
 const bridgeInput=I.sample(bridgeRules);bridgeInput.characters.partner.terrainClassId="tactician";bridgeInput.levels.partner=5;bridgeInput.stage.map.objects.push({id:"trial-wood-bridge",c:6,r:1,layer:"object"});
 const bridgeGame=I.create(bridgeInput,commonOpts);await bridgeGame.start(choices);assert.ok(bridgeGame.bridgeSkillOptions("deploy-partner").find(o=>o.id==="bridge_destroy").anchors.includes("6,1"));
 await bridgeGame.bridgeAction("deploy-partner","bridge_destroy","6,1");const bridgeSave=bridgeGame.checkpoint(),bridgeResume=I.create(bridgeInput,commonOpts);await bridgeResume.restore(copy(bridgeSave));
 assert.equal(bridgeResume.map.bridgeAt("6,1").state,"destroyed");assert.equal(bridgeResume.map.effect("6,1","infantry").canEnter,false);assert.deepEqual(bridgeResume.checkpoint(),bridgeSave);
 const skill=catalog.find(s=>s.id==="attack_order"),actor={id:"actor",side:"ally",hp:10,cell:"0,0"},target={id:"target",side:"enemy",hp:10,cell:"1,0"},officer={id:"officer",side:"ally",hp:10,sp:10,cell:"0,1",skillDefinitions:[skill]},units=[actor,target,officer];
 const make=()=>S.create({distance:()=>1,canAttack:()=>true}),a=make(),ctx={actor,target,units};const option=a.options("attack_order",ctx)[0];assert.ok(option);
 a.commit("attack_order",ctx,option.id);const b=make();b.restore(copy(a.checkpoint()),units);assert.equal(b.options("attack_order",ctx).length,0);
 b.reset("ally",units);assert.equal(b.options("attack_order",ctx).length,1);assert.throws(()=>b.restore({version:1,used:["bad"]},units));
 const xp=I.createExperience([{id:"a",characterId:"a",side:"ally",level:1}]);xp.credit({eventId:"one",groupId:"g",actorId:"a",kind:"area",amount:50});xp.credit({eventId:"two",groupId:"g",actorId:"a",kind:"area",amount:30});
 const xp2=I.createExperience([{id:"a",characterId:"a",side:"ally",level:1}],{},xp.checkpoint());assert.equal(xp2.credit({eventId:"one",actorId:"a",kind:"area",amount:5}),0);assert.equal(xp2.credit({eventId:"three",groupId:"g",actorId:"a",kind:"area",amount:10}),0);
 console.log("Battle suspend checkpoint regression PASS");
}
main().catch(e=>{console.error(e);process.exitCode=1});
