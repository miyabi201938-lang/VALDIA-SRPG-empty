// Run with node workbench/stage-editor/dialogue-camera.test.js
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const MapView=require("./integration-map-view.js");
const source=fs.readFileSync(__dirname+"/integration-preview.js","utf8");
const subject=vm.runInNewContext(source.slice(source.indexOf("function dialogueSubject("),source.indexOf("let dialogueCamera="))+";dialogueSubject",{MapView});
const units=["10,9","17,10","11,9","10,10","9,9"].map((cell,i)=>({
 id:"u"+i,cell,characterId:i===4?"mira":"infantry",hp:i===3?0:10,side:i===4?"ally":"enemy"
}));
const find=(focusMode,focusCharacter)=>subject({focusMode,focusCharacter},units,units[0]);
assert.equal(find("enemy"),units[2]);
assert.equal(find("ally"),units[4]);
assert.equal(find("unit","u1"),units[1]);
assert.equal(find("unit","u3"),null);
assert.equal(find("character","infantry"),null);
assert.equal(find("character","mira"),units[4]);
assert.equal(find(undefined,"mira"),units[4]);
assert.equal(find("character","missing"),null);
units[1].hp=units[2].hp=0;
assert.equal(find("enemy"),units[0]);
units[0].hp=0;
assert.equal(find("enemy"),null);
console.log("Dialogue camera selection PASS");
