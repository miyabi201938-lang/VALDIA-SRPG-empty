const I=require("./integration-trial.js"),C=require("./combat-rules.js"),P=require("./passive-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=(f,n)=>{let ok=false;try{f()}catch{ok=true}ck(ok,n)};
 const defs=catalog.filter(s=>["false_report","morale_intimidate","taunt"].includes(s.id)),a={id:"a",side:"ally",cell:"0",hp:20,sp:3,skillDefinitions:defs},b={id:"b",side:"enemy",cell:"1",hp:20,currentMorale:.5,ai:{training:.5}},dist=(a,b)=>Math.abs(Number(a)-Number(b));
 const learned=P.change(P.initial("tactician",20),{type:"learn",id:"tactic_resistance"});ck(learned.ok,"selectable passive");
 const resistant=P.attach({...b},learned.state);
 ck(I.falseReportPlan(a,b,dist).chance===65&&I.falseReportPlan(a,resistant,dist).chance===50,"false report resistance");
 ck(I.tauntPlan(a,resistant,dist).chance===50,"taunt resistance");
 ck(Math.abs(I.moraleTacticPlan(a,resistant,"morale_intimidate",dist).after-.3875)<.001,"intimidation resistance");
 ck(I.moraleTacticPlan(a,b,"morale_intimidate",dist).after===.35,"unlearned unchanged");
 bad(()=>I.falseReportPlan(a,{...b,falseReport:true},dist),"no stacking");bad(()=>I.falseReportPlan({...a,sp:2},b,dist),"SP gate");bad(()=>I.falseReportPlan(a,{...b,cell:"4"},dist),"range gate");
 function fixture(){
  const input=I.sample(rules,"split");input.stage.events=[];input.stage.map.objects=[];input.stage.map.terrainOverrides={};
  input.stage.placements.find(u=>u.id==="a2").cell="0,0";input.stage.placements.find(u=>u.id==="b1").cell="4,1";
  input.stage.groups[1].start={mode:"all",delayRounds:0,conditions:[{type:"groupLoss",groupId:"A",percent:50}]};input.stage.groups[1].mission={profile:"assault",reliefGroupId:"A",reliefRadius:1};
  input.characters.leader.atk=100;input.characters.leader.dex=30;input.characters.leader.hp=200;input.characters.partner.hp=200;input.characters.partner.atk=1;input.characters.soldier.move=0;input.characters.reserve.move=0;input.characters.reserve.hp=200;input.characters.reserve.ai={morale:.5,training:.5};
  let roll=.5;const game=I.create(input,{combatFactory:C,rng:()=>roll,chooseResponse:async()=>"defend",spawn:p=>{const x=input.characters[p.characterId];return {...x,maxHp:x.hp,sp:3,maxSp:10,skillDefinitions:p.characterId==="partner"?defs:[]}}});return {game,set:v=>roll=v}
 }
 for(const success of [true,false]){
  const {game:g,set}=fixture(),id="deploy-partner",cmd={kind:"false_report",target:"b1"};
  await g.start([{characterId:"partner",cell:"5,1"}]);ck(!g.falseReportOptions(id).length,"unalerted excluded "+success);
  await g.allyAttack("leader-fixed","a1",false);ck(g.snapshot().units.find(u=>u.id==="a1").hp===0,"activate reserve "+success);
  const before=JSON.stringify(g.snapshot());ck(g.falseReportOptions(id).length===1&&g.actionPreview(id,cmd).targetId==="b1","only pending relief target "+success);ck(JSON.stringify(g.snapshot())===before,"preview pure "+success);
  set(success?0:.99);const out=await g.executeAction(id,cmd);let s=g.snapshot();ck(out.success===success&&!!s.units.find(u=>u.id==="b1").falseReport===success,"result "+success);ck(s.units.find(u=>u.id===id).sp===0&&s.units.find(u=>u.id===id).acted,"cost once "+success);
  set(.5);await g.enemyTurn();s=g.snapshot();ck(!s.fault&&s.phase==="ally"&&!s.units.some(u=>u.falseReport),"turn expiry "+success);
  ck(s.logs.some(l=>l.includes("A部隊救援"))===!success,"relief only suspended on success "+success);
  if(success){await g.enemyTurn();s=g.snapshot();ck(s.logs.some(l=>l.includes("A部隊救援")),"relief resumes next turn")}
 }
 return checks;
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});