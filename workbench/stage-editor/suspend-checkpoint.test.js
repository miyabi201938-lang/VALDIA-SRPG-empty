// Run: node workbench/stage-editor/suspend-checkpoint.test.js
"use strict";
const assert=require("node:assert/strict"),I=require("./integration-trial.js"),C=require("./combat-rules.js"),S=require("./support-rules.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
const copy=x=>JSON.parse(JSON.stringify(x));
async function testDoubleAction(){
 const input=I.sample(rules,"allA");input.characters.leader.agi=I.doubleActionAgi;input.characters.leader.hp=300;input.characters.soldier.hp=300;input.characters.reserve.hp=300;input.characters.soldier.agi=I.doubleActionAgi;input.characters.reserve.agi=I.doubleActionAgi-1;
 const options={combatFactory:C,skillFactory:K,skillCatalog:catalog},choices=[{characterId:"partner",cell:"5,1"}],events=[];
 const g=I.create(input,{...options,onConfirmedStrike:e=>events.push(e)});await g.start(choices);
 const id="leader-fixed",actor=()=>g.snapshot().units.find(u=>u.id===id);
 assert.equal(I.actionLimit(actor()),2);assert.equal(actor().sp,3);
 await g.allyAttack(id,"a1",true,["power_strike"]);
 assert.equal(actor().acted,false);assert.equal(actor().secondActionUsed,true);assert.equal(actor().sp,0);assert.ok(actor().sta<actor().maxSta);
 assert.ok(g.reachable(id).some(k=>k!==actor().cell));
 const checkpoint=g.checkpoint(),restored=I.create(input,options);await restored.restore(copy(checkpoint));assert.deepEqual(restored.checkpoint(),checkpoint);
 const wrong=copy(checkpoint);wrong.units.find(u=>u.characterId==="partner").secondActionUsed=true;await assert.rejects(()=>I.create(input,options).restore(wrong),/二回行動/);
 await g.allyAttack(id,"a1",true);assert.equal(actor().acted,true);assert.throws(()=>g.wait(id),/待機不可/);assert.throws(()=>g.allyAttack(id,"a1",true),/攻撃不可/);
 restored.wait(id);assert.equal(restored.snapshot().units.find(u=>u.id===id).acted,true);
 await g.enemyTurn();assert.equal(g.snapshot().phase,"ally");assert.equal(actor().secondActionUsed,undefined);assert.equal(actor().acted,false);
 const foes=g.snapshot().units.filter(u=>u.characterId==="soldier"&&u.hp>0);assert.ok(foes.some(u=>u.secondActionUsed===true&&u.acted));assert.ok(g.snapshot().units.filter(u=>u.characterId==="reserve").every(u=>!u.secondActionUsed));
 assert.ok(events.filter(e=>e.attacker.id==="a1"&&e.kind==="").length===2,"high speed NPC replans and attacks twice");
 // Canto runs before the extra action, and cannot grant a third action.
 const P=require("./passive-rules.js"),cantoInput=copy(input);cantoInput.stage.placements[0].level=30;
 const learned=P.change(P.initial("mobile-infantry",30),{type:"learn",id:"canto"});assert.ok(learned.ok);
 const cg=I.create(cantoInput,{...options,passiveFactory:P,passiveLoadouts:{leader:learned.state}});await cg.start(choices);
 await cg.allyAttack(id,"a1",true);let u=cg.snapshot().units.find(u=>u.id===id);assert.ok(u.acted&&u.cantoPending&&!u.secondActionUsed);
 const sta=u.sta;cg.wait(id);u=cg.snapshot().units.find(u=>u.id===id);assert.equal(u.acted,false);assert.equal(u.sta,sta);assert.equal(u.secondActionUsed,true);
 await cg.allyAttack(id,"a1",true);cg.wait(id);assert.equal(cg.snapshot().units.find(u=>u.id===id).acted,true);
 console.log("Double action PASS: AGI boundary, SP/STA, move reset, resume, NPC twice, no third, canto");
}
async function main(){
 await testDoubleAction();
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
 // Dynamic objectives: dialogue and movement finish before the previous goal is evaluated.
 const dynamic=I.sample(rules,"allA");dynamic.stage.zones=[{id:"turnpoint",name:"転進地点",cells:["6,2"]}];dynamic.stage.victory={type:"reachCell",side:"ally",cell:"6,2",characterId:"partner"};
 dynamic.stage.events=[{id:"retreat",name:"転進命令",once:true,trigger:{type:"enterZone",side:"ally",zoneId:"turnpoint"},actions:[{type:"dialogue",path:"stages/demo/retreat.json"},{type:"changeGoals",victory:{type:"surviveRounds",round:2,from:"event"}}]}];
 const deployment=[{characterId:"partner",cell:"6,1"}];let unblock,spoken=0;const dOpts={dialogue:()=>{spoken++;return new Promise(resolve=>{unblock=resolve})}},dg=I.create(dynamic,dOpts);await dg.start(deployment);
 await dg.enemyTurn();const before=dg.checkpoint();assert.deepEqual(before.goalHistory,[]);const beforeResume=I.create(dynamic,dOpts);await beforeResume.restore(copy(before));assert.deepEqual(beforeResume.snapshot(),dg.snapshot());assert.equal(spoken,0);
 dg.previewMove("deploy-partner","6,2");assert.equal(spoken,0);assert.deepEqual(dg.checkpoint(),before);
 const moving=dg.move("deploy-partner","6,2");assert.equal(spoken,1);assert.equal(dg.snapshot().busy,true);assert.equal(dg.snapshot().goals.victory.type,"reachCell");assert.throws(()=>dg.checkpoint());await assert.rejects(()=>dg.enemyTurn());unblock(true);await moving;
 const state=dg.snapshot();assert.equal(state.result,null);assert.deepEqual(state.goals.victory,{type:"surviveRounds",round:3});assert.deepEqual(state.goals.defeat,dynamic.stage.defeat);assert.deepEqual(dg.stage.victory,dynamic.stage.victory);
 const changeSave=dg.checkpoint(),dr=I.create(dynamic,dOpts);await dr.restore(copy(changeSave));assert.equal(spoken,1);assert.deepEqual(dr.snapshot(),state);assert.deepEqual(dr.checkpoint(),changeSave);
 for(const mutate of [c=>delete c.goalHistory,c=>c.goalHistory=[],c=>c.goalHistory[0].token="n-999/retreat/1",c=>c.goalHistory[0].completedRounds=99,c=>c.goalHistory.push(c.goalHistory[0])]){const invalid=copy(changeSave);mutate(invalid);await assert.rejects(()=>I.create(dynamic,dOpts).restore(invalid))}
 await dr.enemyTurn();assert.equal(dr.snapshot().result,null);await dr.enemyTurn();assert.equal(dr.snapshot().result,"victory");assert.equal(dr.snapshot().completedRounds,3);
 const lethal=I.sample(rules,"allA");lethal.stage.placements=lethal.stage.placements.filter(p=>p.side==="ally"||p.id==="a1");lethal.characters.soldier.hp=1;lethal.characters.leader.atk=100;
 lethal.stage.events=[{id:"last-enemy",name:"新指令",once:true,trigger:{type:"defeated",characterId:"soldier"},actions:[{type:"changeGoals",victory:{type:"surviveRounds",round:2}}]}];
 let rendered=0;const lg=I.create(lethal,{combatFactory:C,rng:()=>.5,onConfirmedExchange:async e=>{rendered+=e.length}});await lg.start([{characterId:"partner",cell:"6,1"}]);await lg.allyAttack("leader-fixed","a1");assert.equal(lg.snapshot().units.find(u=>u.id==="a1").hp,0);assert.equal(lg.snapshot().result,null);assert.equal(lg.snapshot().goals.victory.type,"surviveRounds");assert.ok(rendered>0);
 await lg.enemyTurn();await lg.enemyTurn();assert.equal(lg.snapshot().result,"victory");
 const M=require("./model.js");for(const mutate of [s=>s.events[0].once=false,s=>s.events[0].trigger={type:"victory"},s=>s.events[0].actions[1]={type:"changeGoals"},s=>s.events[0].actions[1].victory={type:"reachZone",side:"ally",zoneId:"missing"},s=>s.victory={type:"surviveRounds",round:2,from:"event"}]){const invalid=copy(dynamic.stage);mutate(invalid);assert.throws(()=>M.open(invalid,dynamic.rules,dynamic.characters))}
 console.log("Dynamic objectives PASS: confirmed event ordering, relative rounds, old defeat retained, final-enemy event, checkpoint and forged history rejection");

 // Enemy reinforcement C: hidden before trigger, mandatory victory gate, blocked-cell retry and restore.
 const waveInput=I.sample(rules,"allA");waveInput.stage.placements=waveInput.stage.placements.filter(p=>p.side==="ally"||p.id==="a1");waveInput.characters.soldier.hp=1;waveInput.characters.leader.atk=100;
 waveInput.stage.groups.push({id:"B",name:"増援部隊",start:{mode:"all",conditions:[{type:"immediate"}]},mission:{profile:"wait"}});
 const waveUnit={id:"wave-b1",characterId:"reserve",side:"enemy",level:3,movementClass:"infantry",group:"B",cells:["6,1"],medicineCount:1};
 waveInput.stage.events=[{id:"wave",name:"敵増援",once:true,trigger:{type:"round",round:2},actions:[{type:"reinforcement",required:true,retryRounds:2,units:[waveUnit]}]}];
 const waveChoices=[{characterId:"partner",cell:"6,1"}],wg=I.create(waveInput);await wg.start(waveChoices);
 assert.equal(wg.snapshot().units.length,3);assert.ok(!wg.snapshot().units.some(u=>u.id===waveUnit.id));const preWave=wg.checkpoint(),wr=I.create(waveInput);await wr.restore(copy(preWave));assert.deepEqual(wr.checkpoint(),preWave);
 await wg.allyAttack("leader-fixed","a1");assert.equal(wg.snapshot().units.find(u=>u.id==="a1").hp,0);assert.equal(wg.snapshot().result,null);
 await wg.enemyTurn();assert.equal(wg.snapshot().round,2);assert.ok(!wg.snapshot().units.some(u=>u.id===waveUnit.id));const blocked=wg.checkpoint(),wb=I.create(waveInput);await wb.restore(copy(blocked));assert.deepEqual(wb.checkpoint(),blocked);
 await wg.move("deploy-partner","7,1");await wg.enemyTurn();const appeared=wg.snapshot().units.find(u=>u.id===waveUnit.id);assert.ok(appeared);assert.equal(appeared.cell,"6,1");assert.equal(appeared.level,3);assert.equal(appeared.items.medicine,1);assert.equal(appeared.acted,true);assert.equal(wg.snapshot().result,null);
 const waveSave=wg.checkpoint(),wa=I.create(waveInput);await wa.restore(copy(waveSave));assert.deepEqual(wa.snapshot(),wg.snapshot());assert.deepEqual(wa.checkpoint(),waveSave);
 for(const mutate of [c=>delete c.reinforcements,c=>c.reinforcements.activated=[],c=>c.reinforcements.spawned[0].cell="0,0",c=>c.reinforcements.spawned[0].id="a1",c=>c.reinforcements.spawned.push(c.reinforcements.spawned[0])]){const invalid=copy(waveSave);mutate(invalid);await assert.rejects(()=>I.create(waveInput).restore(invalid))}
 await wg.enemyTurn();await wa.enemyTurn();assert.deepEqual(wa.checkpoint(),wg.checkpoint());assert.equal(wg.snapshot().units.filter(u=>u.id===waveUnit.id).length,1);
 const optional=copy(waveInput);optional.stage.events[0].actions[0].required=false;const og=I.create(optional);await og.start(waveChoices);await og.allyAttack("leader-fixed","a1");assert.equal(og.snapshot().result,"victory");
 const expiry=copy(waveInput);expiry.stage.events[0].actions[0].retryRounds=1;const eg=I.create(expiry);await eg.start(waveChoices);await eg.allyAttack("leader-fixed","a1");await eg.enemyTurn();assert.equal(eg.snapshot().result,null);await eg.enemyTurn();assert.equal(eg.snapshot().result,"victory");assert.ok(!eg.snapshot().units.some(u=>u.id===waveUnit.id));
 const alternate=copy(waveInput);alternate.stage.events[0].actions[0].units[0].cells.push("7,1");const ag=I.create(alternate);await ag.start(waveChoices);await ag.allyAttack("leader-fixed","a1");await ag.enemyTurn();assert.equal(ag.snapshot().units.find(u=>u.id===waveUnit.id).cell,"7,1");
 for(const mutate of [s=>s.events[0].actions[0].units[0].id="a1",s=>s.events[0].actions[0].units[0].side="ally",s=>s.events[0].actions[0].units[0].cells=["3,0"],s=>s.events[0].trigger={type:"defeated",characterId:"soldier"},s=>s.events[0].once=false]){const invalid=copy(waveInput.stage);mutate(invalid);assert.throws(()=>M.open(invalid,rules,waveInput.characters))}
 const commonWave=copy(waveInput);commonWave.stage.events[0].actions[0].units[0].cells=["4,2"];commonWave.characters.leader.dex=50;commonWave.characters.reserve.hp=5;commonWave.stage.groups.find(g=>g.id==="B").mission.profile="assault";
 const cg=I.create(commonWave,{...commonOpts,rng:()=>.5});await cg.start(waveChoices);await cg.allyAttack("leader-fixed","a1");await cg.enemyTurn();assert.equal(cg.snapshot().units.find(u=>u.id===waveUnit.id).hp,5);await cg.allyAttack("leader-fixed",waveUnit.id);assert.equal(cg.snapshot().result,"victory");assert.ok(cg.snapshot().experience.events.some(e=>e.targetId===waveUnit.id&&e.amount>0));
 const aiWave=I.create(commonWave,{...commonOpts,rng:()=>.5});await aiWave.start(waveChoices);await aiWave.allyAttack("leader-fixed","a1");await aiWave.enemyTurn();assert.ok(aiWave.snapshot().squads.B.active);await aiWave.enemyTurn();assert.ok(aiWave.snapshot().units.find(u=>u.id===waveUnit.id).acted);
 console.log("Enemy reinforcement PASS: required/optional, hidden placement, fallback, retries, expiry, AI and checkpoint");
 // D: conversation, enemy wave and new objective execute in one notification.
 const linked=copy(dynamic);linked.stage.groups.push({id:"B",name:"増援",start:{mode:"all",conditions:[{type:"immediate"}]},mission:{profile:"wait"}});
 const linkedUnit={...waveUnit,id:"linked-b1",cells:["0,0"]};
 linked.stage.events[0].actions.splice(1,0,{type:"reinforcement",required:false,retryRounds:0,units:[linkedUnit]});
 let linkedRelease,linkedTalks=0;const linkedOpts={dialogue:()=>{linkedTalks++;return new Promise(resolve=>{linkedRelease=resolve})}};
 const linkedGame=I.create(linked,linkedOpts);await linkedGame.start(deployment);await linkedGame.enemyTurn();
 linkedGame.previewMove("deploy-partner","6,2");assert.equal(linkedTalks,0);
 const linkedMove=linkedGame.move("deploy-partner","6,2");assert.equal(linkedTalks,1);assert.equal(linkedGame.snapshot().busy,true);assert.ok(!linkedGame.snapshot().units.some(u=>u.id===linkedUnit.id));assert.equal(linkedGame.snapshot().goals.victory.type,"reachCell");assert.throws(()=>linkedGame.checkpoint());await assert.rejects(()=>linkedGame.enemyTurn());linkedRelease(true);await linkedMove;
 const linkedState=linkedGame.snapshot();assert.equal(linkedState.result,null);assert.ok(linkedState.units.some(u=>u.id===linkedUnit.id));assert.equal(linkedState.goals.victory.type,"surviveRounds");assert.deepEqual(linkedState.goals.defeat,linked.stage.defeat);
 const spawnLog=linkedState.logs.findIndex(l=>l.includes("敵増援出現")),goalLog=linkedState.logs.findIndex(l=>l.includes("作戦目標変更"));assert.ok(spawnLog>=0&&goalLog>spawnLog);
 const linkedSave=linkedGame.checkpoint(),linkedRestore=I.create(linked,linkedOpts);await linkedRestore.restore(copy(linkedSave));assert.equal(linkedTalks,1);assert.deepEqual(linkedRestore.checkpoint(),linkedSave);
 await linkedRestore.enemyTurn();assert.equal(linkedRestore.snapshot().result,null);await linkedRestore.enemyTurn();assert.equal(linkedRestore.snapshot().result,"victory");
 console.log("Linked event D PASS: dialogue lock, reinforcement before objective, no early victory, restore, defense deadline");
 // F: defense deadline converts into an evacuation/retreat objective on round two.
 const retreat=copy(linked);retreat.stage.victory={type:"surviveRounds",round:1};retreat.stage.events[0].trigger={type:"round",round:2};retreat.stage.events[0].actions[2]={type:"changeGoals",victory:{type:"reachCell",side:"ally",cell:"6,2",characterId:"partner"}};
 let retreatTalks=0;const retreatOpts={dialogue:async()=>{retreatTalks++;return true}};
 const retreatGame=I.create(retreat,retreatOpts);await retreatGame.start(deployment);assert.equal(retreatTalks,0);
 await retreatGame.enemyTurn();assert.equal(retreatTalks,1);assert.equal(retreatGame.snapshot().result,null);assert.equal(retreatGame.snapshot().goals.victory.type,"reachCell");assert.ok(retreatGame.snapshot().units.some(u=>u.id===linkedUnit.id));
 const retreatSave=retreatGame.checkpoint(),retreatRestore=I.create(retreat,retreatOpts);await retreatRestore.restore(copy(retreatSave));assert.equal(retreatTalks,1);assert.deepEqual(retreatRestore.checkpoint(),retreatSave);
 await retreatRestore.move("deploy-partner","6,2");assert.equal(retreatRestore.snapshot().result,"victory");assert.equal(retreatTalks,1);
 console.log("Retreat scenario PASS: old defense deadline, new reach objective, reinforcement and resume");
 console.log("Battle suspend checkpoint regression PASS");
}
main().catch(e=>{console.error(e);process.exitCode=1});
