/* node workbench/battle-map-adapter/adapter.test.js */
"use strict";
const A=require("./adapter.js"),I=require("../../tools/battle-presentation-editor/motion-integration.js");
let count=0;const ok=(v,l)=>{if(!v)throw Error("FAIL "+l);count++},eq=(a,b,l)=>ok(JSON.stringify(a)===JSON.stringify(b),l);
const units=()=>[{id:1,name:"ミラ",side:"ally",hp:20,maxHp:20,atk:6,def:3,dex:6,agi:5,range:1,x:0,y:0},{id:5,name:"敵兵",side:"enemy",hp:14,maxHp:14,atk:5,def:3,dex:4,agi:3,range:1,x:1,y:0}];
function input(u,response="counter",rolls=[.2,.5,.2,.5],reverse=false,distance=1){
 let i=0;const hit=(a,b)=>Math.max(20,Math.min(95,75+(a.dex-b.agi)*3)),damage=(a,b)=>Math.max(1,a.atk-b.def),inRange=a=>distance<=a.range;
 const rules={hit,damage,inRange,distance:()=>distance,random:()=>{if(i>=rolls.length)throw Error("extra random");return rolls[i++]},prediction:(a,b,r)=>({damage:["defend","skill"].includes(r)?Math.max(1,Math.floor(damage(a,b)/2)):damage(a,b),evadeChance:r==="evade"?Math.max(10,Math.min(70,30+(b.agi-a.dex)*5)):0})};
 return {attacker:u[reverse?1:0],defender:u[reverse?0:1],response,rules,terrainBySide:{ally:"forest",enemy:"road"},night:true,calls:()=>i};
}
let u=units(),q=input(u),r=A.resolve(q);eq(q.calls(),4,"two attacks four rolls");eq(r.events.map(x=>x.actor),["ally","enemy"],"attack counter order");eq(r.final,{ally:{hp:18,sp:0},enemy:{hp:11,sp:0}},"exact damage");eq(u[0].hp,20,"live ally unchanged");eq(u[1].hp,14,"live enemy unchanged");eq(r.scene.layout.sides.ally.terrain,"forest","ally terrain");eq(r.scene.layout.sides.enemy.terrain,"road","enemy terrain");ok(r.scene.night,"night");eq(r.scene.motion.sides.ally.character,"mira","known character");eq(r.scene.motion.sides.enemy.character,"unit-5","unmapped id fallback");eq(I.create().compile(r.scene).final.hp,{ally:18,enemy:11},"presentation result matches");
A.applyToUnits(u,r);eq(u.map(x=>x.hp),[18,11],"commit both");ok(!Object.hasOwn(u[0],"sp"),"no SP injection");
u=units();q=input(u,"evade",[.01]);r=A.resolve(q);eq(q.calls(),1,"successful evade no extra rolls");eq(r.events[0].outcome,"miss","evade outcome");eq(r.final.enemy.hp,14,"evade HP");
q=input(u,"evade",[.99,.99]);r=A.resolve(q);eq(q.calls(),2,"evade fail then miss");eq(r.events[0].damage,0,"miss zero");
q=input(u,"defend",[.1,.5]);r=A.resolve(q);eq(r.events[0].outcome,"guard","defend");eq(r.events[0].damage,1,"halved damage");
q=input(u,"skill",[.1,.01]);r=A.resolve(q);eq(r.events[0].outcome,"critical","critical on guarded attack");eq(r.events[0].damage,2,"guard then critical");
u=units();u[1].hp=2;u[1].role="captain";q=input(u,"counter",[.2,.5]);r=A.resolve(q);eq(r.events.length,1,"lethal no counter");eq(r.final.enemy.hp,0,"lethal clamp");
u=units();q=input(u,"counter",[.2,.5,.2,.5],true);r=A.resolve(q);eq(r.events.map(x=>x.actor),["enemy","ally"],"enemy first");ok(r.isEnemyAttack,"enemy continuation");
u=units();u[0].range=2;u[0].weaponType="bow";q=input(u,"counter",[.2,.5],false,2);r=A.resolve(q);eq(r.events.length,1,"out-of-range counter omitted");ok(I.create().compile(r.scene).segments[0].weaponMotion.split,"bow split");eq(r.scene.motion.range,2,"distance");
function fixture(options={}){
 const u=units(),log=[],timers=new Map();let handle,seq=0;
 const s=A.createSession({lock:v=>log.push("lock:"+v),commit:r=>{A.applyToUnits(u,r);log.push("commit")},finish:(r,why)=>log.push("finish:"+why),play:(scene,h)=>{handle=h;log.push("play");return ()=>log.push("stop")},report:e=>log.push("error"),schedule:f=>{timers.set(++seq,f);return seq},cancelTimer:id=>timers.delete(id),...options});
 return {u,log,timers,s,get handle(){return handle}};
}
let f=fixture(),h=f.s.start(input(f.u));ok(f.s.busy(),"locked in playback");eq(f.u[1].hp,14,"no live mutation in playback");eq(f.s.start(input(f.u)),null,"reject duplicate start");ok(h.complete(),"natural finish");eq(f.log,["lock:true","play","stop","commit","finish:complete","lock:false"],"one finish order");eq(f.u.map(x=>x.hp),[18,11],"committed");ok(!h.skip()&&!h.complete(),"duplicate callback ignored");eq(f.timers.size,0,"timer cleared");ok(!f.s.busy(),"unlocked");
f=fixture();h=f.s.start(input(f.u));ok(h.skip(),"skip");eq(f.u.map(x=>x.hp),[18,11],"skip same state");ok(f.log.includes("finish:skip"),"skip reason");
f=fixture();h=f.s.start(input(f.u));ok(f.s.cancel(),"reset cancels");eq(f.u.map(x=>x.hp),[20,14],"cancel no commit");ok(!h.complete(),"stale callback ignored");const next=f.s.start(input(f.u));ok(!h.skip()&&next.complete(),"old callback cannot finish new session");
f=fixture();h=f.s.start(input(f.u));[...f.timers.values()][0]();ok(f.log.includes("finish:timeout"),"timeout fallback");eq(f.u.map(x=>x.hp),[18,11],"timeout same state");
f=fixture({play:()=>{throw Error("renderer")}});h=f.s.start(input(f.u));ok(f.log.includes("finish:fallback"),"render error fallback");eq(f.u.map(x=>x.hp),[18,11],"fallback same state");ok(!h.complete(),"fallback once");
f=fixture();h=f.s.start(input(f.u));f.u[1].hp=13;ok(!h.complete(),"stale HP rejects");eq(f.u[0].hp,20,"no partial commit");ok(!f.log.some(x=>x.startsWith("finish:")),"no false finish");ok(!f.s.busy(),"error unlock");
f=fixture({play:(scene,h)=>{h.complete();return ()=>{}}});h=f.s.start(input(f.u));eq(f.u.map(x=>x.hp),[18,11],"sync completion safe");ok(!f.s.busy(),"sync unlock");
f=fixture();q=input(f.u);q.rules.inRange=()=>false;eq(f.s.start(q),null,"invalid range rejected");ok(!f.s.busy(),"invalid unlock");eq(f.u.map(x=>x.hp),[20,14],"invalid no mutation");
console.log("Map battle adapter: "+count+" assertions passed");