const I=require("./integration-trial.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 let draws=0;const distance=(a,b)=>Math.abs(Number(a)-Number(b)),combat=C.create({distance,terrain:()=>({}),rng:()=>{draws++;return .5}});
 const actor={id:"e",name:"enemy",side:"enemy",cell:"0",hp:40,maxHp:40,atk:25,def:8,agi:5,dex:15,range:1,sp:10,maxSp:10,sta:10,maxSta:10,skillDefinitions:K.armorCandidates()};
 const strong={...actor,id:"a",side:"ally",cell:"1",hp:40,def:30,atk:25},weak={...actor,id:"b",side:"ally",cell:"-1",hp:6,def:0,atk:1};
 const context={visibleIds:["a","b"],attack:1,risk:1,flank:0,training:.5},args={actor,units:[actor,strong,weak],combat,skills:K,stamina:C.stamina,distance,context,plannedTargetId:"a"},choose=o=>I.chooseEnemyTarget({...args,...o}),before=JSON.stringify(args.units);
 ck(choose().targetId==="b","prefer probable kill to armored target");ck(choose().skillIds.length===0,"do not waste SP on weak target");ck(draws===0&&JSON.stringify(args.units)===before,"planning pure");
 ck(choose({context:{...context,visibleIds:["a"]}}).targetId==="a","visibility respected");ck(choose({context:{...context,visibleIds:["a"]}}).skillIds[0]==="armor_piercing","skill reevaluated on selected target");
 ck(choose({units:[actor,strong,{...weak,hp:0}]}).targetId==="a","dead ignored");ck(choose({units:[actor,strong,{...weak,cell:"3"}]}).targetId==="a","out of range ignored");ck(choose({units:[actor,strong,{...weak,side:"neutral"}]}).targetId==="a","neutral ignored");
 ck(choose({context:{...context,visibleIds:[]}})===null,"no legal target");ck(choose({actor:{...actor,acted:true}})===null,"acted gate");ck(choose({actor:{...actor,hp:0}})===null,"dead actor gate");
 const equal=[actor,{...weak,id:"a",cell:"1"},weak];ck(choose({units:equal,plannedTargetId:"a"}).targetId==="a"&&choose({units:equal,plannedTargetId:"b"}).targetId==="b","tie preserves original target");ck(choose({units:[...equal].reverse(),plannedTargetId:"none"}).targetId==="a","deterministic tie");
 // Force the earlier planning forecast to prefer the armored leader; the real post-move forecast and attack remain unchanged.
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(u=>u.id==="a1").cell="4,1";input.characters.soldier.move=1;input.characters.soldier.atk=25;input.characters.soldier.dex=15;
 Object.assign(input.characters.leader,{hp:100,def:30,atk:1});Object.assign(input.characters.partner,{hp:6,def:0,atk:1});
 const factory={...C,create(opts){const real=C.create(opts);return {...real,forecast(a,b,response,mods){const f=real.forecast(a,b,response,mods);if(a.id==="a1"&&response===undefined){const damage=b.id==="leader-fixed"&&a.cell==="5,1"?100:0;return {...f,damage,hitChance:1,counterExpected:0,expectedDamage:Math.min(b.hp,damage),killChance:damage>=b.hp?1:0}}return f}}}};
 const attacks=[],game=I.create(input,{combatFactory:factory,rng:()=>.5,chooseResponse:async info=>{if(info.attacker.id==="a1")attacks.push(info.defender.id);return "defend"}});
 await game.start([{characterId:"partner",cell:"6,1"}]);await game.allyAttack("leader-fixed","a1",true);await game.enemyTurn();const s=game.snapshot();
 ck(s.units.find(u=>u.id==="a1").cell==="5,1","actual committed movement");ck(s.logs.some(x=>x.includes("攻撃対象再評価 → 試験重装兵")),"live retarget recorded");ck(attacks.length===1&&attacks[0]==="deploy-partner","actual defense prompt targets new unit");ck(!s.fault&&s.phase!=="enemy","enemy turn completes");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});