const I=require("./integration-trial.js"),C=require("./combat-rules.js"),A=require("../enemy-ai/engine.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)},distance=(a,b)=>Math.abs(parseInt(a)-parseInt(b));
 const actor={id:"e",side:"enemy",cell:"2,0",hp:20,maxHp:20,move:2,range:1},hostile={id:"a",side:"ally",cell:"1,0",hp:20,maxHp:20,range:1},friend={id:"f",side:"enemy",cell:"5,0",hp:20,maxHp:20,range:1};
 const reach={distance:new Map([["2,0",0],["3,0",1],["4,0",2]]),previous:new Map([["3,0","2,0"],["4,0","3,0"]])};
 const args={actor,units:[actor,hostile,friend],visibleIds:["a"],reachable:reach,distance,canAttack:(a,b)=>distance(a.cell,b.cell)<=a.range,forecast:()=>({damage:8,hitChance:1,counterExpected:0,expectedDamage:8}),alert:{alerted:true},terrain:k=>({defensePercent:k==="4,0"?15:0}),recovery:{staRatio:.2,restGain:.3}};
 const plan=x=>A.plan({...args,...x}),before=JSON.stringify(args.units),p=plan();
 ck(p.action==="rest"&&p.moveTo==="4,0"&&p.recoveryMode==="fatigue","safe fortified rest");ck(JSON.stringify(args.units)===before,"pure plan");
 ck(plan({profile:"wait"}).moveTo==="2,0"&&plan({profile:"wait"}).action!=="rest","stationary personality stays under threat");
 ck(plan({profile:"guard",anchor:"2,0",guardRadius:1}).moveTo==="3,0","guard boundary");
 ck(plan({alert:{alerted:false}}).reason==="未警戒","alert gate");
 ck(plan({actor:{...actor,aiWithdrawal:"fatigue"},recovery:{staRatio:.5,restGain:.3}}).recoveryMode==="fatigue","fatigue hysteresis");
 ck(plan({actor:{...actor,aiWithdrawal:"fatigue"},recovery:{staRatio:.7,restGain:.3}}).recoveryMode===null,"resume after recovery");
 ck(plan({actor:{...actor,hp:2},fallback:"4,0",recovery:{staRatio:1,restGain:0}}).moveTo==="4,0"&&plan({actor:{...actor,hp:2},fallback:"4,0",recovery:{staRatio:1,restGain:0}}).recoveryMode==="injury","wounded assault tactical fallback");
 ck(plan({visibleIds:[],profile:"wait"}).action==="rest","unseen hostile not considered by planner");
 const input=I.sample(rules,"allA");input.stage.events=[];input.characters.leader.hp=200;input.characters.leader.atk=1;input.characters.reserve.move=0;input.characters.soldier.move=3;
 const factory={...C,stamina:{...C.stamina,init(u){C.stamina.init(u);if(u.id==="a1")u.sta=1;return u}}};
 const game=I.create(input,{combatFactory:factory,rng:()=>.5,chooseResponse:async()=>"defend"});
 await game.start([{characterId:"partner",cell:"6,1"}]);await game.allyAttack("leader-fixed","a1",true);await game.enemyTurn();
 let s=game.snapshot(),u=s.units.find(u=>u.id==="a1");ck(!s.fault&&s.phase==="ally","actual enemy turn");ck(u.aiWithdrawal==="fatigue"&&u.cell!=="4,2"&&u.acted,"live withdrawal move");ck(s.logs.some(l=>l.includes("戦術的後退（疲労）"))&&s.logs.some(l=>l.includes("休息（STA +3）")),"live rest committed");ck(u.sta>=3&&u.moveCostUsed<=u.move,"STA and movement bound");
 for(let k=0;k<3&&!game.snapshot().result;k++){await game.enemyTurn();if(game.snapshot().units.find(x=>x.id==="a1").aiWithdrawal===null)break}
 s=game.snapshot();ck(s.logs.some(l=>l.includes("戦線復帰"))&&!s.fault,"live recovery and return");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});