// Node.js 22+; node workbench/stage-editor/weapon-traits.test.mjs
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {engine} from "../../tools/character-build-v2/model.js";
import {growthRules} from "../../tools/character-build-v2/growth-rules.js";
import {designer} from "../../tools/character-build-v2/designer.js";
import {registrationRuntime} from "../../tools/character-build-v2/registration-runtime.js";
const require=createRequire(import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const C=require("./combat-rules.js"),B=require("./character-adapter.js"),I=require("./integration-trial.js"),rules=json("../terrain-effects/terrain-draft.json");
const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},bad=(f,n)=>{let rejected=false;try{f()}catch{rejected=true}ck(rejected,n)};
const combat=C.create({distance:()=>1,terrain:()=>({}),rng:()=>.2}),a={id:"a",side:"ally",cell:"0,0",hp:100,atk:40,dex:10,agi:10,def:10,range:1,sta:10},b={...a,id:"b",side:"enemy",def:20};
const f=(trait,response="normal",mods={})=>combat.forecast({...a,weaponTrait:trait},b,response,mods);
ck(f("standard").damage===20,"standard");ck(f("light").damage===16,"light damage");ck(f("light").attackStaCost===.5,"light cost");ck(f("heavy").damage===25,"heavy damage");ck(f("heavy").attackStaCost===1.5,"heavy cost");ck(f("pierce").damage===22,"pierce");ck(f("critical").criticalRate===30,"critical rate");ck(f("critical").hit===60,"critical tradeoff");ck(f("precision").hit===95,"precision");ck(f("counter","normal",{attackKind:"counter"}).damage===26,"counter power");ck(f("counter").damage===16,"counter tradeoff");ck(f("break","defend").damage===11,"guard break");ck(combat.forecast(a,{...b,weaponTrait:"guard"},"normal").damage===17,"guard");ck(f("fatigue").weaponFatigueOnHit===.4,"fatigue amount");ck(combat.resolvePrimary({...a,weaponTrait:"fatigue"},b,"normal").first.extraFatigue===.4,"fatigue hit");ck(!combat.resolvePrimary({...a,weaponTrait:"fatigue"},b,"normal",{forceMiss:true}).first.extraFatigue,"fatigue miss");
const u={...a,weaponTrait:"light"},t={...b,weaponTrait:"heavy"};C.stamina.exchange([u,t],[u.id]);ck(u.sta===9.5&&t.sta===9,"attack cost vs defend cost");C.stamina.adjust(u,-.4);ck(u.sta===9.1,"decimal stamina");ck(C.stamina.read(u).penalty===8,"fractional penalty");ck(C.stamina.project(u,-.5).sta===8.6&&u.sta===9.1,"pure projection");
const catalog=json("../../tools/class-equipment/catalog.json"),skills=json("../../tools/character-skills/catalog.json").skills,G=growthRules(),D=designer(catalog,skills,engine,G),R=registrationRuntime(catalog,skills,engine,G),entry=json("../../tools/character-build-v2/design-library.json").entries.find(e=>e.id==="initial-five-v1"),before=JSON.stringify(entry);
const bridge=B.create({designer:D,registrationRuntime:R,entry,weaponTraits:C.weaponTraits});
for(const [id,p] of Object.entries(entry.design.characters)){
 const placement={id:"p-"+id,characterId:id,side:"ally",level:1,movementClass:bridge.characters[id].movementClass},u=bridge.spawn(placement),saved={state:u.characterState,growthLedger:u.growthLedger,seed:u.seed,experience:0},o=bridge.equipmentOptions(id,saved),std=p.equipment.weapons[0];
 ck(o.weaponPolicy.standardId===std,id+" fixed standard");ck(o.weapons.length===10,id+" all variants");ck(o.weapons.every(w=>w.type===o.weaponPolicy.weaponType),id+" same weapon type");
 const next=bridge.edit(id,saved,{type:"weapons",ids:[std,std+"--light"]});ck(next.state.activeWeapon===std,id+" default active");ck(next.state.weapons.length===2,id+" two weapons");
 const spawned=bridge.spawn(placement,next);ck(spawned.weaponProfiles[1].weaponTrait==="light",id+" profile");ck(spawned.weaponProfiles[1].atk===spawned.weaponProfiles[0].atk,id+" same base stats");bad(()=>bridge.edit(id,saved,{type:"weapons",ids:[std+"--light"]}),id+" standard required");
}
ck(JSON.stringify(entry)===before,"shared original intact");
const input=I.sample(rules);input.stage.events=[];
const unit=(p)=>{const v=input.characters[p.characterId],hero=p.characterId==="leader";return {name:v.name,hp:v.hp,maxHp:v.hp,atk:v.atk,def:v.def,agi:v.agi,dex:v.dex,move:v.move,range:v.range,minRange:1,hitPt:0,criticalPt:0,sp:3,maxSp:10,weaponId:hero?"standard":null,weaponType:"sword",weaponTrait:"standard",...(hero?{weaponProfiles:[{id:"standard",name:"標準",weaponType:"sword",atk:v.atk,minRange:1,range:v.range,hitPt:0,criticalPt:0,weaponTrait:"standard"},{id:"light",name:"軽量",weaponType:"sword",atk:v.atk,minRange:1,range:v.range,hitPt:0,criticalPt:0,weaponTrait:"light"}]}:{})}};
const game=I.create(input,{spawn:unit,combatFactory:C,rng:()=>.5});await game.start([{characterId:"partner",cell:"5,1"}]);
game.switchWeapon("leader-fixed","light");ck(game.snapshot().units.find(u=>u.id==="leader-fixed").weaponTrait==="light","battle switch profile");
await game.allyAttack("leader-fixed","a1",true);ck(game.snapshot().units.find(u=>u.id==="leader-fixed").sta===9.5,"actual light exchange cost");
ck(game.snapshot().units.find(u=>u.id==="a1").sta===9,"standard defender cost");
console.log(checks.length+" PASS",checks);
