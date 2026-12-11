const I=require("./integration-trial.js"),C=require("./combat-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=(f,n)=>{let ok=false;try{f()}catch{ok=true}ck(ok,n)};
 const skill=id=>{const s=catalog.find(v=>v.id===id),who=s.characterIds[0];return {...s,id:id+"--"+who,sourceSkillId:id}},m=skill("mira_resolve"),l=skill("lucas_courage"),dist=(a,b)=>Math.abs(Number(a)-Number(b));
 const mira={id:"m",characterId:"mira",side:"ally",hp:20,sp:2,cell:"0",currentMorale:.6,skillDefinitions:[m]},lucas={id:"l",characterId:"lucas",side:"ally",hp:20,sp:4,cell:"1",currentMorale:.8,skillDefinitions:[l]},ally={...mira,id:"friend",cell:"2",currentMorale:.95},far={...ally,id:"far",cell:"4"},dead={...ally,id:"dead",hp:0},enemy={...ally,id:"enemy",side:"enemy"};
 ck(I.personalMoralePlan(mira,m.id,[mira,lucas],dist).targets[0].after===.9,"Mira at boundary restores self");
 bad(()=>I.personalMoralePlan({...mira,currentMorale:.601},m.id,[],dist),"Mira threshold");
 bad(()=>I.personalMoralePlan({...mira,sp:1},m.id,[],dist),"SP gate");
 bad(()=>I.personalMoralePlan({...mira,acted:true},m.id,[],dist),"action gate");
 bad(()=>I.personalMoralePlan({...mira,characterId:"lucas"},m.id,[],dist),"character gate");
 const all=[mira,lucas,ally,far,dead,enemy],before=JSON.stringify(all),p=I.personalMoralePlan(lucas,l.id,all,dist);
 ck(p.targets.length===2&&p.targets[0].id==="m"&&p.targets[0].after===.75&&p.targets[1].after===1,"Lucas area, clamp and exclusions");
 ck(JSON.stringify(all)===before,"pure forecast");
 bad(()=>I.personalMoralePlan({...lucas,currentMorale:.799},l.id,all,dist),"Lucas threshold");
 bad(()=>I.personalMoralePlan(lucas,l.id,[lucas,{...mira,currentMorale:1}],dist),"no wasted action");
 const input=I.sample(rules,"allA");input.stage.events=[];input.characters.mira={...input.characters.leader,ai:{morale:.4,training:.5}};input.characters.lucas={...input.characters.partner,ai:{morale:.85,training:.5}};
 input.stage.placements.find(v=>v.id==="leader-fixed").characterId="mira";input.stage.deployment.required=["mira","lucas"];input.stage.defeat.characterId="mira";input.availableIds=["mira","lucas"];input.levels={mira:10,lucas:10};
 let draws=0;const g=I.create(input,{combatFactory:C,rng:()=>{draws++;return .5},spawn:p=>{const x=input.characters[p.characterId];return {...x,maxHp:x.hp,sp:p.characterId==="lucas"?4:3,maxSp:10,skillDefinitions:p.characterId==="mira"?[m]:p.characterId==="lucas"?[l]:[]}}});
 await g.start([{characterId:"lucas",cell:"5,1"}]);const mid="leader-fixed",lid=g.snapshot().units.find(v=>v.characterId==="lucas").id;
 const cmd={kind:"personal_morale",id:m.id},old=JSON.stringify(g.snapshot());ck(g.actionOptions(mid).personalMorale.some(x=>x.id===m.id),"Mira menu");ck(g.actionPreview(mid,cmd).targets[0].after===.7&&JSON.stringify(g.snapshot())===old&&draws===0,"live pure preview");
 await g.executeAction(mid,cmd);let state=g.snapshot(),mu=state.units.find(u=>u.id===mid);ck(mu.currentMorale===.7&&mu.acted&&mu.sp===1,"Mira live cost and gain");
 const p2=g.actionPreview(lid,{kind:"personal_morale",id:l.id});ck(p2.targets.some(t=>t.id===mid&&t.after===.85),"Lucas supports Mira");
 await g.executeAction(lid,{kind:"personal_morale",id:l.id});state=g.snapshot();ck(state.units.find(u=>u.id===mid).currentMorale===.85&&state.units.find(u=>u.id===lid).sp===0&&state.units.find(u=>u.id===lid).acted,"Lucas live cost once");ck(draws===0,"no RNG");
 return checks;
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});