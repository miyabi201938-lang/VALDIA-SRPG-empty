const I=require("./integration-trial.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),B=require("./area-battle.js"),Q=require("./area-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)};
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(p=>p.id==="a2").cell="4,1";input.characters.leader.atk=60;input.characters.soldier.hp=80;input.characters.soldier.def=0;input.characters.soldier.ai={profile:"guard"};
 const fortify=catalog.find(s=>s.id==="fortify"),def={id:"test-area",name:"範囲試験",spCost:3,multiplier:1,area:{shape:"targetRadius",minRange:1,maxRange:2,size:1,targetSide:"enemy",includeSelf:false}};
 let rolls=0;const g=I.create(input,{combatFactory:C,skillFactory:K,areaFactory:B,areaGeometry:Q,areaDefinitions:{leader:[def]},rng:()=>{rolls++;return .5},spawn:p=>{const c=input.characters[p.characterId];return {...c,maxHp:c.hp,sp:p.id==="a2"?1:3,maxSp:10,skillDefinitions:p.characterId==="soldier"?[fortify]:[]}}});
 await g.start([{characterId:"partner",cell:"5,1"}]);
 const id="leader-fixed",before=JSON.stringify(g.snapshot()),p=g.areaPrediction(id,def.id,"4,2"),a=p.targets.find(t=>t.id==="a1"),b=p.targets.find(t=>t.id==="a2");
 ck(!!a&&!!b,"two targets");
 ck(a.response==="defend"&&a.reactionIds.includes("fortify")&&a.reactionCost===2,"legal target auto-defends");
 ck(b.reactionIds.length===0&&b.reactionCost===0,"low SP target retains default");
 ck(JSON.stringify(g.snapshot())===before&&rolls===0,"pure forecast");
 const out=await g.areaAttack(id,def.id,"4,2",false,{}),s=g.snapshot(),u=s.units.find(u=>u.id==="a1"),v=s.units.find(u=>u.id==="a2");
 ck(out.accepted&&out.targets.length===2,"confirmed two target attack");
 ck(u.sp===1&&v.sp===1,"each target pays only its own legal reaction");
 ck(!u.acted&&!v.acted,"defense does not consume main action");
 ck(s.units.find(u=>u.id===id).sp===0,"area cost once");
 ck(s.logs.filter(l=>l.includes("堅守")).length===1,"single skill log");
 ck(u.hp>v.hp,"defended target takes less damage");
 return checks;
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});