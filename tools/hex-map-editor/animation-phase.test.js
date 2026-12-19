// Run: node tools/hex-map-editor/animation-phase.test.js
"use strict";
const assert=require("node:assert/strict"),P=require("./animation-phase.js"),V=require("../../workbench/stage-editor/integration-map-view.js");
const tree={id:"obj-tree",kind:"object",type:"tree",image:"a",animation:{frameMs:800,frame2Src:"b"}};
const phases=Array.from({length:100},(_,i)=>P.phase(tree,i%10,Math.floor(i/10),1600));
assert(phases.every(n=>n>=0&&n<1600));assert(phases.some(n=>n<800)&&phases.some(n=>n>=800));assert(new Set(phases.map(n=>Math.floor(n/250))).size>=6);
assert.equal(P.phase(tree,3,4,1600),P.phase({...tree},3,4,1600));
assert.equal(P.phase({...tree,type:"water"},3,4,1600),0);
assert.equal(P.phase({...tree,connection:{}},3,4,1600,0,{"obj-tree":"random"}),0);
assert.equal(P.phase(tree,3,4,1600,0,{"obj-tree":"sync"}),0);
assert.equal(P.phase({...tree,animationMode:"sync"},3,4,1600,25),400);
assert.deepEqual(P.normalize(JSON.parse('{"obj-tree":"sync","bad":"other","__proto__":"random"}')),{"obj-tree":"sync"});
const a=V.frameRecord({},tree,3,4,0,{"obj-tree":"random"});
assert.equal(a.phase,P.phase(tree,3,4,1600));assert.equal(V.frameAt(a,0,true),a.phase>=800?"b":"a");
const b=V.frameRecord({},tree,3,4,0,{"obj-tree":"sync"});assert.equal(b.phase,0);assert.equal(V.frameAt(b,799,true),"a");assert.equal(V.frameAt(b,800,true),"b");
const parent={id:"composite-tree",compositeParts:[{}]};assert.equal(V.frameRecord({},tree,3,4,25,{"composite-tree":"sync"},parent).phase,400);
const fire={id:"obj-fire",kind:"object",lightSource:true};assert.notEqual(P.phase(fire,1,1,2600),P.phase(fire,1,2,2600));
console.log("PASS: stable full-cycle placement phase, sync/water/river, map overrides, composite and light phases, preview/authoring parity");
