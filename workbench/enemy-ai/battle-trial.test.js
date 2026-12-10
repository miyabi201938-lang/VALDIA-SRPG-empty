const Trial=require('./battle-trial.js'),rules=require('../terrain-effects/terrain-draft.json');
const runTests=function runTests(Trial,rules){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 const t=Trial.create(rules);ck(!t.snapshot().state.alerted,"dormant initial");ck(!t.begin(),"first attack gate");ck(t.units().find(u=>u.id==="a1").cell==="4,2","no move before alarm");
 ck(!t.allyAttack("b1"),"out of range attack rejected");ck(!t.snapshot().state.alerted,"illegal attack no alarm");
 ck(t.allyAttack("a1",true),"accepted miss");ck(t.snapshot().state.facts.A.active&&!t.snapshot().state.facts.B.active,"only A awakens");
 ck(t.units().find(u=>u.id==="a1").hp===20,"miss damage zero");ck(!t.allyAttack("a1",true),"ally one attack");
 ck(t.begin(),"enemy turn after ambush");const log=[];let z;while((z=t.step())){log.push(z);if(log.length>10)throw Error("turn loop")}
 ck(log.length===2&&new Set(log.map(x=>x.plan.actorId)).size===2,"each A acts once");
 ck(log.every(x=>x.plan.path.every(k=>t.map.effect(k,t.units().find(u=>u.id===x.plan.actorId).movementClass).canEnter)),"paths obey shared terrain");
 ck(log.every(x=>x.plan.moveCost<=t.units().find(u=>u.id===x.plan.actorId).move),"movement budget");
 ck(log.some(x=>x.plan.action==="attack"),"A attacks");ck(t.units().find(u=>u.id==="p").hp<35,"damage applied");
 ck(t.snapshot().state.facts.B.active,"B activates after one round");ck(t.units().find(u=>u.id==="b1").cell==="1,3","B did not move early");
 ck(t.begin(),"next enemy turn");const next=[];while((z=t.step())){next.push(z);if(next.length>10)throw Error("turn loop")}
 ck(next.some(x=>x.plan.actorId==="b1"),"B now acts");
 ck(new Set(t.units().filter(u=>u.hp>0).map(u=>u.cell)).size===t.units().filter(u=>u.hp>0).length,"no overlap");
 const all=Trial.create(rules,"allA");ck(all.allyAttack("a1"),"all A initial attack");ck(all.snapshot().state.facts.A.active&&all.groupFor("b1")==="A","all A members eligible");
 ck(all.begin(),"all A enemy phase");const actions=[];while((z=all.step())){actions.push(z);if(actions.length>10)throw Error("turn loop")}
 ck(actions.length===3,"all A acts same phase");return checks
};
const checks=runTests(Trial,rules);console.log(checks.length+' PASS');for(const c of checks)console.log('PASS '+c);
