// Workbench: terrain v2, legacy map overrides, class combat/actual attack.
const E=require("../terrain-effects/engine.js"),R=require("../terrain-effects/terrain-draft.json"),C=require("./combat-rules.js"),I=require("./integration-trial.js");
const same=(a,b,n)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(n+": "+JSON.stringify([a,b]))};
async function tests(){
 let count=0;
 const ck=(a,b,n)=>{same(a,b,n);count++};
 const tuple=(id,cls,override)=>{const e=E.resolve({ground:id,override},R.definitions,cls);return [e.moveCost,e.defensePercent,e.avoidBonus,e.hitBonus,e.defenseBonus]};
 for(const cls of ["infantry","mobile","heavy","cavalry","archer","tactician"])for(const id of Object.keys(R.definitions)){const v=E.resolve({ground:id},R.definitions,cls);ck(Number.isSafeInteger(v.moveCost)&&v.moveCost>=1,true,id+cls)}
 for(const [id,cls,w] of [["fort","infantry",[1,15,10,0,0]],["fort","archer",[1,15,10,5,0]],["fort","tactician",[1,15,10,5,0]],["forest","cavalry",[3,0,-5,-10,0]],["forest","mobile",[1,5,15,0,0]],["forest","tactician",[2,5,10,-5,0]],["deepForest","heavy",[4,10,5,-10,0]]])ck(tuple(id,cls),w,id+cls);
 ck(tuple("fort","archer",{defenseBonus:2,hitBonus:0}),[1,0,10,0,2],"legacy fixed override");
 ck(tuple("fort","archer",{defensePercent:5}),[1,5,10,5,0],"percentage override");
 ck(E.resolve({ground:"forest",middle:["road"]},R.definitions,"cavalry").moveCost,1,"road cost");
 ck(E.resolve({ground:"river",objects:["bridge"]},R.definitions,"cavalry").canEnter,true,"bridge");
 ck(E.resolve({ground:"plain",objects:["wall"]},R.definitions,"mobile").canEnter,false,"wall");
 const c=C.create({distance:(a,b)=>a===b?0:1,terrain:(k,cls)=>E.resolve({ground:k},R.definitions,cls),rng:()=>.1});
 const a={id:"a",side:"ally",cell:"forest",hp:80,atk:50,def:10,dex:10,agi:10,range:1,terrainClassId:"cavalry"},b={id:"b",side:"enemy",cell:"fort",hp:80,atk:20,def:20,dex:10,agi:10,range:1,terrainClassId:"heavy"};
 const p=c.forecast(a,b,"counter");ck([p.hit,p.damage,p.terrainDefensePercent,p.terrainHit],[60,27,15,-10],"combat");
 ck([p.counter.terrainHit,p.counter.terrainDefensePercent],[0,0],"counter terrain");
 const sure=c.forecast(a,b,"evade",{guaranteedHit:true});ck([sure.hit,sure.evade,sure.damage],[100,0,27],"sure hit");
 const input=I.sample(R,"allA");input.rules.bindings.forest_test="forest";input.rules.bindings.fort_test="fort";
 input.stage.map.cells["5,2"]="forest_test";input.stage.map.cells["4,2"]="fort_test";delete input.stage.map.terrainOverrides["4,2"];
 input.characters.leader.terrainClassId="cavalry";input.characters.soldier.terrainClassId="heavy";
 const game=I.create(input,{combatFactory:C,rng:()=>.5});await game.start([{characterId:"partner",cell:"5,1"}]);
 const pred=game.prediction("leader-fixed","a1");ck([pred.hit,pred.damage,pred.terrainHit,pred.terrainDefensePercent],[72,11,-10,15],"stage class terrain forecast");
 ck(game.snapshot().units.find(u=>u.id==="leader-fixed").terrainClassId,"cavalry","runtime class affinity");
 await game.allyAttack("leader-fixed","a1",false);ck(game.snapshot().units.find(u=>u.id==="a1").hp,18-pred.damage,"actual class terrain damage");
 return count;
}
module.exports=tests;
if(require.main===module)tests().then(n=>console.log(n+" PASS")).catch(e=>{console.error(e);process.exitCode=1});
