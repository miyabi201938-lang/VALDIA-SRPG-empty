// node tools/character-build-v2/weapon-policy.test.mjs
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {engine} from "./model.js";
import {workspace} from "./workspace.js";
import {storageManager} from "./storage.js";
const require=createRequire(import.meta.url),json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const CR=require("../../workbench/stage-editor/combat-rules.js"),PS=require("../../workbench/stage-editor/passive-rules.js"),catalog=json("../class-equipment/catalog.json"),skills=PS.catalogSkills(json("../character-skills/catalog.json").skills);
const checks=[],ck=(v,n)=>{if(!v)throw Error("FAIL "+n);checks.push(n)},before=JSON.stringify(catalog);
const expanded=CR.expandWeaponCatalog({weapons:catalog.weapons,armor:catalog.armor,people:catalog.initial.map(p=>({id:p.characterId,standardId:p.weapons[0]}))});
const old=engine(catalog,skills),oldD=workspace(old,PS),E=engine({...catalog,weapons:expanded.weapons},skills,null,expanded.policies),D=workspace(E,PS,CR),data=oldD.fresh();
ck(JSON.stringify(catalog)===before,"catalog unchanged");ck(D.check(data),"legacy state valid");ck(Object.keys(expanded.policies).length===5,"five policies");
for(const p of catalog.initial){
 const id=p.characterId,t=data.states[id],std=p.weapons[0],policy=E.policyFor(id);
 ck(policy.standardId===std&&policy.secondaryIds.length===9,id+" policy");
 ck(policy.secondaryIds.every(w=>E.W[w].type===E.W[std].type&&E.W[w].atk===E.W[std].atk&&E.W[w].range.join()===E.W[std].range.join()),id+" same baseline");
 const chosen=E.apply(t,{type:"weapons",ids:[std,std+"--light"]});
 ck(chosen.ok&&chosen.state.activeWeapon===std,id+" equip standard");
 ck(!E.apply(t,{type:"weapons",ids:[std+"--light"]}).ok,id+" fixed first slot");
 ck(!E.apply(t,{type:"weapons",ids:[std,policy.secondaryIds[0],policy.secondaryIds[1]]}).ok,id+" max two");
 ck(!E.validate({...t,weapons:[std+"--light"],activeWeapon:std+"--light"}),id+" reject malformed variant save");
 const switched=E.apply(chosen.state,{type:"switch",id:std+"--light"});ck(switched.ok,id+" switch");
 const normal=D.compare(chosen.state,1),light=D.compare(switched.state,1);
 ck(light.attackStaCost===.5&&normal.attackStaCost===1,id+" comparison STA");
 ck(light.damage===Math.max(1,Math.floor(normal.damage*.8)),id+" comparison power");
 data.states[id]=switched.state;
}
ck(D.check(data),"new state valid");ck(D.load(JSON.parse(JSON.stringify(data))).states.mira.activeWeapon==="iron_sword--light","JSON roundtrip");
const legacyG=old.initial("gareth"),mixed=old.apply(legacyG,{type:"weapons",ids:["iron_axe"]});ck(mixed.ok&&E.validate(mixed.state),"legacy axe preserved");ck(!E.apply(mixed.state,{type:"weapons",ids:["iron_axe"]}).ok,"new axe choice refused");
ck(!E.apply(data.states.mira,{type:"weapons",ids:["iron_sword","short_sword--light"]}).ok,"different baseline refused");
const mem=new Map([["test",JSON.stringify(oldD.fresh())]]),store={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)},P=storageManager(D,store,"test");
ck(!P.start().error,"old storage load");ck(P.save(data),"new storage save");ck(JSON.parse(mem.get("test-previous")).states.mira.activeWeapon==="iron_sword","previous raw preserved");
ck(storageManager(D,store,"test").start().data.states.mira.activeWeapon==="iron_sword--light","reopen saved variant");
ck(CR.describeWeapon("light").includes("STA消費-50%"),"shared description");
console.log(checks.length+" PASS");
