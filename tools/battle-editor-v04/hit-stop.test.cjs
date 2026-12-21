const A=require('node:assert/strict'),B=require('../battle-presentation-editor/engine.js'),I=require('../battle-presentation-editor/motion-integration.js');
const near=(a,b)=>A.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const cases=[['hit','normal',80],['guard','normal',100],['hit','followup',60],['critical','normal',150],['miss','normal',0],['guard','followup',100],['critical','followup',150],['miss','followup',0]];
for(const E of [B,I.create()])for(const actor of ['ally','enemy'])for(const [outcome,attackKind,ms] of cases){
 const target=actor==='ally'?'enemy':'ally',raw=B.example();
 raw.strikes=[{actor,outcome,attackKind,style:'melee',damage:outcome==='miss'?0:4,timing:{...B.defaults}},{actor:target,outcome:'hit',style:'melee',damage:2,timing:{...B.defaults}}];
 if(E!==B)raw.motion={enabled:true};
 const original=E.compile(raw),modified=E.compile({...raw,hitStop:{...B.hitStopDefaults}}),s=modified.segments[0],o=original.segments[0],stop=ms/1000;
 near(s.impact,o.impact);near(s.hitStopSeconds,stop);near(s.settle,o.settle+stop);near(s.end,o.end+stop);
 near(modified.segments[1].impact,original.segments[1].impact+stop);near(modified.duration,original.duration+stop+.08);
 A.deepEqual(modified.final,original.final);A.equal(modified.cues.length,original.cues.length);near(modified.cues[0].time,s.impact);
 A.equal(E.evaluate(modified,s.impact-.00001).units[target].hp,30);A.equal(E.evaluate(modified,s.impact).units[target].hp,30-raw.strikes[0].damage);
 const at=E.evaluate(modified,s.impact),mid=E.evaluate(modified,s.impact+stop*.6);
 A.equal(mid.hitStopping,ms>0);
 for(const side of ['ally','enemy']){
  const a=at.units[side],b=mid.units[side];near(a.x,b.x);near(a.poseTime,b.poseTime);A.equal(a.pose,b.pose);A.deepEqual(a.motionFrame,b.motionFrame);
 }
 const resumed=E.evaluate(modified,s.impact+stop+.035),expected=E.evaluate(original,o.impact+.035);
 for(const side of ['ally','enemy']){const a=resumed.units[side],b=expected.units[side];near(a.x,b.x);near(a.poseTime,b.poseTime);A.equal(a.pose,b.pose);A.deepEqual(a.motionFrame,b.motionFrame)}
 A.equal(resumed.hitStopping,false);
 A.deepEqual(E.normalize(JSON.parse(JSON.stringify(modified.scene))).hitStop,B.hitStopDefaults);
}
A.deepEqual(B.normalize(B.example()).hitStop,{hit:0,guard:0,followup:0,critical:0});
for(const value of [-1,301,1.5,"80",Infinity])A.throws(()=>B.normalize({...B.example(),hitStop:{hit:value}}));
const lethal=B.example();lethal.hitStop={...B.hitStopDefaults};lethal.strikes=[{actor:'ally',outcome:'hit',style:'melee',damage:30}];
const l=B.compile(lethal),s=l.segments[0];A.equal(B.evaluate(l,s.impact+.04).units.enemy.pose,'defeat');A.equal(B.evaluate(l,s.impact+.04).units.enemy.hp,0);
console.log('Hit stop: manual/common, both sides, all outcomes and followup, freeze/resume, cues, next strike, defeat, JSON and validation PASS');
