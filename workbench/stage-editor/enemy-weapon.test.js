// node workbench/stage-editor/enemy-weapon.test.js
"use strict";
const M=require("./model.js"),R=require("./runtime.js"),I=require("./integration-trial.js"),C=require("./combat-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
let n=0;const ok=(v,m)=>{if(!v)throw Error("FAIL "+m);n++},bad=(f,m)=>{let hit=false;try{f()}catch{hit=true}ok(hit,m)};
async function test(){
 const input=I.sample(rules,"allA");input.stage.events=[];input.stage.placements.find(p=>p.id==="a1").enemyWeaponTrait="pierce";input.stage.placements.find(p=>p.id==="a2").enemyWeaponTrait="fatigue";
 ok(JSON.stringify(M.enemyWeaponTraitIds)===JSON.stringify(Object.keys(C.weaponTraits)),"schema matches shared traits");
 const raw=JSON.stringify(input.stage),opened=M.open(JSON.parse(raw),rules,input.characters);
 ok(opened.data.placements.find(p=>p.id==="a1").enemyWeaponTrait==="pierce","roundtrip");
 const final=R.finalizeDeployment(input.stage,[{characterId:"partner",cell:"5,1"}],rules,input.characters,input.availableIds,input.levels);
 ok(final.placements.find(p=>p.id==="a2").enemyWeaponTrait==="fatigue","deployment retains trait");
 for(const trait of M.enemyWeaponTraitIds){const x=JSON.parse(raw);x.placements[1].enemyWeaponTrait=trait;ok(M.open(x,rules,input.characters).data.placements[1].enemyWeaponTrait===trait,"valid "+trait)}
 for(const trait of ["invalid",null,[],3]){const x=JSON.parse(raw);x.placements[1].enemyWeaponTrait=trait;bad(()=>M.open(x,rules,input.characters),"bad trait")}
 const x=JSON.parse(raw);x.placements[0].enemyWeaponTrait="heavy";bad(()=>M.open(x,rules,input.characters),"ally override forbidden");
 const spawn=p=>{const c=input.characters[p.characterId];return {...c,maxHp:c.hp,minRange:1,weaponId:"one",weaponType:"sword",weaponProfiles:[{id:"one",name:"one",weaponType:"sword",atk:c.atk,minRange:1,range:c.range,hitPt:0,criticalPt:0},{id:"two",name:"two",weaponType:"sword",atk:c.atk,minRange:1,range:c.range,hitPt:0,criticalPt:0}],hitPt:0,criticalPt:0,sp:3,maxSp:10}};
 const game=I.create(input,{spawn,combatFactory:C,rng:()=>.5});await game.start([{characterId:"partner",cell:"5,1"}]);
 const a=game.snapshot().units.find(u=>u.id==="a1"),b=game.snapshot().units.find(u=>u.id==="a2"),def=game.snapshot().units.find(u=>u.id==="leader-fixed");
 ok(a.weaponTrait==="pierce"&&a.weaponProfiles.length===1&&a.weaponProfiles[0].weaponTrait==="pierce","one enemy weapon");ok(b.weaponTrait==="fatigue","same character distinct traits");ok(game.snapshot().units.find(u=>u.id==="b1").weaponTrait==="standard","old default");ok(def.weaponProfiles.length===2,"ally two");ok(game.weaponOptions("a1").length===0,"no enemy switching");bad(()=>game.switchWeapon("a1","two"),"reject enemy switch");
 const combat=C.create({distance:()=>1,terrain:()=>({}),rng:()=>.5}),heavy={...def,def:20,hp:40,maxHp:40},strong={...a,atk:30};ok(combat.forecast(strong,heavy,"normal").damage>combat.forecast({...strong,weaponTrait:"standard"},heavy,"normal").damage,"pierce calculation");
 await game.allyAttack("leader-fixed","a1",true);if(game.snapshot().phase==="ally")await game.enemyTurn();ok(game.snapshot().units.find(u=>u.id==="a1").weaponId==="one","enemy never switches");
 console.log(n+" PASS");
}
test().catch(e=>{console.error(e);process.exitCode=1});
