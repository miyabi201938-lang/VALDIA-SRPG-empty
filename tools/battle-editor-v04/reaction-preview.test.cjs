const A=require("node:assert/strict"),Q=require("./quick-motion"),P=require("./frame-pack"),S=require("./sprite-swap"),E=require("../battle-presentation-editor/motion-integration").create();
for(const side of ["ally","enemy"]){
 for(const [pose,outcome,count] of [["hit","hit",4],["evade","miss",6],["guard","guard",6]]){
  A.ok(Q.slots.includes(pose));
  const scene=E.normalize(E.example());scene.motion.enabled=true;scene.motion.range=1;scene.strikes=Q.reactionTrial(scene.units,side,pose);
  A.equal(scene.strikes[0].outcome,outcome);A.equal(scene.strikes[0].actor,side==="ally"?"enemy":"ally");
  const plain=E.compile(scene),c=E.compile(scene,{}, {},{[side]:{[pose]:count*90}}),seg=c.segments[0];
  A.deepEqual(c.final,plain.final);A.equal(c.final.hp[side],scene.units[side].hp-(pose==="hit"?1:0));
  A.equal(seg.weaponMotion.reactionPose,pose);A.equal(seg.weaponMotion.reaction,count*90);
  const frames=Array.from({length:count},(_,i)=>pose+i),locals={[pose]:frames};
  for(let i=0;i<count;i++){const f=E.evaluate(c,seg.impact+(i*90+15)/1000);A.equal(f.units[side].pose,pose);A.equal(P.at(locals[S.localPose(locals,f.units[side].pose)],pose,f.units[side].poseTime,90),frames[i]);}
  A.equal(E.evaluate(c,seg.impact+count*.09+.01).units[side].pose,"idle");
  A.equal(P.metadata({schema:P.SCHEMA,version:1,pose,facing:"right",frameMs:90,anchorX:.5,anchorY:.9,frames:[{}]}).pose,pose);
 }
}
const scene=E.normalize(E.example());scene.units.ally.hp=1;A.equal(Q.reactionTrial(scene.units,"ally","hit")[0].damage,0);
console.log("reaction preview: both sides, hit/evade/guard, all 4/6 frames, actual pose time, HP/SP unchanged by preview duration PASS");
const hitNames=Array.from({length:4},(_,i)=>"ミラ_v023_被弾_透過_0"+(i+1)+".png");
A.equal(Q.knownFramePose(hitNames),"hit");A.equal(Q.knownFramePose([...hitNames,"unknown.png"]),null);

const evadeNames=Array.from({length:6},(_,i)=>"ミラ_v024_回避_透過_0"+(i+1)+".png");
A.equal(Q.knownFramePose(evadeNames),"evade");A.equal(Q.knownFramePose([...evadeNames,hitNames[0]]),null);

const guardNames=Array.from({length:6},(_,i)=>"ミラ_v025_防御_透過_0"+(i+1)+".png");
A.equal(Q.knownFramePose(guardNames),"guard");A.equal(Q.knownFramePose([...guardNames,evadeNames[0]]),null);
