const I=require("./integration-trial.js"),C=require("./combat-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=(f,n)=>{let ok=false;try{f()}catch{ok=true}ck(ok,n)};
 const defs=catalog.filter(s=>["morale_intimidate","morale_rally"].includes(s.id)),a={id:"a",side:"ally",cell:"0",hp:20,sp:3,currentMorale:.85,skillDefinitions:defs},b={id:"b",side:"enemy",cell:"1",hp:20,currentMorale:.5,ai:{training:.5}},c={...b,id:"c",side:"ally",currentMorale:.9},dist=(a,b)=>Math.abs(Number(a)-Number(b)),fear="morale_intimidate",rally="morale_rally";
 ck(defs.length===2,"registered optional tactics");
 const p=I.moraleTacticPlan(a,b,fear,dist);ck(p.after===.35&&b.currentMorale===.5&&a.sp===3,"training resistance and pure preview");
 ck(I.moraleTacticPlan(a,c,rally,dist).after===1,"rally clamps at 100");
 ck(I.moraleTacticPlan({...a,side:"enemy"},{...c,currentMorale:.5},fear,dist).after===.402,"ally resistance");
 bad(()=>I.moraleTacticPlan(a,b,rally,dist),"wrong side");bad(()=>I.moraleTacticPlan(a,a,rally,dist),"no self");bad(()=>I.moraleTacticPlan({...a,sp:2},b,fear,dist),"SP gate");bad(()=>I.moraleTacticPlan({...a,acted:true},b,fear,dist),"action gate");bad(()=>I.moraleTacticPlan(a,{...b,cell:"4"},fear,dist),"range");bad(()=>I.moraleTacticPlan(a,{...c,currentMorale:1},rally,dist),"no wasted rally at max");
 function fixture(){
  const input=I.sample(rules,"allA");input.stage.events=[];input.characters.leader.hp=200;input.characters.leader.atk=1;input.characters.partner.hp=200;input.characters.soldier.ai={profile:"guard",morale:.5,training:.5};let rolls=0;
  const g=I.create(input,{combatFactory:C,rng:()=>{rolls++;return .5},spawn:p=>{const v=input.characters[p.characterId];return {...v,maxHp:v.hp,sp:3,maxSp:10,skillDefinitions:p.characterId==="partner"?defs:[]}}});return {g,rolls:()=>rolls}
 }
 const {g,rolls}=fixture();await g.start([{characterId:"partner",cell:"5,1"}]);const id="deploy-partner";
 ck(!g.actionOptions(id).morale.some(p=>p.id===fear),"no enemy manipulation before alert");
 ck(g.actionOptions(id).morale.some(p=>p.id===rally),"rally available before alert");
 await g.allyAttack("leader-fixed","a1",true);const prior=JSON.stringify(g.snapshot()),n=rolls(),cmd={kind:"morale",id:fear,target:"a1"},plan=g.actionPreview(id,cmd);
 ck(g.actionOptions(id).morale.some(p=>p.id===fear&&p.targetId==="a1"),"existing menu includes intimidation");
 ck(JSON.stringify(g.snapshot())===prior&&rolls()===n,"forecast no RNG or resources");
 const old=g.snapshot().units.find(u=>u.id==="a1");await g.executeAction(id,cmd);let snap=g.snapshot(),target=snap.units.find(u=>u.id==="a1"),actor=snap.units.find(u=>u.id===id);
 ck(target.currentMorale===plan.after&&target.hp===old.hp&&target.sta===old.sta&&target.sp===old.sp,"morale only");
 ck(actor.acted&&actor.sp===0&&rolls()===n,"SP and main action once without RNG");bad(()=>g.executeAction(id,cmd),"repeat rejected");
 const h=fixture().g;await h.start([{characterId:"partner",cell:"5,1"}]);const rp=h.actionPreview(id,{kind:"morale",id:rally,target:"leader-fixed"});await h.executeAction(id,{kind:"morale",id:rally,target:"leader-fixed"});ck(h.snapshot().units.find(u=>u.id==="leader-fixed").currentMorale===rp.after,"rally actual");
 return checks;
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});