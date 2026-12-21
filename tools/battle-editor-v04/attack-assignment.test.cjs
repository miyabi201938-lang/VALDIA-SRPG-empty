const A=require("node:assert/strict"),Q=require("./quick-motion"),P=require("./frame-pack"),S=require("./sprite-swap"),E=require("../battle-presentation-editor/motion-integration").create();
const normal=Array.from({length:6},(_,i)=>"ミラ_v021_骨格参考腕修正_透過_0"+(i+1)+".png"),followup=Array.from({length:6},(_,i)=>"ミラ_v022_追撃刺突_透過_0"+(i+1)+".png");
A.equal(Q.knownAttackPose(normal),"attack");A.equal(Q.knownAttackPose(followup),"followup");A.equal(Q.knownAttackPose([...normal.slice(0,5),followup[5]]),null);
A.equal(Q.repairPlan(followup,normal),"swap");A.equal(Q.repairPlan(followup,[]),"attack-to-followup");A.equal(Q.repairPlan([],normal),"followup-to-attack");A.equal(Q.repairPlan(followup,["unknown.png"]),"conflict");A.equal(Q.repairPlan(normal,followup),"none");
for(const side of ["ally","enemy"]){
 let scene=E.normalize(E.example());scene.motion.enabled=true;scene.strikes=Q.sequence(scene.units,side);
 scene.strikes[0].attackKind="followup";delete scene.strikes[2].attackKind;
 const before=scene.strikes.map(s=>[s.actor,s.damage,s.outcome]);scene.strikes=Q.repairSequence(scene.strikes,side);
 A.deepEqual(scene.strikes.map(s=>[s.actor,s.damage,s.outcome]),before);A.equal(scene.strikes[0].attackKind,undefined);A.equal(scene.strikes[2].attackKind,"followup");
 const c=E.compile(scene,{[side]:540},{[side]:540}),local={attack:normal,followup};
 for(const [index,pose,files] of [[0,"attack",normal],[2,"followup",followup]]){
  const s=c.segments[index];A.equal(s.weaponMotion.attackPose,pose);A.equal(s.weaponMotion.attack,540);A.equal(s.weaponMotion.release-s.weaponMotion.attackStart,270);
  for(let j=0;j<6;j++){const sec=(j*90+20)/1000,frame=E.evaluate(c,s.launch+sec);A.equal(frame.units[side].pose,pose);const actual=S.localPose(local,frame.units[side].pose);A.equal(P.at(local[actual],pose,sec,90),files[j]);}
 }
 A.deepEqual(c.final,E.compile(scene).final);
}
console.log("attack assignment: known PNG slots, safe repair, both sides, all 6 frames, event types and damage PASS");
// Reproduction from the reported screenshot: ally 12, enemy 4, ally 8; first marked followup.
for(const side of ["ally","enemy"]){
 const other=side==="ally"?"enemy":"ally",scene=E.normalize(E.example());scene.motion.enabled=true;scene.motion.range=1;
 scene.strikes=[{actor:side,attackKind:"followup",damage:12,style:"melee",outcome:"hit",spCost:0},{actor:other,damage:4,style:"melee",outcome:"guard",spCost:0},{actor:side,damage:8,style:"melee",outcome:"hit",spCost:0}];
 const reversed=E.compile(scene),repair=Q.normalizeOrder(scene.strikes);A.ok(repair.changed);
 A.deepEqual(repair.strikes.map(s=>s.damage),[12,4,8]);A.deepEqual(repair.strikes.map(s=>s.actor),[side,other,side]);A.deepEqual(repair.strikes.map((s,i)=>Q.eventLabel(repair.strikes,i)),["初撃","反撃","追撃"]);
 scene.strikes=repair.strikes;const c=E.compile(scene,{[side]:540},{[side]:540});A.deepEqual(c.final,reversed.final);A.equal(c.final.hp[side],26);A.equal(c.final.hp[other],10);
 A.deepEqual(c.segments.map(s=>s.weaponMotion.attackPose),["attack","attack","followup"]);
 A.equal(E.evaluate(c,c.segments[0].launch+.27).units[side].pose,"attack");A.equal(E.evaluate(c,c.segments[2].launch+.27).units[side].pose,"followup");
 A.equal(Q.normalizeOrder(scene.strikes).changed,false);A.equal(Q.canFollowup(scene.strikes,0),false);A.equal(Q.canFollowup(scene.strikes,1),false);A.equal(Q.canFollowup(scene.strikes,2),true);
 const noFollowup=scene.strikes.map(s=>{const v={...s};delete v.attackKind;return v});A.equal(Q.normalizeOrder(noFollowup).changed,false);
 const orphan=Q.normalizeOrder([{...scene.strikes[0],attackKind:"followup"}]);A.equal(orphan.strikes[0].attackKind,undefined);
}
console.log("reversed legacy 12/4/8 order migration; labels; no unintended follow-up; both sides PASS");
