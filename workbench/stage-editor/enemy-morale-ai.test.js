const I=require("./integration-trial.js"),A=require("../enemy-ai/engine.js"),C=require("./combat-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},defs=catalog.filter(s=>["morale_intimidate","morale_rally"].includes(s.id)),dist=(a,b)=>Math.abs(parseInt(a)-parseInt(b));
 const unit=(id,side,cell,morale,extra={})=>({id,side,cell,hp:20,maxHp:20,move:0,range:1,sp:3,currentMorale:morale,ai:{training:.5},...extra});
 const a=unit("a","enemy","1,0",1,{skillDefinitions:defs}),b=unit("b","enemy","2,0",.3,{aiPanic:true}),h=unit("h","ally","3,0",.85),full=unit("full","enemy","0,0",1),far=unit("far","ally","6,0",.85);
 const options=(a,f,e)=>I.enemyMoraleOptions(a,f,e,dist),before=JSON.stringify([a,b,h,full,far]),o=options(a,[b,full],[h,far]);
 ck(o.length===2&&o.some(p=>p.targetId==="b"&&p.after===.5)&&o.some(p=>p.targetId==="h"&&p.after<.85),"legal useful targets");
 ck(o.find(p=>p.targetId==="b").utility>o.find(p=>p.targetId==="h").utility,"panic recovery priority");
 ck(JSON.stringify([a,b,h,full,far])===before,"planning pure");
 ck(!options({...a,sp:2},[b],[h]).length&&!options({...a,acted:true},[b],[h]).length&&!options({...a,skillDefinitions:[]},[b],[h]).length,"SP action and learning gates");
 ck(!options(a,[],[]).length,"visible targets only");
 const input={actor:a,units:[a,b,h],visibleIds:["h"],reachable:{distance:new Map([[a.cell,0]]),previous:new Map()},distance:dist,canAttack:(x,y)=>dist(x.cell,y.cell)<=x.range,forecast:()=>({damage:3,hitChance:1,counterExpected:0}),alert:{alerted:true},profile:"support",tacticOptions:options};
 ck(A.plan(input).action==="tactic"&&A.plan(input).targetId==="b","AI chooses rally");
 ck(A.plan({...input,alert:{alerted:false}}).action==="wait","alert priority");
 ck(A.plan({...input,actor:{...a,currentMorale:.1}}).action!=="tactic","panic priority");
 ck(A.plan({...input,actor:{...a,hp:2}}).action!=="tactic","injury retreat priority");
 ck(A.plan({...input,relief:{cells:["7,0"],radius:1}}).action!=="tactic","relief priority");
 ck(A.plan({...input,actor:{...a,tauntedBy:"h"}}).action!=="tactic","taunt priority");
 const strong={...input,actor:{...a,range:3},forecast:()=>({damage:50,hitChance:1,counterExpected:0}),profile:"assault"};ck(A.plan(strong).action==="attack","valuable attack wins");
 function fixture(mode){
  const i=I.sample(rules,"allA");i.stage.events=[];i.stage.map.objects=[];i.stage.map.terrainOverrides={};i.stage.placements.find(u=>u.id==="a2").cell="2,1";i.stage.placements.find(u=>u.id==="b1").cell="4,1";
  i.stage.groups[0].mission={profile:"support"};i.characters.leader.hp=200;i.characters.leader.atk=1;i.characters.partner.hp=200;i.characters.soldier.move=0;i.characters.soldier.hp=200;i.characters.reserve.move=0;i.characters.reserve.hp=200;
  let draws=0;const g=I.create(i,{combatFactory:C,rng:()=>{draws++;return .5},chooseResponse:async()=>"defend",spawn:p=>{const x=i.characters[p.characterId];return {...x,maxHp:x.hp,range:p.id==="b1"?0:x.range,sp:3,maxSp:10,ai:{morale:p.id==="a1"&&mode==="rally"?.3:p.side==="ally"?.85:1,training:.5},skillDefinitions:p.id==="b1"?defs.filter(s=>s.id===(mode==="rally"?"morale_rally":"morale_intimidate")):[]}}});return {g,draws:()=>draws}
 }
 for(const mode of ["rally","fear"]){
  const {g}=fixture(mode);await g.start([{characterId:"partner",cell:"5,1"}]);await g.allyAttack("leader-fixed","a1",true);const old=g.snapshot();
  await g.enemyTurn();const s=g.snapshot(),actor=s.units.find(u=>u.id==="b1");
  ck(!s.fault&&s.phase==="ally"&&actor.acted&&actor.sp===0,"live enemy tactic cost "+mode);
  ck(s.logs.some(v=>v.includes(mode==="rally"?"鼓舞":"威嚇")),"live tactic log "+mode);
  if(mode==="rally")ck(s.units.find(u=>u.id==="a1").currentMorale>=.5,"live rally gain");
  else ck(s.units.filter(u=>u.side==="ally").some(u=>u.currentMorale<old.units.find(v=>v.id===u.id).currentMorale)&&s.units.filter(u=>u.side==="ally").every(u=>!u.acted&&!u.aiPanic&&!u.tauntedBy),"fear reduces morale only, player control");
 }
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});