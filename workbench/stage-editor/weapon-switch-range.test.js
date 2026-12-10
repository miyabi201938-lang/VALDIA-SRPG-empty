const I=require("./integration-trial.js"),C=require("./combat-rules.js"),P=require("./passive-rules.js"),rules=require("../terrain-effects/terrain-draft.json");
async function tests(){
 const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},input=I.sample(rules,"allA");
 input.stage.events=[];input.stage.placements[0].level=30;
 // Synthetic mixed-weapon profile exercises the range contract independently of current class restrictions.
 const sword={id:"sword",name:"剣",weaponType:"sword",atk:14,minRange:1,range:1,hitPt:0,criticalPt:0},bow={id:"bow",name:"弓",weaponType:"bow",atk:12,minRange:2,range:3,hitPt:5,criticalPt:0};
 const spawn=p=>{const c=input.characters[p.characterId],u={...c,maxHp:c.hp,sp:3,maxSp:10};return p.characterId==="leader"?{...u,weaponProfiles:[sword,bow],weaponId:"sword",weaponType:"sword",minRange:1,passiveIds:["long_range"]}:u};
 const game=I.create(input,{spawn,combatFactory:C,passiveFactory:P,zocEnabled:true});
 await game.start([{characterId:"partner",cell:"5,1"}]);const id="leader-fixed",u=()=>game.snapshot().units.find(x=>x.id===id);
 ck(game.zocSources("enemy","4,2").includes(id),"melee ZOC before switch");ck(game.targets(id).includes("a1"),"adjacent sword target");
 game.switchWeapon(id,"bow");ck(u().range===4&&u().minRange===2,"range passive recomputed");ck(!game.zocSources("enemy","4,2").includes(id),"bow removes melee ZOC");ck(!game.targets(id).includes("a1")&&game.targets(id).includes("a2"),"attack targets recalculate");
 game.switchWeapon(id,"sword");ck(u().range===1&&game.zocSources("enemy","4,2").includes(id),"sword restores range and ZOC");
 game.switchWeapon(id,"bow");ck(u().range===4,"range does not stack");
 return checks
}
tests().then(t=>console.log(t.length+" PASS",t)).catch(e=>{console.error(e);process.exitCode=1});