const A=require('node:assert/strict'),B=require('../battle-presentation-editor/engine.js'),I=require('../battle-presentation-editor/motion-integration.js'),W=require('../battle-presentation-editor/weapon-motion.js'),M=require('../character-graphics-editor/motion-model.js');
const near=(a,b)=>A.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const E=I.create();
for(const actor of B.SIDES){
 const target=actor==='ally'?'enemy':'ally',raw=B.example();
 raw.strikes=[{actor,outcome:'hit',style:'melee',damage:4},{actor:target,outcome:'guard',style:'melee',damage:2}];raw.motion={enabled:true};
 const base=E.compile(raw),slow=E.compile({...raw,motionSpeed:{move:.5,attack:1}}),s=slow.segments[0],n=base.segments[0];
 near(s.weaponMotion.move,n.weaponMotion.move*2);near(s.weaponMotion.attack,n.weaponMotion.attack);near(s.impact-s.launch,n.impact-n.launch);
 near(s.launch-n.launch,n.weaponMotion.move/1000);near(slow.duration-base.duration,n.weaponMotion.move/1000);
 const p=E.evaluate(base,n.start+(n.weaponMotion.ready+n.weaponMotion.move*.4)/1000).units[actor],q=E.evaluate(slow,s.start+(s.weaponMotion.ready+s.weaponMotion.move*.4)/1000).units[actor];near(p.x,q.x);A.equal(p.motionFrame.frameIndex,q.motionFrame.frameIndex);A.equal(p.pose,q.pose);
 const fast=E.compile({...raw,motionSpeed:{move:1,attack:2}}),f=fast.segments[0];near(f.weaponMotion.move,n.weaponMotion.move);near(f.weaponMotion.attack,n.weaponMotion.attack/2);near(f.impact-f.launch,(n.impact-n.launch)/2);A.deepEqual(fast.final,base.final);A.deepEqual(slow.final,base.final);
 const withDamage=E.compile({...raw,damageDisplayMs:900,hitStop:{...B.hitStopDefaults}}),d=withDamage.segments[0];
 A.equal(E.damageAt(withDamage,d.impact-.001)[target],undefined);A.equal(E.damageAt(withDamage,d.impact)[target].damage,4);near(E.damageAt(withDamage,d.impact+.4)[target].opacity,1);
 A.ok(E.damageAt(withDamage,d.impact+.8)[target].opacity<1);A.equal(E.damageAt(withDamage,d.impact+.901)[target],undefined);
 A.deepEqual(E.normalize(JSON.parse(JSON.stringify(slow.scene))).motionSpeed,{move:.5,attack:1});A.equal(E.normalize(JSON.parse(JSON.stringify(withDamage.scene))).damageDisplayMs,900);
}
const raw=B.example();raw.strikes=[{actor:'ally',outcome:'guard',style:'melee',damage:1}];
const long=B.compile({...raw,damageDisplayMs:3000}),seg=long.segments[0];near(long.duration,seg.impact+3);A.equal(B.damageAt(long,seg.impact+2).enemy.kind,'guard');A.deepEqual(B.damageAt(B.compile(raw),seg.impact+.1),{});
A.deepEqual(B.compile({...raw,motionSpeed:{move:.5,attack:2}}).segments,B.compile(raw).segments);
for(const v of [-1,3001,"900"])A.throws(()=>B.normalize({...raw,damageDisplayMs:v}));
for(const v of [0,2.5,"1"])A.throws(()=>B.normalize({...raw,motionSpeed:{attack:v}}));
let n=0;const id=()=>"preview-"+(++n);const lib=M.empty();let move=M.blank('mira','sword','move',id);move.frames=Array.from({length:3},()=>({...M.frame(id),source:'local',assetId:id(),ms:90}));lib.motions=[move];
const req={actor:'ally',character:'mira',targetCharacter:'enemy',weapon:'sword',range:1},w=W.compile(lib,req),sl=W.compile(lib,{...req,motionSpeed:{move:.5,attack:1}});
near(sl.move,w.move*2);
for(const elapsed of [10,100,190])A.equal(W.evaluate(w,w.ready+elapsed).units.ally.frameIndex,W.evaluate(sl,sl.ready+elapsed*2).units.ally.frameIndex);
console.log('Preview timing: movement/attack independent, registered frames, both sides, damage display duration/fade/zero, legacy manual, JSON and validation PASS');
