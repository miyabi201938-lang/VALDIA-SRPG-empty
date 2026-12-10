const I=require("./integration-trial.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)};
 let draws=0;const combat=C.create({distance:(a,b)=>Math.abs(Number(a)-Number(b)),terrain:()=>({}),rng:()=>{draws++;return .5}}),stamina=C.stamina,skills=K;
 const actor={id:"e",side:"enemy",cell:"0",hp:100,maxHp:100,atk:20,def:5,agi:5,dex:15,range:1,sp:10,maxSp:10,sta:10,maxSta:10,skillDefinitions:K.armorCandidates()},target={...actor,id:"a",side:"ally",cell:"1",def:20,atk:1};
 const decision=(a=actor,b=target,action="attack",us=[a,b])=>I.chooseEnemyAction({actor:a,target:b,units:us,combat,skills,stamina,planAction:action});
 const before=JSON.stringify([actor,target]);ck(decision().skillIds[0]==="armor_piercing","penetration selected against high defense");ck(draws===0&&JSON.stringify([actor,target])===before,"pure planning");
 ck(decision({...actor,sp:0}).skillIds.length===0,"SP gate");ck(decision(actor,{...target,def:0}).skillIds.length===0,"save SP against unarmored target");
 ck(decision(actor,{...target,hp:1}).skillIds.length===0,"no waste on certain kill");
 const tired={...actor,sta:3},far={...target,cell:"4"};ck(decision(tired,null,"wait",[tired,far]).action==="rest","safe low stamina rests");ck(decision(tired,null,"wait",[tired,target]).action==="wait","threat prevents rest");ck(decision({...tired,sta:4},null,"wait",[far]).action==="wait","threshold");ck(decision({...tired,acted:true},null,"wait",[far]).action==="wait","acted cannot rest");ck(decision(tired,target).action==="attack","attack plan not silently replaced");
 const input=I.sample(rules,"allA");input.stage.events=[];for(const id of ["leader","partner"]){input.characters[id].hp=200;input.characters[id].def=20;input.characters[id].atk=1}input.characters.soldier.atk=20;input.characters.reserve.atk=1;
 const game=I.create(input,{combatFactory:C,skillFactory:K,rng:()=>.5,spawn:p=>{const c=input.characters[p.characterId];return {...c,maxHp:c.hp,sp:10,maxSp:10,skillDefinitions:p.characterId==="soldier"?K.armorCandidates():[]}}});
 await game.start([{characterId:"partner",cell:"5,1"}]);await game.allyAttack("leader-fixed","a1",true);await game.enemyTurn();
 const after=game.snapshot();ck(after.logs.some(s=>s.includes("装甲貫通（SP -4）")),"live enemy skill committed");ck(after.units.find(u=>u.id==="a1").sp===6,"live SP spent once");ck(!after.fault,"live battle continues");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});
