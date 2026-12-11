const I=require("./integration-trial.js"),A=require("../enemy-ai/engine.js"),B=require("./area-battle.js"),G=require("./area-rules.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 const area={id:"area-test",name:"試験範囲攻撃",spCost:3,multiplier:1,area:{shape:"targetRadius",minRange:1,maxRange:3,size:1,targetSide:"enemy",includeSelf:false}};
 const cellDist=G.create({cols:8,rows:5}).distance;
 const unit=(id,side,cell,extra={})=>({id,side,cell,characterId:"reserve",hp:60,maxHp:60,range:1,move:0,sp:3,atk:35,def:1,dex:15,agi:1,...extra});
 const a=unit("a","enemy","4,1"),b=unit("b","ally","5,1"),c=unit("c","ally","5,2"),friend=unit("friend","enemy","4,2");
 const combat=C.create({distance:cellDist,terrain:()=>({}),rng:()=>.5}),areaBattle=B.create({area:G.create({cols:8,rows:5}),combat,definitions:{reserve:[area]}});
 const before=JSON.stringify([a,b,c,friend]),opts=I.enemyAreaOptions(a,[b,c,friend],areaBattle);
 ck(opts.length>0&&opts.every(p=>p.targetCount===2),"known opposing cluster only");ck(JSON.stringify([a,b,c,friend])===before,"pure planning");
 ck(!I.enemyAreaOptions(a,[b],areaBattle).length&&!I.enemyAreaOptions({...a,sp:2},[b,c],areaBattle).length,"single or insufficient SP");ck(!I.enemyAreaOptions({...a,characterId:"untrained"},[b,c],areaBattle).length,"no unlearned area");
 const input={actor:a,units:[a,b,c,friend],visibleIds:["b","c"],reachable:{distance:new Map([[a.cell,0]]),previous:new Map()},distance:cellDist,canAttack:(x,y)=>cellDist(x.cell,y.cell)<=x.range,forecast:()=>({damage:8,hitChance:1,counterExpected:0}),alert:{alerted:true},profile:"assault",areaOptions:(x,foes)=>I.enemyAreaOptions(x,foes,areaBattle)};
 ck(A.plan(input).action==="area","area wins against weaker single");
 ck(A.plan({...input,visibleIds:["b"]}).action!=="area","no hidden target scoring");
 ck(A.plan({...input,alert:{alerted:false}}).action==="wait","alert");
 ck(A.plan({...input,actor:{...a,currentMorale:.1}}).action!=="area","panic");
 ck(A.plan({...input,actor:{...a,tauntedBy:"b"}}).action!=="area","taunt");
 ck(A.plan({...input,relief:{cells:["0,0"],radius:0}}).action!=="area","relief");
 ck(A.plan({...input,forecast:()=>({damage:60,hitChance:1,counterExpected:0}),areaOptions:()=>[{abilityId:"area-test",anchor:"5,1",targetCount:2,damageRatio:.01,kills:0,counterRatio:1,cost:3}]}).action==="attack","strong single wins over poor area");
 const i=I.sample(rules,"allA");i.stage.events=[];i.stage.map.objects=[];i.stage.map.terrainOverrides={};i.stage.placements.find(u=>u.id==="a2").cell="0,0";i.stage.placements.find(u=>u.id==="b1").cell="4,1";i.characters.leader.hp=200;i.characters.leader.atk=1;i.characters.partner.hp=200;i.characters.partner.atk=1;i.characters.soldier.move=0;i.characters.soldier.hp=200;i.characters.reserve.move=0;i.characters.reserve.hp=200;i.characters.reserve.atk=60;i.characters.reserve.dex=30;
 const asked=[],g=I.create(i,{combatFactory:C,skillFactory:K,areaFactory:B,areaGeometry:G,areaDefinitions:{reserve:[area]},rng:()=>.5,chooseResponse:async info=>{asked.push(info.defender.id);return "defend"},spawn:p=>{const x=i.characters[p.characterId];return {...x,maxHp:x.hp,range:p.characterId==="soldier"?0:x.range,sp:3,maxSp:10,skillDefinitions:[]}}});
 await g.start([{characterId:"partner",cell:"5,1"}]);await g.allyAttack("leader-fixed","a1",true);const old=g.snapshot();await g.enemyTurn();const s=g.snapshot(),actor=s.units.find(u=>u.id==="b1");
 ck(!s.fault&&s.phase==="ally"&&actor.acted&&actor.sp===0,"live shared cost");
 ck(s.logs.filter(v=>v.includes("試験範囲攻撃")).length===1,"one area execution");
 ck(asked.includes("leader-fixed")&&asked.includes("deploy-partner"),"player chooses each target defense");
 ck(s.units.filter(u=>u.side==="ally").every(u=>u.hp<old.units.find(v=>v.id===u.id).hp&&!u.acted),"both take damage, player control");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});