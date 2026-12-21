const assert=require("node:assert/strict"),Q=require("./quick-motion"),S=require("./sprite-swap"),P=require("./frame-pack"),E=require("../battle-presentation-editor/motion-integration").create(),M=require("../character-graphics-editor/motion-model");
const local={idle:["i"],move:["m1","m2"],attack:["a"]};
assert.equal(Q.describe("idle",local,{},null).kind,"local");
assert.match(Q.describe("ready",local,{},null).text,/共用/);
assert.match(Q.describe("followup",local,{},null).text,/通常攻撃/);
assert.equal(Q.describe("followup",local,{}, {pose:"followup",frames:[{source:"local"}]}).kind,"definition");
assert.match(Q.describe("followup",local,{}, {pose:"followup",frames:[{source:"pending"}]}).text,/通常攻撃/);
assert.equal(Q.describe("move",{}, {}, null).kind,"missing");
assert.equal(Q.describe("attack",{}, {attack:{frames:["a"]}},null).kind,"reference");
assert.equal(S.localPose(local,"critical"),"attack");assert.equal(S.localPose(local,"critical",false),"");
assert.equal(S.localPose(local,"ready"),"idle");
const meta={facing:"right",anchorX:.5625,anchorY:.935};assert.deepEqual(Q.metadata({...meta,pose:"move"}),meta);assert.equal(Q.metadata({...meta,anchorY:2}),null);
for(const side of ["ally","enemy"]){let scene=E.normalize(E.example());scene.motion.enabled=true;scene.units.ally.hp=1;scene.units.enemy.hp=2;scene.strikes=Q.sequence(scene.units,side);const c=E.compile(scene);assert.equal(c.segments.length,3);assert.equal(c.segments[2].actor,side);assert.equal(c.segments[2].weaponMotion.attackPose,"followup");assert.ok(c.final.hp.ally>0&&c.final.hp.enemy>0);}
console.log("quick motion statuses, critical fallback, metadata, nonlethal ally/enemy sequence PASS");
