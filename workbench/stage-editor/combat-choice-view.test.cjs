"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const V=require("./combat-choice-view.js"),MapView=require("./integration-map-view.js"),I=require("./integration-trial.js"),C=require("./combat-rules.js"),S=require("./support-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
const params={zoom:1.3,base:2400,mapWidth:2400,viewWidth:310,viewHeight:180};
const pts=[[200,100],[260,420]],f=V.pairFocus(pts,params);
assert.deepEqual(f.point,[230,260]);assert.ok(f.zoom<1.3);
assert.ok((320+84)*f.zoom<=params.viewHeight+.001);
assert.equal(V.pairFocus([[100,100],[150,100]],{...params,viewHeight:300}).zoom,1.3);
assert.equal(V.pairFocus([],params),null);
const b=V.create(),owner={},a=b.open(owner,"reaction",1.3,pts);
assert.throws(()=>b.open(owner,"reaction",1,pts),/重複/);
assert.equal(b.update({},[]),false);assert.equal(b.update(a,[[0,0],[3,4]]),true);
assert.equal(b.close(a),a);assert.equal(b.close(a),null);assert.equal(b.get(),null);
const next=b.open(owner,"support",1.3,pts);assert.equal(b.close(a),null);assert.equal(b.close(next),next);
const html=fs.readFileSync(path.join(__dirname,"integration-preview.html"),"utf8"),js=fs.readFileSync(path.join(__dirname,"integration-preview.js"),"utf8");
const frame=html.slice(html.indexOf('id="mapFrame"'),html.indexOf('id="mapCameraStatus"'));
assert.match(frame,/id="board"/);assert.match(frame,/id="reaction"/);assert.match(frame,/id="support"/);assert.match(frame,/id="mapEncounter"/);
assert.doesNotMatch(js,/section\.scrollIntoView/);assert.match(js,/keepMapFrameVisible\(\);await owner\.enemyTurn/);
(async()=>{
 const input=I.sample(rules,"allA");input.stage.alertMode="immediate";input.stage.groups.forEach(g=>g.start={mode:"all",conditions:[{type:"immediate"}],delayRounds:0});input.stage.events=[];
 input.stage.placements.find(p=>p.id==="a1").cell="5,0";
 input.characters.soldier.atk=4;
 const trace=[];let g,firstResolve,readyResolve;const ready=new Promise(r=>readyResolve=r);
 g=I.create(input,{combatFactory:C,supportFactory:S,rng:()=>.5,onUnitMove:event=>trace.push(["move",event.id,event.to]),chooseDefense:async info=>{
  const p=info.preview({}, "defend",[]);const ticket=b.open(g,"reaction",1.3,[MapView.center(info.attacker.cell),MapView.center(p.actual.cell)]);
  trace.push(["choice",info.attacker.id,info.attacker.cell]);const snap=g.snapshot();assert.equal(snap.busy,true);assert.equal(snap.phase,"enemy");assert.equal(snap.units.find(u=>u.id===info.attacker.id).cell,info.attacker.cell);
  if(!firstResolve){await new Promise(r=>{firstResolve=r;readyResolve(snap)})}
  assert.equal(b.close(ticket),ticket);assert.equal(b.close(ticket),null);
  return {selection:p.selection,response:p.response,reactionIds:p.reactionIds}
 }});
 await g.start([{characterId:"partner",cell:"6,1"}]);const turn=g.enemyTurn();
 const pending=await Promise.race([ready,turn.then(()=>{throw Error("no choice")})]);
 assert.deepEqual(g.snapshot(),pending);assert.ok(b.get());firstResolve();await turn;
 assert.equal(g.snapshot().busy,false);assert.equal(b.get(),null);
 assert.ok(trace.some((x,i)=>x[0]==="choice"&&trace.slice(0,i).some(y=>y[0]==="move"&&y[1]===x[1]&&y[2]===x[2])),"a moving enemy must reach its tile before the defense prompt");
 console.log("PASS camera pair fit, dock placement, one-shot choice, actual enemy movement precedes paused defense, turn resumes");
})().catch(e=>{console.error(e);process.exitCode=1});
