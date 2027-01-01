/* node --test tools/battle-editor-v04/techniques.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('./director-data'),F=require('./reaction-fx'),P=require('./frame-pack');
const S=require('../battle-presentation-editor/motion-integration'),E=S.create();
const M=require('./motion-studio/model'),R=require('./motion-studio/rig'),{dist,dot}=R.math;
const sceneFor=ally=>D.example(E,'showcase',new URLSearchParams({ally}));
const ids={mira:'cleave',gareth:'breaker',felix:'lunge',lucas:'couch'};
const role=id=>id==='lucas'?'rider':'foot';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' / '+b);
function project(id){
 const p=M.project();M.select(p,id,role(id),ids[id]);return p;
}
test('right foot and braking step hold their marks on the floor through the run into the swing',()=>{
 for(const [id,reach] of [['mira',382],['felix',352],['gareth',275]]){
   for(const speed of [.5,1,2]){
     const s=sceneFor(id);s.motionSpeed.move=speed;
     const c=D.extend(E.compile(s)),cut=c.segments[0],w=cut.weaponMotion;
     const p=project(id),spec=M.spec(p),rush=cut.runIn;
     const step=F.actionCues(c).filter(a=>a.action==='move');
     const start=cut.start+w.ready/1000,span=cut.launch-start;
     assert.equal(step.length,3);
     near(step[0].time,start+rush.right*span);
     near(step[1].time,start+rush.left*span);
     near(step[2].time,D.techniqueWindow(cut).plant);
     const hit=R.solve(p,0,67),k=({mira:.808,gareth:.73,felix:.887})[id]*1.17*M.who(p).scale;
     const distance=D.approachDistance(c,cut,reach)/(k*Math.sin(67*Math.PI/180));
     near(D.approachDistance(c,cut,reach),665.6-reach);
     M.select(p,id,'foot','ready');
     let last;
     for(let i=0;i<=200;i++){
       const phase=i/200,t=start+span*phase;
       const z=R.solve(p,phase*M.period(p),67,{runIn:{technique:ids[id],phase,distance}});
       const x=D.floor(c,cut,E.evaluate(c,t),t,{reach});
       near(x.enemy,972.8);
       const soles={};
       for(const side of ['L','R']){
         const leg=z.legs[side];
         near(dist(leg.knee,leg.ankle),R.skeleton.shin);
         near(dist(leg.knee,leg.hip),R.skeleton.thigh);
         if(leg.contact){
           soles[side]=x.ally+k*z.P(leg.ankle)[0];
           near(leg.ankle[1],-16);
           if(last?.soles[side])near(soles[side],last.soles[side],.001);
         }
       }
       if(last){
         assert.ok(dist(z.weapon.tip,last.z.weapon.tip)<11);
         assert.ok(dist(z.cape.at(-1).center,last.z.cape.at(-1).center)<8);
       }
       if(z.weapon.axe){
         near(dot(z.weapon.vector,z.weapon.axe.normal),0);near(z.shield.brace,0);
       }
       last={z,soles};
     }
     assert.ok(spec.plant<spec.impact);
     near(dist(last.z.weapon.tip,hit.weapon.tip),0,.01);
     near(dist(last.z.sheathEnd,hit.sheathEnd),0,.01);
     assert.ok(dist(last.z.cape.at(-1).center,hit.cape.at(-1).center)<2);
   }
 }
});
test('ripostes exchange four blows, end on the selected weapon and never change the receiver into an attacker early',()=>{
 for(const [id,action] of Object.entries({...ids,gina:'snipe'})){
   const s=D.example(E,'riposte',new URLSearchParams({ally:id,ai:'cautious',nation:'nordland'}));
   const c=D.extend(E.compile(s)),finish=c.segments[3];
   assert.equal(s.direction.enemyAI,'cautious');assert.equal(s.direction.enemyNation,'nordland');
   assert.deepEqual(c.segments.map(x=>x.actor),['enemy','ally','enemy','ally']);
   assert.notEqual(c.segments[0].outcome,c.segments[2].outcome);
   assert.equal(finish.technique??finish.shooting,action);
   assert.equal(c.final.hp.enemy,0);assert.ok(c.final.hp.ally>0);
   assert.equal(E.evaluate(c,finish.impact-.001).units.enemy.hp,19);
   assert.equal(E.evaluate(c,finish.impact).units.enemy.hp,0);
   assert.equal(finish.serena?.kind,id==='lucas'?'joy':undefined);
   const first=c.segments[0],home=D.floor(c,first,E.evaluate(c,first.start),first.start);
   const before=first.impact-.15;
   near(D.floor(c,first,E.evaluate(c,before),before).ally,home.ally);
   assert.equal(F.soundPlan(c).filter(v=>v.sound==='fall').length,1);
 }
});
test('five scored showcase cuts preserve results, studio selection and the exact impact frame at every rate',()=>{
 for(const [id,move] of Object.entries({...ids,gina:'snipe'})){
  const s=sceneFor(id),normal=structuredClone(s);
  delete normal.strikes[0].technique;delete normal.strikes[0].shooting;
  for(const rate of [.5,1,1.2,2]){
   s.motionSpeed.attack=rate;s.motionSpeed.move=2.5-rate;
   const c=D.extend(E.compile(s)),cut=c.segments[0],w=cut.weaponMotion;
   assert.equal(cut.technique??cut.shooting,move);
   assert.deepEqual(c.final,E.compile(normal).final);
   assert.deepEqual(E.normalize(JSON.parse(JSON.stringify(c.scene))),s);
   const shot=D.studioShot(E,c,'ally',cut.impact);
   assert.equal(shot.technique??shot.shooting,move);assert.equal(shot.role,role(id));
   const at=t=>D.present(c,E.evaluate(c,t));
   const before=at(cut.impact-.00001);
   assert.equal(before.units.enemy.hp,s.units.enemy.hp);
   assert.notEqual(before.units.enemy.pose,'defeat');
   for(const t of [cut.impact,cut.impact-Number.EPSILON,cut.impact+cut.hitStopSeconds*.9]){
    const hit=at(t);assert.equal(hit.units.enemy.hp,0);
    assert.equal(hit.units.enemy.pose,'defeat');near(hit.units.enemy.poseTime,0);
   }
   if(move==='snipe')continue;
   const p=project(id),spec=M.clip(p),q=D.techniqueWindow(cut);
   near(w.attack,spec.frames*spec.ms/rate);
   near(w.plant/1000,q.plant-cut.start);
   assert.ok(cut.launch<q.wind&&q.wind<q.plant&&q.plant<=q.hit+1e-8);
   assert.ok(q.follow>cut.impact+cut.hitStopSeconds&&q.follow<q.end+cut.hitStopSeconds);
   for(const f of [0,1,spec.impact-1,spec.impact,spec.impact+1,spec.frames-1]){
    const t=cut.launch+f*q.ms/1000+(f>spec.impact?cut.hitStopSeconds:0);
    near(D.techniqueFrame(cut,E.motionTime(cut,t)),f);
   }
   const cues=F.actionCues(c);
   if(id==='lucas'){
    assert.ok(cues.some(a=>a.action==='move'&&a.time>cut.launch&&a.time<cut.impact));
   }else{
    assert.equal(cues.filter(a=>a.action==='move'&&Math.abs(a.time-q.plant)<1e-6).length,1);
    const foot=t=>D.floor(c,cut,at(t),E.motionTime(cut,t),{reach:292});
    for(const t of [cut.launch,q.wind,q.plant,cut.impact,q.follow,cut.end,c.duration]){
     near(foot(t).ally,972.8-292);
     if(t<=cut.impact)near(foot(t).enemy,972.8);
    }
   }
  }
 }
 const c=D.extend(E.compile(sceneFor('gina'))),s=c.segments[0];
 const f=D.present(c,E.evaluate(c,1.95));
 assert.equal(f.time,s.impact);assert.equal(f.units.enemy.hp,0);near(f.units.enemy.poseTime,0);
 assert.equal(f.hitStopping,true);
});
test('authored lengths, planted feet and the axe grip survive retiming, mirrored cameras and parries',()=>{
 for(const id of Object.keys(ids)){
  const p=project(id),clip=M.clip(p),original=M.spec(p).impact;
  assert.equal(M.signature(M.who(p).weapon,p.role),p.action);
  assert.equal(M.accepts(p.action,'bow'),false);
  for(const marker of [original,original-3,original+3]){
   clip.impact=marker;
   for(const parry of [false,true])for(const angle of [67,302]){
    const hit=R.solve(p,marker,angle,{parry});
    near(hit.b.pose.frame,original);
    for(let j=0;j<=M.last(p)*2;j++){
     const z=R.solve(p,j/2,angle,{parry}),w=z.weapon;
     for(const arm of Object.values(z.arms)){
      near(dist(arm.shoulder,arm.elbow),R.skeleton.upper);
      near(dist(arm.elbow,arm.wrist),R.skeleton.lower);
     }
     if(w.axe){
      near(dot(w.vector,w.axe.normal),0);assert.equal(z.shield.brace,0);
     }
     if(!z.horse){
      assert.equal(z.legs.R.contact,true);
      near(z.legs.R.target[1],-16);
      if(z.b.pose.frame>=M.spec(p).plant&&z.b.pose.frame<=original){
       near(dist(z.legs.L.target,hit.legs.L.target),0);
      }
     }
    }
   }
  }
 }
});
test('mounted thrust keeps four beats through the lance drop, then settles each hoof into the standing pose',()=>{
 const p=project('lucas'),clip=M.clip(p),stand=M.project();
 M.select(stand,'lucas','rider','stand');
 const halt=R.solve(stand,0).horse;
 let speed=Infinity;
 for(let i=0;i<=M.last(p)*4;i++){
  const h=R.solve(p,i/4).horse;
  assert.ok(h.gait.speed<=speed);speed=h.gait.speed;
  if(i<=clip.impact*4)near(speed,716);
  for(const [index,leg] of h.legs.entries()){
   near(dist(leg.elbow,leg.knee),leg.l1);
   near(dist(leg.knee,leg.fetlock),leg.l2);
   assert.ok(leg.toe[1]<=-.99);
   if(i===M.last(p)*4)near(dist(leg.toe,halt.legs[index].toe),0);
  }
 }
 assert.equal(speed,0);
 const c=D.extend(E.compile(sceneFor('lucas'))),s=c.segments[0];
 assert.ok(D.travel(c,s,s.launch).blur>0);
 assert.equal(D.travel(c,s,s.impact).blur,0);
 assert.equal(D.travel(c,s,s.impact).track,D.travel(c,s,s.end).track);
});
test('custom exposures drive impact and display, unrelated imported drawings still win over automatic art',()=>{
 const scene=sceneFor('gareth');
 const durations=Array(30).fill(55);durations[4]=163;durations[15]=228;
 const track=P.track(durations,55,P.timing({technique:'breaker',durations,impact:15},30));
 const compile=t=>E.compile(scene,{},{},{},{ally:{critical:t}}).segments[0];
 const s=compile(track);
 assert.equal(s.technique,'breaker');assert.equal(s.weaponMotion.customAttack,true);
 near(s.impact-s.launch,track.contact/1000);near(D.techniqueWindow(s).end-s.launch,track.duration/1000);
 assert.equal(D.techniqueFrame(s,s.impact),15);assert.equal(D.techniqueFrame(s,s.impact+.226),15);
 assert.equal(D.techniqueFrame(s,s.impact+.23),16);
 assert.equal(compile({duration:300,contact:115}).technique,undefined);
 assert.throws(()=>P.timing({technique:'other'},30));
 scene.strikes[0].technique='cleave';assert.equal(E.normalize(scene).strikes[0].technique,undefined);
 scene.strikes[0].technique='invalid';assert.throws(()=>E.normalize(scene));
});

test('Gareth covers his ribs before the downswing, then strikes the helm or recoils off a shield',()=>{
  const p=project('gareth'),hit=M.spec(p).impact;
  for(const yaw of [67,302]){
    const sample=(f,parry=false)=>R.solve(p,f,yaw,{parry});
    const guard=sample(11),swing=sample(hit),stop=sample(hit,true);
    const below=z=>z.arms.L.wrist[1]-z.arms.L.shoulder[1];
    assert.ok(below(guard)+24<below(swing));
    assert.equal(guard.b.cover,1);
    assert.equal(swing.b.cover,0);
    const edge=z=>z.weapon.axe.contact;
    assert.ok(edge(swing)[1]<-294&&edge(swing)[1]>-325);
    assert.ok(edge(stop)[1]>-273&&edge(stop)[1]<-239);
    assert.ok(edge(sample(hit+2))[1]>edge(swing)[1]+110);
    assert.ok(edge(sample(hit+2,true))[1]<edge(stop)[1]-20);
    for(let f=hit;f<=hit+7;f+=.125){
      const z=sample(f,true);
      assert.ok(Math.abs(edge(z)[0])<Math.abs(edge(stop)[0])+2);
      near(dist(z.shield.grip,z.P(z.arms.L.wrist)),0);
    }
    near(dist(edge(sample(25)),edge(sample(25,true))),0);
  }
});
