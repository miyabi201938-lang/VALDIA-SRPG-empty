// node tools/character-build-v2/fixed-weapon-roster.test.mjs
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {engine} from "./model.js";
import {growthRules} from "./growth-rules.js";
import {designer} from "./designer.js";
import {registrationRuntime} from "./registration-runtime.js";
import {designLibrary} from "./design-library.js";
const require=createRequire(import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const CR=require("../../workbench/stage-editor/combat-rules.js"),PS=require("../../workbench/stage-editor/passive-rules.js"),B=require("../../workbench/stage-editor/character-adapter.js"),cat=json("../class-equipment/catalog.json"),skills=json("../character-skills/catalog.json"),library=json("./design-library.json"),G=growthRules(),D=designer(cat,skills.skills,engine,G),R=registrationRuntime(cat,skills.skills,engine,G),L=designLibrary(D,R),old=library.entries.find(e=>e.id==="initial-five-v1"),fresh=library.entries.find(e=>e.id==="initial-five-v2");
let n=0;const ok=(v,m)=>{if(!v)throw Error("FAIL "+m);n++};
ok(L.normalize(library).entries.length===2,"both design versions valid");ok(old.design.characters.gareth.equipment.activeWeapon==="iron_sword","old entry untouched");ok(fresh.design.characters.gareth.equipment.activeWeapon==="gareth_axe","new axe");
const e=CR.expandWeaponCatalog({weapons:cat.weapons,armor:cat.armor,people:cat.initial.map(p=>({id:p.characterId,standardId:p.weapons[0]}))});
for(const [person,ids] of Object.entries(cat.fixedWeaponLegacyStandards))e.policies[person].legacyStandardIds=[...ids];
const E=engine({...cat,weapons:e.weapons},PS.catalogSkills(skills.skills),null,e.policies);
for(const p of cat.initial){const initial=E.initial(p.characterId),t={...initial,lv:50,auto:[4900,4900,4900,4900,4900]},standard=E.W[p.weapons[0]];for(const c of cat.classes.filter(c=>c.rootId===p.classId)){const v=E.transition(t,c.id);ok(v.ok,p.characterId+" "+c.id+" "+v.error);ok(v.state.weapons[0]===standard.id,"fixed standard retained");const second=E.apply(v.state,{type:"weapons",ids:[standard.id,standard.id+"--light"]});ok(second.ok,"secondary compatible");if(c.id==="longbow-archer")ok(E.combat(second.state).RNG==="2～4","bow range +1")}}
const g=E.initial("gareth"),legacy={...g,weapons:["iron_sword","iron_sword--light"],activeWeapon:"iron_sword--light"};ok(E.validate(legacy),"legacy derived sword save valid");const migrated=E.apply(legacy,{type:"weapons",ids:["gareth_axe","gareth_axe--light"]});ok(migrated.ok,"explicit migration");ok(E.combat({...legacy,activeWeapon:"iron_sword"}).ATK===E.combat(migrated.state).ATK,"base ATK unchanged");ok(E.combat({...legacy,activeWeapon:"iron_sword"}).hitPt===E.combat(migrated.state).hitPt,"base hit unchanged");
for(const entry of [old,fresh]){const bridge=B.create({designer:D,registrationRuntime:R,entry,weaponTraits:CR.weaponTraits});const u=bridge.spawn({id:"gareth",characterId:"gareth",side:"ally",level:1,movementClass:"heavy"});ok(u.weaponType===(entry===old?"sword":"axe"),"stage roster version");ok(u.atk===15,"gareth attack unchanged");ok(bridge.equipmentOptions("gareth",{state:u.characterState,growthLedger:u.growthLedger,seed:u.seed,experience:0}).weapons.length===10,"ten traits")}
console.log(n+" PASS");
