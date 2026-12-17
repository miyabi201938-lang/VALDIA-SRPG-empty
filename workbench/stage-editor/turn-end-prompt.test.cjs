"use strict";
const assert=require("node:assert/strict"),V=require("./integration-map-view.js"),I=require("./integration-trial.js"),rules=require("../terrain-effects/terrain-draft.json"),fs=require("node:fs");
const state=(units,extra={})=>({phase:"ally",round:1,units,...extra}),a=(id,acted=false,extra={})=>({id,side:"ally",hp:10,acted,...extra});
const owner={},p=V.createTurnPrompt(),s0=state([a("a"),a("b",true)]),done=state([a("a",true),a("b",true)]);
assert.equal(p.sync(owner,s0,null).mode,null);
assert.equal(p.sync(owner,{...done,busy:true},null).mode,null);
assert.equal(p.sync(owner,done,null,false).mode,null);
assert.equal(p.sync(owner,done,null).mode,"auto");
for(let i=0;i<100;i++)assert.equal(p.sync(owner,done,null).mode,"auto");
p.dismiss();for(let i=0;i<100;i++)assert.equal(p.sync(owner,done,null).mode,null);
assert.equal(p.sync(owner,s0,null).remaining,1);assert.equal(p.sync(owner,done,null).mode,"auto","new available unit re-arms");
assert.equal(p.accept(owner,done,null),true);assert.equal(p.accept(owner,done,null),false,"cannot confirm twice");
assert.equal(p.sync(owner,{...done,round:2},null).mode,"auto");
assert.equal(p.accept({},done,null),false,"cannot confirm stale owner");
assert.equal(p.sync(owner,{...done,round:3,phase:"ended",result:"victory"},null).mode,null);
assert.equal(p.sync({},state([a("a",true,{hp:0})]),null).mode,null);
assert.equal(p.sync(owner,state([a("a",true,{cantoPending:true})]),null).mode,null);
const cfg={factions:[{id:"player",control:"player"},{id:"friend",control:"ai"},{id:"enemy",control:"ai"}]};
assert.deepEqual(V.turnProgress(state([a("a",true,{factionId:"player"}),a("b",false,{factionId:"friend"}),a("c",false,{factionId:"enemy"}),a("dead",false,{factionId:"player",hp:0})]),cfg),{total:1,remaining:0,complete:true});
assert.equal(p.manual(owner,s0,null),true);assert.equal(p.isOpen(),true);assert.equal(p.accept(owner,s0,null),true);
assert.equal(p.manual(owner,{...s0,busy:true},null),false);
async function testRealGame(){
 const game=I.create(I.sample(rules));await game.start([{characterId:"partner",cell:"6,1"}]);
 const prompt=V.createTurnPrompt(),before=game.snapshot(),living=before.units.filter(u=>u.side==="ally"&&u.hp>0);
 assert.ok(living.length>=2);assert.equal(prompt.sync(game,before).mode,null);
 for(let i=0;i<living.length;i++){
  game.wait(living[i].id);const s=game.snapshot(),v=prompt.sync(game,s);
  assert.equal(v.mode,i===living.length-1?"auto":null);assert.equal(s.round,before.round)
 }
 const final=game.snapshot();prompt.dismiss();assert.equal(prompt.sync(game,final).mode,null);
 assert.deepEqual(game.snapshot(),final);assert.equal(prompt.manual(game,final),true);
 assert.equal(prompt.accept(game,final),true);await game.enemyTurn();const next=game.snapshot();assert.equal(next.round,before.round+1);assert.equal(prompt.sync(game,next).mode,null);
 const html=fs.readFileSync(require("node:path").join(__dirname,"integration-preview.html"),"utf8"),code=fs.readFileSync(require("node:path").join(__dirname,"integration-preview.js"),"utf8");
 assert.ok(html.indexOf('id="mapFrame"')<html.indexOf('id="mapSystemMenu"')&&html.indexOf('id="mapSystemMenu"')<html.indexOf('id="mapCameraStatus"'));
 assert.match(html,/<dialog id="mapTurnConfirm"/);
 assert.match(code,/await owner\.enemyTurn\(\)/);assert.match(code,/mapSystemTurn"\)\.onclick=guard\(requestTurnEnd\)/);
 console.log("PASS actual trial: last unit wait opens once, no/dismiss leaves snapshot intact, yes advances exactly one round; dead/NPC/canto/busy/result/owner guards and manual confirmation");
}
testRealGame().catch(e=>{console.error(e);process.exitCode=1});
