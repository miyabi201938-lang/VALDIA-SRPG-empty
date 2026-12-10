const I=require("./integration-trial.js"),C=require("./combat-rules.js"),P=require("./passive-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)};
 const distance=(a,b)=>Math.abs(Number(a)-Number(b)),combat=C.create({distance,terrain:()=>({})}),stamina=C.stamina;
 const actor={id:"e",name:"enemy",side:"enemy",cell:"0",hp:20,maxHp:20,range:1,sp:10,passiveClassId:"tactician",sta:10,maxSta:10};
 const enemy={...actor,id:"a",side:"ally",cell:"2",sta:5},friend={...actor,id:"f",cell:"3",sta:1};
 const args={actor,units:[actor,enemy,friend],distance,stamina,passiveFactory:P,cells:["0","1","2","3","4"]};
 const before=JSON.stringify(args.units),f=I.chooseEnemyFatigue(args);
 ck(f.id==="encourage"||f.id==="reorganize_line","fatigue action chosen");ck(f.targets.some(t=>t.id==="f"),"recover same side");ck(JSON.stringify(args.units)===before,"fatigue pure");
 ck(!I.chooseEnemyFatigue({...args,actor:{...actor,sp:0}}),"SP gate");ck(!I.chooseEnemyFatigue({...args,actor:{...actor,acted:true}}),"acted gate");ck(!I.chooseEnemyFatigue({...args,units:[actor]}),"empty targets");ck(!I.chooseEnemyFatigue({...args,actor:{...actor,passiveClassId:"infantry"}}),"class gate");
 const threat={...enemy,cell:"1"},route={distance:new Map([["0",0],["1",1],["2",2],["4",3],["-1",1]])};
 ck(I.chooseEnemyCanto({actor,units:[actor,threat],combat,route})==="-1","retreat nearest safe unoccupied tile");
 ck(I.chooseEnemyCanto({actor,units:[actor],combat,route})===null,"no pointless movement");
 ck(I.chooseEnemyCanto({actor:{...actor,hp:0},units:[actor,threat],combat,route})===null,"dead cannot move");
 ck(I.chooseEnemyCanto({actor,units:[actor,threat],combat,route:{distance:new Map([["0",0],["2",2]])}})===null,"no improvement");
 // Inject starting STA only in test setup; actual turn recovery and rest use the original functions.
 const input=I.sample(rules,"allA");input.stage.events=[];input.characters.reserve.move=0;
 const factory={...C,stamina:{...stamina,init(u){stamina.init(u);if(u.characterId==="reserve")u.sta=1;return u}}};
 const game=I.create(input,{combatFactory:factory,rng:()=>.5});
 await game.start([{characterId:"partner",cell:"5,1"}]);await game.allyAttack("leader-fixed","a1",true);await game.enemyTurn();
 const after=game.snapshot(),reserve=after.units.find(u=>u.id==="b1");
 ck(after.logs.some(s=>s.includes("試験予備兵 休息（STA +3）")),"live enemy rest");ck(reserve.sta===5&&reserve.acted,"rest once after turn recovery");ck(!after.fault,"live turn completes");
 // Fatigue and canto: same production enemy turn, controlled test character loadouts.
 const input2=I.sample(rules,"allA");input2.stage.events=[];input2.characters.reserve.move=0;
 for(const id of ["leader","partner"]){input2.characters[id].hp=200;input2.characters[id].atk=1}
 const factory2={...C,stamina:{...stamina,init(u){stamina.init(u);if(u.id==="a2")u.sta=2;return u}}};
 const game2=I.create(input2,{combatFactory:factory2,passiveFactory:P,rng:()=>.5,spawn:p=>{const c=input2.characters[p.characterId];return {...c,maxHp:c.hp,sp:10,maxSp:10,passiveIds:p.id==="a1"?["canto"]:[],passiveClassId:p.id==="b1"?"tactician":"infantry"}}});
 await game2.start([{characterId:"partner",cell:"5,1"}]);await game2.allyAttack("leader-fixed","a1",true);await game2.enemyTurn();
 const after2=game2.snapshot();
 ck(after2.logs.some(s=>s.includes("試験兵 再移動")),"live canto");const a1=after2.units.find(u=>u.id==="a1");ck(a1.moveCostUsed<=a1.move&&a1.acted,"canto within budget");
 ck(after2.logs.some(s=>s.includes("試験予備兵 激励")||s.includes("試験予備兵 戦線再編")),"live fatigue");ck(after2.units.find(u=>u.id==="b1").sp<10,"fatigue SP spent");ck(!after2.fault,"live stage2 turn completes");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});