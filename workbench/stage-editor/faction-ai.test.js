"use strict";
const assert=require("node:assert/strict"),F=require("./faction-rules.js"),P=require("./faction-ai.js"),A=require("../enemy-ai/engine.js"),C=require("./combat-rules.js"),I=require("./integration-trial.js"),M=require("./model.js"),rules=require("../terrain-effects/terrain-draft.json");
const ids=["player","friend","enemy","enemy-friend","third","neutral"];
const cfg={version:1,factions:ids.map((id,i)=>({id,name:id,control:i===0?"player":"ai"})),turnOrder:ids,relations:[]};
for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const a=ids[i],b=ids[j],relation=b==="neutral"?"neutral":i===0&&j===1||i===2&&j===3?"friendly":"hostile";cfg.relations.push({a,b,relation})}
const factions=F.create(cfg),sample=I.sample(rules,"allA"),map=M.open(sample.stage,rules,sample.characters).map;
function distance(a,b){if(a===b)return 0;let seen=new Set([a]),queue=[a],d=0;while(queue.length){d++;const next=[];for(const k of queue)for(const n of map.neighbors(k)){if(n===b)return d;if(!seen.has(n)){seen.add(n);next.push(n)}}queue=next}return Infinity}
const u=(id,factionId,cell,range=1)=>({id,factionId,side:factionId==="player"?"ally":"enemy",persistent:factionId==="player",cell,hp:100,maxHp:100,atk:14,def:3,dex:20,agi:5,range,minRange:1,move:3,movementClass:"infantry",acted:false,moved:false});
let units=[u("p","player","7,4"),u("f","friend","0,0"),u("e","enemy","1,0"),u("ef","enemy-friend","2,0"),u("t","third","1,1"),u("n","neutral","0,1")];
const combat=C.create({distance,terrain:(k,cls)=>map.effect(k,cls),rng:()=>.5,areHostile:factions.areHostile});
const driver=P.create({factions,turnOrder:ids,map,ai:A,combat,readUnits:()=>units,distance,settings:()=>({profile:"wait"})});
const get=id=>units.find(u=>u.id===id);
assert.equal(driver.plan("f").targetId,"e");assert.equal(driver.plan("n").action,"wait");assert.throws(()=>driver.plan("p"));
assert.ok(driver.zocSources(get("f"),"0,0").includes("e"));assert.ok(!driver.zocSources(get("f"),"0,0").includes("n"));
assert.ok(!driver.zocSources(get("e"),"1,0").includes("ef"));
assert.ok(factions.areHostile(get("e"),get("t")));assert.ok(combat.canAttack(get("e"),get("t")));
factions.setRelation("friend","enemy","friendly");assert.notEqual(driver.plan("f").targetId,"e");factions.setRelation("friend","enemy","hostile");
(async()=>{
 const phases=[],exchanges=[];const xp=I.createExperience(units);
 const report=await driver.runNpcCycle({beginPhase:async(id)=>{phases.push(id);if(id==="friend")units.push(u("late","third","7,0"))},execute:async(plan,{actorId})=>{
  const a=get(actorId);assert.equal(driver.isBusy(),true);assert.equal(plan.moveTo,a.cell);
  if(plan.action==="attack"){const b=get(plan.targetId);assert.ok(factions.areHostile(a,b));const h=b.hp,ex=combat.resolve(a,b);b.hp=ex.first.hpAfter;if(ex.counter)a.hp=ex.counter.hpAfter;xp.strike({eventId:"npc-"+actorId,actor:a,target:b,before:h,after:b.hp,hit:ex.first.hit,kind:"attack"});exchanges.push([a.id,b.id])}a.acted=true;return {accepted:true}
 }});
 assert.deepEqual(phases,ids.slice(1));assert.deepEqual(report.map(r=>r.actorId),["f","e","ef","t","n"]);assert.ok(exchanges.some(([a,b])=>a==="e"&&b==="t"||a==="t"&&b==="e"||a==="t"&&b==="ef"));assert.ok(exchanges.some(([a,b])=>a==="f"&&b==="e"));
 assert.equal(get("n").hp,100);assert.equal(get("late").acted,false);assert.equal(get("p").acted,false);assert.equal(xp.snapshot().units.length,1);assert.equal(xp.snapshot().events.length,0);assert.equal(driver.isBusy(),false);
 for(const u of units)u.acted=false;
 const next=await driver.runNpcCycle({execute:async(p)=>{get(p.actorId).acted=true;return {accepted:true}}});assert.ok(next.some(r=>r.actorId==="late"));
 console.log("Multi-faction AI PASS: real AI targets, NPC combat, neutral occupancy, hostile ZOC, fixed order, delayed waves, XP isolation");
})().catch(e=>{console.error(e);process.exitCode=1});
