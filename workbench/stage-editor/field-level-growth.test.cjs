// Real registry, real seeded growth and battle ledger, isolated in-memory saves.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,"../..",p),"utf8"));
const I=require("./integration-trial.js"),Bridge=require("./character-adapter.js"),Campaign=require("./campaign-save.js"),C=require("./combat-rules.js"),P=require("./passive-rules.js"),S=require("./skill-rules.js"),Support=require("./support-rules.js"),rules=read("workbench/terrain-effects/terrain-draft.json");
const clone=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 const [{engine},{designer},{growthRules},{registrationRuntime}]=await Promise.all(["model","designer","growth-rules","registration-runtime"].map(p=>import("../../tools/character-build-v2/"+p+".js")));
 const catalog=read("tools/class-equipment/catalog.json"),skills=read("tools/character-skills/catalog.json").skills,entry=read("tools/character-build-v2/design-library.json").entries.find(e=>e.id==="chapter-one-roster-v7"),G=growthRules(),D=designer(catalog,skills,engine,G),R=registrationRuntime(catalog,skills,engine,G);
 const bridge=Bridge.create({designer:D,registrationRuntime:R,entry,seed:42,passiveRules:P,weaponTraits:C.weaponTraits});
 const oldEntry=clone(entry),expected={mira:11,gareth:9,lucas:9,gina:12,felix:10};
 for(const [id,dex] of Object.entries(expected)){assert.equal(entry.design.characters[id].base[4],dex);oldEntry.design.characters[id].base[4]-=3}
 const oldBridge=Bridge.create({designer:D,registrationRuntime:R,entry:oldEntry,seed:42,passiveRules:P,weaponTraits:C.weaponTraits});
 const foeId=Object.keys(bridge.characters).find(k=>bridge.characters[k].name==="アルメリア駐屯歩兵");assert.ok(foeId);
 const stage=I.sample(rules,"allA").stage;stage.designVersion=entry.id;stage.events=[];stage.deployment.required=["mira","gareth"];stage.defeat.characterId="mira";
 for(const p of stage.placements){p.characterId=p.side==="ally"?"mira":foeId;p.movementClass=bridge.characters[p.characterId].movementClass}
 const storage=()=>({m:new Map(),getItem(k){return this.m.get(k)??null},setItem(k,v){this.m.set(k,v)},removeItem(k){this.m.delete(k)}});
 const story={id:"field-level-qa",designVersion:entry.id,stageIds:[stage.id]};
 const st=storage(),store=Campaign.create({bridge,storage:st,slot:"1",story});store.initialize({campaignId:"field-level-qa",levels:{mira:1,gareth:1}});
 const seed=store.read();seed.roster.mira.experience=99;st.setItem(store.storageKey,JSON.stringify(seed));
 const plan=store.prepare(stage,rules),events=[];
 const opts={combatFactory:C,skillFactory:S,skillCatalog:skills,passiveFactory:P,supportFactory:Support,chooseDefense:async info=>{const p=info.preview();return {selection:p.selection,response:p.response,reactionIds:p.reactionIds}}};
 const spawn=(plan,b,field=true)=>I.create(plan.input,{...opts,spawn:plan.spawn,...(field?{fieldGrowth:b.fieldGrowth,onFieldLevelUp:e=>events.push(e)}:{})});
 const game=spawn(plan,bridge);await game.start([{characterId:"gareth",cell:"6,1"}]);
 const unit=(g,id="leader-fixed")=>g.snapshot().units.find(u=>u.id===id);
 const before=unit(game);assert.equal(before.dex,11);assert.equal(before.level,1);
 assert.equal(game.targets(before.id).includes("a1"),true);
 const expectedGrowth=bridge.fieldGrowth(before,2);await game.allyAttack(before.id,"a1",true,[]);
 const progressed=unit(game),row=game.snapshot().experience.units.find(r=>r.id===before.id);
 assert.equal(progressed.level,2);assert.equal(row.level,2);assert.equal(progressed.maxHp,before.maxHp+expectedGrowth.delta.HP);assert.equal(progressed.dex,before.dex+expectedGrowth.delta.DEX);assert.equal(progressed.atk,before.atk+expectedGrowth.delta.ATK);
 assert.deepEqual(progressed.characterState,before.characterState);assert.deepEqual(progressed.growthLedger,before.growthLedger);assert.equal(events.length,1);
 const checkpoint=game.checkpoint();assert.equal(checkpoint.fieldGrowthVersion,1);
 const restored=spawn(plan,bridge);await restored.restore(checkpoint);assert.deepEqual(restored.snapshot(),game.snapshot());assert.equal(events.length,1,"resume does not repeat level notification");
 const corrupted=clone(checkpoint);corrupted.units.find(u=>u.id===before.id).dex+=1;await assert.rejects(spawn(plan,bridge).restore(corrupted),/出撃元不一致/);
 // The same legacy save has the previous DEX and deferred growth. Restore it without losing old XP.
 const legacyPlan={...plan,spawn:p=>oldBridge.spawn(p,p.side==="ally"?seed.roster[p.characterId]:null)};
 const old=spawn(legacyPlan,oldBridge,false);await old.start([{characterId:"gareth",cell:"6,1"}]);
 assert.equal(unit(old).dex,8);await old.allyAttack("leader-fixed","a1",true,[]);assert.equal(unit(old).level,1);
 const oldCheckpoint=old.checkpoint();assert.equal(oldCheckpoint.fieldGrowthVersion,undefined);
 const migrated=spawn(plan,bridge);await migrated.restore(oldCheckpoint);
 assert.equal(unit(migrated).level,2);assert.equal(unit(migrated).dex,11+expectedGrowth.delta.DEX);assert.equal(events.length,1);
 // Campaign suspend accepts the immutable origin despite live growth; resume also validates projected stats.
 const saved=store.saveSuspend(plan.ticket,checkpoint,st.getItem(store.storageKey));const resume=store.prepare(stage,rules,null,{resume:true});
 const resumed=spawn(resume,bridge);await resumed.restore(resume.checkpoint);assert.deepEqual(resumed.snapshot(),game.snapshot());
 // Use the real development-only defeat route and ordinary settlement in a separate slot.
 const st2=storage(),store2=Campaign.create({bridge,storage:st2,slot:"1",story});store2.initialize({campaignId:"level-up-win-qa",levels:{mira:1,gareth:1}});
 const seed2=store2.read();seed2.roster.mira.experience=99;st2.setItem(store2.storageKey,JSON.stringify(seed2));const plan2=store2.prepare(stage,rules);
 const g=I.create(plan2.input,{...opts,spawn:plan2.spawn,fieldGrowth:bridge.fieldGrowth,developmentTest:true});
 await g.start([{characterId:"gareth",cell:"6,1"}]);await g.development.defeatEnemies();const victory=g.snapshot(),u=unit(g),r=victory.experience.units.find(v=>v.id===u.id);assert.equal(victory.result,"victory");assert.equal(u.level,r.level);
 const final=store2.finish(plan2.ticket,victory),record=final.save.roster.mira;
 assert.equal(record.state.lv,r.level);assert.equal(record.experience,r.exp);assert.equal(bridge.inspectSaved("mira",record).stats.DEX,u.dex);assert.equal(store2.finish(plan2.ticket,victory).status,"already-settled");
 console.log("PASS actual v7 +3 DEX, field level/stats, immutable base, suspend/resume, legacy checkpoint, tamper refusal, normal settlement without double growth");
})().catch(e=>{console.error(e);process.exitCode=1});
