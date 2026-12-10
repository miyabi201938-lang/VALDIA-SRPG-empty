const I=require("./integration-trial.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)},defs=ids=>catalog.filter(s=>ids.includes(s.id));
 const a={id:"e",side:"enemy",hp:20,maxHp:20,range:2,sp:2,maxSp:10,moved:false,acted:false,movedSteps:0,skillDefinitions:defs(["forced_march","long_shot"])},c=C.create({distance:(a,b)=>Math.abs(+a-+b),terrain:()=>({})});
 const v=I.enemySkillVariants(a,K,c);ck(v.length===2&&v.some(x=>x.kind==="move"&&x.moveAdd===2)&&v.some(x=>x.kind==="range"&&x.rangeAdd===1),"catalog variants");
 ck(I.enemySkillVariants({...a,sp:1},K,c).length===0,"SP gate");ck(I.enemySkillVariants({...a,moved:true,movedSteps:1},K,c).length===0,"moved gate");ck(I.enemySkillVariants({...a,acted:true},K,c).length===0,"acted gate");ck(I.enemySkillVariants({...a,range:0},K,c).every(x=>x.kind!=="range"),"no unarmed range");
 function fixture(kind,profile="assault",sp=2){
  const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(u=>u.id==="a2").cell="5,3";input.stage.placements.find(u=>u.id==="a1").cell="2,2";input.stage.placements.find(u=>u.id==="a1").characterId="special";input.stage.deployment.cells=input.stage.deployment.cells.filter(k=>k!=="5,3");input.stage.map.terrainOverrides={};
  input.characters.special={...input.characters.soldier,name:"特殊兵",move:kind==="move"?1:0,range:kind==="move"?1:2,atk:24,dex:15,ai:{profile,training:.5,morale:1}};
  for(const k of ["leader","partner"])Object.assign(input.characters[k],{hp:200,atk:1,def:2});
  input.characters.reserve.move=0;input.characters.soldier.move=0;
  return I.create(input,{combatFactory:C,skillFactory:K,rng:()=>.5,spawn:p=>{const x=input.characters[p.characterId];return {...x,maxHp:x.hp,sp:p.id==="a1"?sp:0,maxSp:10,skillDefinitions:p.id==="a1"?defs([kind==="move"?"forced_march":"long_shot"]):[]}}})
 }
 async function run(kind,profile,sp){const g=fixture(kind,profile,sp);await g.start([{characterId:"partner",cell:"6,1"}]);await g.allyAttack("leader-fixed","a2",true);await g.enemyTurn();return g.snapshot()}
 let s=await run("move"),u=s.units.find(u=>u.id==="a1");
 ck(!s.fault&&s.phase==="ally","move turn completes");ck(s.logs.some(l=>l.includes("特殊兵 強行軍（SP -2）")),"live forced march "+s.logs.join("|"));ck(u.sp===0&&u.moveCostUsed>u.move&&u.moveCostUsed<=u.move+2,"extended movement once");
 s=await run("move","wait");u=s.units.find(u=>u.id==="a1");ck(u.cell==="2,2"&&u.sp===2,"wait personality never marches");
 s=await run("move","assault",1);u=s.units.find(u=>u.id==="a1");ck(u.moveCostUsed<=u.move&&u.sp===1,"insufficient SP normal route");
 s=await run("range","wait");u=s.units.find(u=>u.id==="a1");ck(!s.fault&&s.phase==="ally","range turn completes");ck(s.logs.some(l=>l.includes("特殊兵 遠射（SP -2）")),"live long shot "+s.logs.join("|"));ck(u.sp===0&&u.cell==="2,2"&&u.range===2&&u.acted,"range temporary and SP once");
 s=await run("range","wait",1);u=s.units.find(u=>u.id==="a1");ck(u.sp===1&&!s.logs.some(l=>l.includes("特殊兵 遠射")),"insufficient SP no long shot");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});