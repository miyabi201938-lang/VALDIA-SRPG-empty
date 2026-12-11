const I=require("./integration-trial.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),S=require("./support-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 const fortify=catalog.find(s=>s.id==="fortify"),def={side:"enemy",hp:20,sp:3,maxSp:10,skillDefinitions:[fortify],ai:{profile:"guard"}};
 const opt={defender:def,defaultResponse:"counter",options:["counter","defend","evade"],skills:K,predict:(r,ids)=>({expectedDamage:ids.length?3:12,killChance:ids.length?0:.2,counterExpected:r==="counter"?2:0})};
 ck(I.chooseEnemyReaction(opt).skills[0]==="fortify","use beneficial registered skill");
 ck(I.chooseEnemyReaction({...opt,defender:{...def,sp:1}}).response==="counter","insufficient SP");
 ck(I.chooseEnemyReaction({...opt,options:["counter","evade"]}).skills.length===0,"legal responses only");
 ck(I.chooseEnemyReaction({...opt,defender:{...def,side:"ally"}}).skills.length===0,"player choice preserved");
 ck(I.chooseEnemyReaction({...opt,predict:()=>({expectedDamage:2,killChance:0,counterExpected:0})}).skills.length===0,"do not waste SP");
 ck(def.sp===3,"pure forecast");
 function fixture(sp,support){
  const input=I.sample(rules,"allA");input.stage.events=[];input.characters.leader.atk=45;input.characters.soldier.hp=60;input.characters.soldier.def=0;input.characters.soldier.ai={profile:"guard"};
  let draws=0;
  const g=I.create(input,{combatFactory:C,skillFactory:K,supportFactory:support?S:null,rng:()=>{draws++;return .5},spawn:p=>{const c=input.characters[p.characterId];return {...c,maxHp:c.hp,sp:p.id==="a1"?sp:3,maxSp:10,skillDefinitions:p.id==="a1"?[fortify]:[]}}});
  return {g,draws:()=>draws};
 }
 for(const supported of [false,true]){
  const {g,draws}=fixture(3,supported);await g.start([{characterId:"partner",cell:"5,1"}]);
  if(supported){const before=JSON.stringify(g.snapshot()),n=draws(),p=g.battlePreview("leader-fixed","a1");ck(p.response==="defend"&&p.reactionIds.includes("fortify"),"shared forecast selects fortify");ck(JSON.stringify(g.snapshot())===before&&draws()===n,"preview does not consume");}
  await g.allyAttack("leader-fixed","a1",false,[],supported?{}:null);
  const a=g.snapshot().units.find(u=>u.id==="a1");
  ck(a.sp===1&&!a.acted,"single SP charge without enemy main action "+supported);
  ck(g.snapshot().logs.some(l=>l.includes("堅守")),"skill log "+supported);
 }
 const {g}=fixture(1,true);await g.start([{characterId:"partner",cell:"5,1"}]);ck(!g.battlePreview("leader-fixed","a1").reactionIds.length,"actual SP gate");
 return checks;
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});