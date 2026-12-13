"use strict";
const assert=require("node:assert/strict"),M=require("./model.js"),I=require("./integration-trial.js"),R=require("./runtime.js"),H=require("./chapter-host.js"),rules=require("../terrain-effects/terrain-draft.json");
const legacy=I.sample(rules,"allA"),input=structuredClone(legacy),s=input.stage,chars=input.characters;
const ids=["mira-party","enemy-main","third","ally-npc","enemy-npc"];
s.factionConfig={version:1,factions:ids.map((id,i)=>({id,name:id,control:i===0?"player":"ai"})),turnOrder:ids,relations:[]};
for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const a=ids[i],b=ids[j];s.factionConfig.relations.push({a,b,relation:i===0&&j===3||i===1&&j===4?"friendly":"hostile"})}
s.groups[0].factionId=ids[1];for(const [id,factionId] of [["B",ids[2]],["C",ids[3]],["D",ids[4]]])s.groups.push({id,factionId,name:id,start:{mode:"all",conditions:[{type:"immediate"}]},mission:{profile:"wait"}});
for(const p of s.placements){p.persistent=p.side==="ally";p.factionId=p.persistent?ids[0]:ids[1]}
const npc=(id,factionId,group,cell)=>({id,factionId,persistent:false,side:"enemy",characterId:"reserve",level:1,movementClass:"infantry",group,cell});
s.placements.push(npc("third-1",ids[2],"B","0,0"),npc("friend-1",ids[3],"C","0,1"));
const wave=(id,factionId,group,cell)=>{const {cell:k,...rest}=npc(id,factionId,group,cell);return {...rest,cells:[k]}};
s.events=[{id:"npc-waves",name:"両軍の友軍増援",once:true,trigger:{type:"round",round:2},actions:[{type:"reinforcement",required:false,retryRounds:1,units:[wave("ally-wave",ids[3],"C","0,2")]},{type:"reinforcement",required:true,retryRounds:1,units:[wave("enemy-wave",ids[4],"D","0,3")]}]}];
const before=structuredClone(s),opened=M.open(s,rules,chars);
assert.deepEqual(s,before);assert.deepEqual(opened.data,before);
assert.equal(opened.factionRoster.playerFactionId,ids[0]);assert.deepEqual(opened.factionRoster.turnOrder,ids);assert.deepEqual(opened.factionRoster.waves.map(w=>w.factionId),[ids[3],ids[4]]);
assert.deepEqual(opened.factionRoster.groups.map(g=>g.factionId),ids.slice(1));assert.equal(opened.squad.groups.find(g=>g.id==="C").members.length,2);
assert.equal(M.validateDeployment(s,[{characterId:"partner",cell:"5,1"}],rules,chars,input.availableIds),true);
const invalid=fn=>{const d=structuredClone(s);fn(d);assert.throws(()=>M.open(d,rules,chars))};
invalid(d=>delete d.factionConfig);invalid(d=>delete d.placements[0].persistent);invalid(d=>d.placements[0].factionId=ids[3]);invalid(d=>d.placements.at(-1).persistent=true);invalid(d=>d.placements.at(-1).group="A");invalid(d=>d.placements.at(-1).factionId="unknown");invalid(d=>d.placements.at(-1).cell="0,0");invalid(d=>d.groups[2].mission.reliefGroupId="A");invalid(d=>d.events[0].actions[0].units[0].id="third-1");invalid(d=>d.events[0].actions[0].required=true);invalid(d=>d.events[0].actions[0].units.push(wave("mixed",ids[4],"D","0,4")));invalid(d=>d.events[0].actions[0].units[0].cells=["3,0"]);invalid(d=>d.deployment.required.push("reserve"));
assert.throws(()=>I.create(input),/多陣営戦/);assert.throws(()=>R.finalizeDeployment(s,[],rules,chars,input.availableIds,input.levels),/多陣営戦/);
assert.equal(M.open(legacy.stage,rules,legacy.characters).factionRoster,undefined);assert.equal(I.create(legacy).snapshot().phase,"deploy");
(async()=>{await assert.rejects(()=>H.prepare({stage:s}),/多陣営戦/);console.log("Faction stage data PASS: fixed five roles, distinct NPC groups, both-side waves, validation, legacy and unconnected-host guards")})().catch(e=>{console.error(e);process.exitCode=1});
