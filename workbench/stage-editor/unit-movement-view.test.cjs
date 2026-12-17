"use strict";
const assert=require("node:assert/strict"),V=require("./unit-movement-view.js"),I=require("./integration-trial.js"),C=require("./combat-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
function fixture(multi){
 const x=I.sample(rules,"allA");x.stage.alertMode="immediate";x.stage.groups[0].start={mode:"all",conditions:[{type:"immediate"}],delayRounds:0};x.stage.placements.find(p=>p.id==="a1").cell="0,0";x.stage.events=[];
 if(multi){
  const ids=["player","enemy","third"];
  x.stage.factionConfig={version:1,factions:ids.map((id,i)=>({id,name:id,control:i?"ai":"player"})),turnOrder:ids,relations:[{a:"player",b:"enemy",relation:"hostile"},{a:"player",b:"third",relation:"hostile"},{a:"enemy",b:"third",relation:"hostile"}]};
  x.stage.groups[0].factionId="enemy";x.stage.groups.push({...structuredClone(x.stage.groups[0]),id:"B",name:"B",factionId:"third"});
  for(const p of x.stage.placements){p.factionId=p.side==="ally"?"player":p.id==="b1"?"third":"enemy";if(p.id==="b1")p.group="B";p.persistent=p.side==="ally"}
 }
 return x
}
async function main(){
 const points=[[0,0],[3,6],[6,0]],frames=[];let time=0,next=1,raf=new Map(),timers=new Map();
 const opts={points,onFrame:p=>frames.push(p),now:()=>time,request:fn=>{const id=next++;raf.set(id,fn);return id},cancel:id=>raf.delete(id),setTimer:fn=>{const id=next++;timers.set(id,fn);return id},clearTimer:id=>timers.delete(id)};
 const step=t=>{time=t;const f=[...raf.values()];raf.clear();for(const fn of f)fn()};
 const v=V.play(opts);step(15);step(90);step(180);step(270);step(360);await v.promise;
 assert.deepEqual(frames,[[0,0],[1.5,3],[3,6],[4.5,3],[6,0]]);assert.equal(raf.size+timers.size,0);
 const stopped=V.play(opts);stopped.stop();await stopped.promise;assert.equal(raf.size+timers.size,0);
 const timed=V.play(opts);[...timers.values()][0]();await timed.promise;assert.equal(raf.size+timers.size,0);
 await assert.rejects(V.play({...opts,onFrame:()=>{throw Error("renderer")}}).promise,/renderer/);
 const skipped=V.play({...opts,enabled:()=>false});await skipped.promise;assert.equal(raf.size+timers.size,0);
 console.log("PASS interpolation, frame cap, skip, timeout, disabled, renderer exception");
 assert.equal(V.focusZoom(.5),1.3);assert.equal(V.focusZoom(1.8),1.8);
 assert.deepEqual(V.focusOffset([400,250],1.3,0,0,390,520,1000,900),[325,65]);
 assert.deepEqual(V.focusOffset([0,0],1.3,0,0,390,520,1000,900),[0,0]);
 assert.deepEqual(V.focusOffset([2000,2000],1.3,0,0,390,520,1000,900),[610,380]);
 assert.deepEqual(V.pointAt([[0,0],[100,100]],25,100,V.smooth),[15.625,15.625]);
 const player=I.create(I.sample(rules));await player.start([{characterId:"partner",cell:"6,1"}]);
 const origin=player.snapshot(),id="leader-fixed",from=origin.units.find(u=>u.id===id).cell,to=player.reachable(id).find(k=>k!==from&&player.map.neighbors(from).includes(k));
 assert.ok(to);const route=player.previewMovePath(id,to);
 assert.equal(route[0],from);assert.equal(route.at(-1),to);assert.ok(route.slice(1).every((k,i)=>player.map.neighbors(route[i]).includes(k)));
 assert.deepEqual(player.snapshot(),origin);assert.throws(()=>player.previewMovePath(id,from));assert.deepEqual(player.snapshot(),origin);
 await player.move(id,to);assert.equal(player.snapshot().units.find(u=>u.id===id).cell,to);assert.throws(()=>player.previewMovePath(id,from));
 console.log("PASS player preview route preserves live state and matches committed cell; focus bounds and eased interpolation");

 for(const multi of [false,true]){
  const options=multi?{factionTrial:true,combatFactory:C,rng:()=>.1}:{};
  const start=async hook=>{const g=I.create(fixture(multi),{...options,onUnitMove:hook});await g.start([{characterId:"partner",cell:"6,1"}]);return g};
  const baseline=await start(null);await baseline.enemyTurn();
  let release,entered;const ready=new Promise(r=>entered=r),gate=new Promise(r=>release=r),events=[];let game;
  game=await start(async e=>{
   const s=game.snapshot();assert.equal(s.phase,"enemy");assert.equal(s.busy,true);
   assert.equal(s.units.find(u=>u.id===e.id).cell,e.from);assert.equal(e.path[0],e.from);assert.equal(e.path.at(-1),e.to);
   assert.ok(Object.isFrozen(e)&&Object.isFrozen(e.path));assert.ok(e.path.length>1);assert.ok(e.path.slice(1).every((cell,i)=>game.map.neighbors(e.path[i]).includes(cell)));
   events.push(e);if(events.length===1){entered();await gate}
  });
  const turn=game.enemyTurn();await Promise.race([ready,new Promise((_,r)=>setTimeout(()=>r(Error("no move hook")),2000))]);const before=game.snapshot();
  await assert.rejects(async()=>game.enemyTurn());assert.throws(()=>game.wait("leader-fixed"));assert.equal(game.snapshot().units.find(u=>u.id===events[0].id).cell,events[0].from);
  assert.equal(game.snapshot().busy,true);assert.deepEqual(game.snapshot(),before);
  release();await turn;assert.ok(events.length>0);assert.deepEqual(game.snapshot(),baseline.snapshot());
  const warn=console.warn,failures=[];console.warn=(...a)=>failures.push(a);
  try{const broken=await start(()=>{throw Error("render test")});await broken.enemyTurn();assert.deepEqual(broken.snapshot(),baseline.snapshot());assert.equal(failures.length,events.length)}finally{console.warn=warn}
  console.log("PASS "+(multi?"multiple factions":"two sides")+", "+events.length+" movement routes, input lock, unchanged final results, renderer-failure fallback");
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
