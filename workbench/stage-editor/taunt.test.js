const I=require("./integration-trial.js"),C=require("./combat-rules.js"),A=require("../enemy-ai/engine.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)},bad=(fn,n)=>{let fail=false;try{fn()}catch{fail=true}ck(fail,n)};
 const a={id:"a",side:"ally",cell:"1,0",hp:20,sp:3,skillDefinitions:[I.tauntCandidate()]},b={id:"e",side:"enemy",cell:"2,0",hp:20,ai:{morale:.5,training:.5}},distance=(a,b)=>Math.abs(parseInt(a)-parseInt(b));
 ck(I.tauntPlan(a,b,distance).chance===65,"base chance");ck(I.tauntPlan(a,{...b,ai:{morale:0,training:0}},distance).chance===90,"low morale and training");ck(I.tauntPlan(a,{...b,ai:{morale:1,training:1}},distance).chance===30,"elite resists");ck(I.tauntPlan(a,{...b,currentMorale:0},distance).chance===85,"dynamic morale override");
 bad(()=>I.tauntPlan({...a,sp:2},b,distance),"SP gate");bad(()=>I.tauntPlan({...a,acted:true},b,distance),"action gate");bad(()=>I.tauntPlan(a,{...b,tauntedBy:"a"},distance),"no stacking");bad(()=>I.tauntPlan(a,{...b,cell:"5,0"},distance),"range");
 const actor={...b,maxHp:20,move:2,range:1,tauntedBy:"a",cell:"4,0"},source={...a,maxHp:20,cell:"1,0"},other={...source,id:"other",cell:"5,0"},args={actor,units:[actor,source,other],visibleIds:["a","other"],reachable:{distance:new Map([["4,0",0],["3,0",1],["2,0",2]]),previous:new Map([["3,0","4,0"],["2,0","3,0"]])},distance,canAttack:(a,b)=>distance(a.cell,b.cell)<=a.range,forecast:()=>({damage:4,hitChance:1,counterExpected:0}),alert:{alerted:true},relief:{cells:["9,0"],radius:1}};
 const p=A.plan(args);ck(p.moveTo==="2,0"&&p.targetId==="a"&&p.tauntTargetId==="a","taunt diverts relief and targets source");ck(A.plan({...args,profile:"wait"}).moveTo==="4,0","wait stays");ck(A.plan({...args,profile:"guard",anchor:"4,0",guardRadius:1}).moveTo!=="2,0","guard limits");ck(!A.plan({...args,actor:{...actor,hp:1},recovery:{staRatio:1,restGain:0}}).tauntTargetId,"withdrawal overrides lure");ck(!A.plan({...args,visibleIds:["other"]}).tauntTargetId,"unknown source ignored");ck(!A.plan({...args,units:[actor,{...source,hp:0},other]}).tauntTargetId,"dead source ignored");
 function fixture(roll){
  const input=I.sample(rules,"allA");input.stage.events=[];input.characters.leader.hp=200;input.characters.leader.atk=1;input.characters.partner.hp=200;input.characters.partner.atk=1;input.characters.soldier.ai={profile:"assault",morale:.5,training:.5};input.characters.soldier.move=3;input.characters.reserve.move=0;
  let next=.5;
  const g=I.create(input,{combatFactory:C,rng:()=>next,chooseResponse:async()=>"defend",spawn:p=>{const c=input.characters[p.characterId];return {...c,maxHp:c.hp,sp:3,maxSp:10,skillDefinitions:p.characterId==="partner"?[I.tauntCandidate()]:[]}}});
  return {g,setRoll:()=>next=roll}
 }
 const x=fixture(.1);await x.g.start([{characterId:"partner",cell:"5,1"}]);ck(!x.g.tauntOptions("deploy-partner").length,"no pre-alert taunt");
 await x.g.allyAttack("leader-fixed","a1",true);x.setRoll();const pre=JSON.stringify(x.g.snapshot());ck(x.g.tauntPreview("deploy-partner","a1").chance===65&&JSON.stringify(x.g.snapshot())===pre,"preview pure");
 const outcome=await x.g.tauntAction("deploy-partner","a1");let s=x.g.snapshot();ck(outcome.success&&s.units.find(u=>u.id==="a1").tauntedBy==="deploy-partner","live success");ck(s.units.find(u=>u.id==="deploy-partner").sp===0&&s.units.find(u=>u.id==="deploy-partner").acted,"one SP and action cost");bad(()=>x.g.tauntAction("deploy-partner","a1"),"repeat blocked");
 await x.g.enemyTurn();s=x.g.snapshot();ck(!s.fault&&s.logs.some(l=>l.includes("挑発に反応")),"live reaction");ck(!s.units.some(u=>u.tauntedBy),"expiry");
 const y=fixture(.99);await y.g.start([{characterId:"partner",cell:"5,1"}]);await y.g.allyAttack("leader-fixed","a1",true);y.setRoll();const failed=await y.g.tauntAction("deploy-partner","a1");s=y.g.snapshot();ck(!failed.success&&!s.units.find(u=>u.id==="a1").tauntedBy&&s.units.find(u=>u.id==="deploy-partner").sp===0,"failure consumes action and SP without status");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});