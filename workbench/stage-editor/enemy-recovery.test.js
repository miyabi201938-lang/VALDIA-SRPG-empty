const I=require("./integration-trial.js"),C=require("./combat-rules.js"),K=require("./skill-rules.js"),P=require("./passive-rules.js"),rules=require("../terrain-effects/terrain-draft.json"),catalog=require("../../tools/character-skills/catalog.json").skills;
async function tests(){
 const checks=[],ck=(x,n)=>{if(!x)throw Error("FAIL "+n);checks.push(n)},aid=catalog.find(s=>s.id==="first_aid"),distance=(a,b)=>Math.abs(+a-+b);
 const a={id:"e",side:"enemy",cell:"0",hp:20,maxHp:20,sp:3,acted:false,skillDefinitions:[aid]},b={id:"b",side:"enemy",cell:"1",hp:10,maxHp:40},opts={distance,passiveFactory:P};
 const choose=(actor=a,allies=[b])=>I.enemyRecoveryOptions(actor,allies,opts),before=JSON.stringify([a,b]);
 ck(choose().length===1&&choose()[0].abilityId==="first_aid"&&choose()[0].targetId==="b","learned first aid");ck(JSON.stringify([a,b])===before,"pure planning");
 ck(!choose({...a,sp:2}).length,"SP gate");ck(!choose({...a,acted:true}).length,"acted gate");ck(!choose({...a,skillDefinitions:[]}).length,"unlearned gate");
 ck(!choose(a,[{...b,hp:0},{...b,hp:40},{...b,side:"ally"},{...b,cell:"2"}]).length,"illegal targets excluded");ck(!choose(a,[{...b,hp:39}]).length,"conserve SP for tiny wounds");
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(u=>u.id==="a2").cell="4,1";
 input.characters.leader.atk=9;input.characters.leader.hp=100;input.characters.soldier.move=0;input.characters.soldier.atk=2;input.characters.reserve.move=0;
 const game=I.create(input,{combatFactory:C,skillFactory:K,passiveFactory:P,rng:()=>.5,chooseResponse:async()=>"defend",spawn:p=>{const c=input.characters[p.characterId];return {...c,maxHp:c.hp,sp:p.id==="a2"?3:0,maxSp:10,skillDefinitions:p.id==="a2"?[aid]:[],ai:p.id==="a2"?{profile:"support",training:.5,morale:1}:c.ai}}});
 await game.start([{characterId:"partner",cell:"6,1"}]);await game.allyAttack("leader-fixed","a1",false);let s=game.snapshot(),hp=s.units.find(u=>u.id==="a1").hp;ck(hp>0&&hp<18,"real wounded enemy");
 await game.enemyTurn();s=game.snapshot();let medic=s.units.find(u=>u.id==="a2");ck(!s.fault&&s.phase==="ally","turn completes");ck(s.logs.some(l=>l.includes("応急処置")&&l.includes("SP -3")),"live enemy recovery "+s.logs.join("|"));ck(medic.sp===0&&medic.acted,"SP and action once");ck(s.units.find(u=>u.id==="a1").hp>hp,"ally enemy restored HP "+s.logs.join("|"));ck(!s.experience.events.some(e=>e.actorId==="a2"),"no player EXP for enemy");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});