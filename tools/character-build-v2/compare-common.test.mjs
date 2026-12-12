import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {engine} from "./model.js";
import {designer} from "./designer.js";
import {growthRules} from "./growth-rules.js";
import {designTrial} from "./design-trial.js";
import {workspace} from "./workspace.js";
const require=createRequire(import.meta.url),P=require("../../workbench/stage-editor/passive-rules.js"),C=require("../../workbench/stage-editor/combat-rules.js"),json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));
const catalog=json("../class-equipment/catalog.json"),skills=json("../character-skills/catalog.json").skills,G=growthRules(),D=designer(catalog,skills,engine,G),F=designTrial(D,G,P,C);
let count=0;
for(const entry of json("./design-library.json").entries){
 const original=JSON.stringify(entry.design),T=F.create(entry.design),W=workspace(T.E,P,C);
 for(const id of Object.keys(T.E.people)){
  let t=T.initial(id,42);while(t.state.lv<30){const r=T.apply(t,{type:"level"});assert.ok(r.ok);t=r.trial}
  const base=T.compare(t,30);
  for(const k of ["precision","precision_2","precision_3","vital","vital_2","vital_3","critical_power_1","critical_power_2","critical_power_3","duel","endurance_1"]){const r=T.apply(t,{type:"learn",id:k});assert.ok(r.ok,k);t=r.trial;count++}
  const actual=T.compare(t,30);assert.deepEqual(actual,W.compare(t.state,30));assert.ok(actual.hit>=base.hit);assert.equal(actual.crit,Math.min(100,base.crit+20));assert.ok(actual.damage>=base.damage);count+=4;
 }
 assert.equal(JSON.stringify(entry.design),original);count++;
}
console.log(count+" PASS: shared battle comparison and preserved design originals");
