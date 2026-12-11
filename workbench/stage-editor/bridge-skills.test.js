"use strict";
// Bridge skill regression on synthetic registered metadata. No production assets.
const assert=require("node:assert/strict");
const I=require("./integration-trial.js"),C=require("./combat-rules.js"),S=require("./skill-rules.js");
const base=require("../terrain-effects/terrain-draft.json");
function fixture(settings){
 const rules=JSON.parse(JSON.stringify(base));
 rules.bindings={...rules.bindings,wood:"bridge",stone:"bridge",missing:"bridge",other:"bridge"};
 rules.bridgeMasters={wood:{kind:"object",type:"bridge",name:"木橋",destruction:{kind:"bridge",repairable:true,image:"objects/test-destroyed.png"}},missing:{kind:"object",type:"bridge",destruction:{kind:"bridge",repairable:true}},other:{kind:"object",type:"bridge",destruction:{kind:"bridge",repairable:true,image:"objects/test2.png"}}};
 const inp=I.sample(rules);inp.characters.leader.terrainClassId="tactician";inp.stage.placements[0].level=5;inp.characters.partner.terrainClassId="tactician";inp.levels.partner=5;
 inp.stage.map.objects.push({id:"wood",c:5,r:3,scale:70},{id:"stone",c:5,r:1},{id:"missing",c:6,r:2},{id:"other",c:4,r:2});
 if(settings)inp.stage.bridgeSkills=settings;
 return inp
}
async function open(inp){
 const game=I.create(inp,{combatFactory:C,skillFactory:S,spawn:p=>{const c=inp.characters[p.characterId];return {...c,maxHp:c.hp,sp:10,maxSp:10,skillDefinitions:[]}},rng:()=>.1});
 await game.start([{characterId:"partner",cell:"6,3"}]);return game
}
async function main(){
 const inp=fixture(),game=await open(inp),id="leader-fixed",before=JSON.stringify(game.snapshot()),list=game.bridgeSkillOptions(id);
 assert.ok(list[0].anchors.includes("5,3"));
 assert.ok(!list[0].anchors.includes("5,1"));
 assert.ok(!list[0].anchors.includes("6,2"));
 assert.ok(!list[0].anchors.includes("4,2"));
 assert.equal(list[1].anchors.length,0);
 game.actionPreview(id,{kind:"bridge",id:"bridge_destroy",target:"5,3"});
 assert.equal(JSON.stringify(game.snapshot()),before);
 assert.throws(()=>game.executeAction(id,{kind:"bridge",id:"bridge_destroy",target:"5,1"}));
 assert.equal(JSON.stringify(game.snapshot()),before);
 await game.executeAction(id,{kind:"bridge",id:"bridge_destroy",target:"5,3"});
 assert.equal(game.map.effect("5,3","cavalry").canEnter,false);
 assert.equal(game.map.renderMap().objects.find(x=>x.id==="wood").bridgeState,"destroyed");
 assert.equal(game.snapshot().units.find(u=>u.id===id).sp,7);
 assert.equal(game.snapshot().units.find(u=>u.id===id).acted,true);
 const other=game.snapshot().units.find(u=>u.characterId==="partner").id;
 assert.equal(game.bridgeSkillOptions(other).find(s=>s.id==="bridge_destroy").remaining,0);
 assert.ok(game.bridgeSkillOptions(other).find(s=>s.id==="bridge_repair").anchors.includes("5,3"));
 await game.executeAction(other,{kind:"bridge",id:"bridge_repair",target:"5,3"});
 assert.equal(game.map.effect("5,3","cavalry").canEnter,true);
 assert.equal(game.map.renderMap().objects.find(x=>x.id==="wood").bridgeState,undefined);
 assert.equal(game.snapshot().units.find(u=>u.id===other).sp,5);
 assert.equal(inp.stage.map.objects.find(x=>x.id==="wood").bridgeState,undefined);
 assert.deepEqual((await open(fixture({allyEnabled:false}))).bridgeSkillOptions(id),[]);
 assert.equal((await open(fixture({allyEnabled:true,allowedCells:["5,1"]}))).bridgeSkillOptions(id)[0].anchors.length,0);
 const stacked=fixture();stacked.stage.map.objects.push({id:"stone",c:5,r:3});
 assert.equal((await open(stacked)).bridgeSkillOptions(id)[0].anchors.length,0);
 console.log("21 bridge skill assertions PASS");
}
module.exports=main;
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
