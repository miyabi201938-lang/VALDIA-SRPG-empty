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
