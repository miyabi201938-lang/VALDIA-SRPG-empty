const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('./motion-studio/model'),R=require('./motion-studio/rig');
const D=require('./director-data'),E=require('../battle-presentation-editor/motion-integration').create();
const sound=require('./reaction-fx');
const {dist,mul,add}=R.math;
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('new blade clips use battle timing and preserve authored exposures after switching',()=>{
  for(const action of ['sheathe','draw']){
    const p=M.project();
    for(const id of ['mira','felix']){
      M.select(p,id,'foot',action);
      const step=id==='mira'?56:49,c=M.clip(p);
      assert.equal(M.spec(p).ms,step);
      assert.equal(c.ms,step);
      near(M.elapsed(c,M.stow.seat)-M.elapsed(c,M.stow.mouth),10*step);
      c.ms=71;
    }
    for(const id of ['mira','felix']){
      M.select(p,id,'foot',action);
      assert.equal(M.clip(p).ms,71);
    }
  }
});

test('two hands and a single rigid blade meet the throat, stop at the guard and release in every view',()=>{
  const p=M.project(),K=M.stow;
  for(const id of ['mira','felix']){
    const pair=M.blades[p.cast[id].weapon];
    for(const motion of ['sheathe','draw']){
      M.select(p,id,'foot',motion);
      assert.equal(p.action,motion);assert.equal(M.last(p),K.last);
      for(const a of [0,45,67,90,135,180,225,270,315]){
        let prior;
        for(let i=0;i<=K.last*2;i++){
          const f=i/2,t=motion==='draw'?K.last-f:f;
          const z=R.solve(p,t,a),w=z.weapon,st=w.stow;
          near(st.f,f);
          near(dist(z.sheath,z.sheathEnd),pair.length);
          near(dist(w.grip,w.tip),pair.reach);
          if(f<=K.release)near(dist(w.grip,z.P(z.arms.R.wrist)),0);
          if(f>=K.brace)near(dist(add(z.sheath,mul(st.axis,11)),z.arms.L.wrist),0);
          if(f>=K.mouth){
            near(dist(w.tip,z.P(add(z.sheath,mul(st.axis,st.inserted)))),0);
            near(dist(z.P(z.sheathEnd),w.tip),st.travel+pair.cap);
            assert.ok(st.inserted>=(prior?.weapon.stow.inserted??0)-1e-6);
          }
          if(f>=K.seat){
            assert.equal(st.seated,true);
            near(dist(add(w.grip,mul(w.vector,pair.guard)),z.P(z.sheath)),0);
          }
          assert.ok(!w.released&&w.tip[1]<0&&z.sheathEnd[1]<=-8+1e-6);
          for(const arm of Object.values(z.arms))near(arm.error,0);
          if(prior){
            for(const k of ['R','L'])near(dist(prior.legs[k].ankle,z.legs[k].ankle),0);
            assert.ok(dist(prior.weapon.tip,w.tip)<38);
            assert.ok(dist(prior.arms.R.wrist,z.arms.R.wrist)<15);
          }
          prior=z;
        }
        const end=prior;
        assert.ok(dist(end.weapon.grip,end.P(end.arms.R.wrist))>49);
      }
    }
  }
});
test('sheathing adapts to strip length and body width, and picking an incompatible weapon cancels the gesture',()=>{
  const p=M.project();
  for(const id of ['mira','felix']){
    M.select(p,id,'foot','sheathe');
    for(const width of [.75,.8,.86,1,1.35]){
      M.who(p).width=width;
      for(const n of [12,24,32]){
        M.resize(p,n);
        for(let i=0;i<=M.stow.last;i++){
          const z=R.solve(p,M.last(p)*i/M.stow.last,67);
          near(z.weapon.stow.f,i);
          near(z.arms.R.error,0);near(z.arms.L.error,0);
        }
      }
    }
  }
  for(const id of ['gina','lucas','gareth']){
    M.select(p,id,'foot','sheathe');assert.equal(p.action,'slash');
    M.select(p,id,'foot','draw');assert.equal(p.action,'slash');
  }
});
test('victory cues follow the blade and leave all HP, timing, prepared artwork and silent options intact',()=>{
  const take=(ally,series='showcase')=>D.example(E,series,new URLSearchParams({ally}));
  const compile=(s,t={})=>D.extend(E.compile(s,{},{},{},t),t);
  const cues=c=>sound.soundPlan(c).filter(z=>['slide','latch'].includes(z.sound));
  for(const ally of ['mira','felix']){
    for(const series of ['showcase','riposte']){
      const s=take(ally,series),before=E.compile(s),c=compile(s),z=c.segments.at(-1),f=z.stow;
      assert.deepEqual(before.final,c.final);
      assert.deepEqual(before.cues,c.cues);
      assert.deepEqual(before.segments.map(v=>v.end),c.segments.map(v=>v.end));
      assert.ok(f.start>z.fall.victory&&f.end<c.duration);
      assert.deepEqual(cues(c).map(v=>v.time),[f.mouth,f.seat]);
      assert.deepEqual(cues(c).map(v=>v.variant),ally==='mira'?[0,0]:[1,1]);
      near(f.seat-f.mouth,ally==='mira'?.56:.49);
      assert.equal(c.segments.filter(v=>v.stow).length,1);
      s.reactionMedia.ready.sound='none';assert.equal(cues(compile(s)).length,0);
    }
    for(const pose of ['idle','recover','ready']){
      const c=compile(take(ally),{ally:{[pose]:{duration:920}}});
      assert.equal(c.segments.at(-1).stow,undefined);
    }
    for(const edit of [s=>s.direction.closingMs=0,s=>s.strikes[0].damage=1,s=>delete s.strikes[0].technique]){
      const s=take(ally);edit(s);
      assert.equal(compile(s).segments.at(-1).stow,undefined);
    }
  }
  for(const id of ['gina','lucas','gareth'])assert.equal(cues(compile(take(id))).length,0);
});

test('A held sheathing cel retimes only the outro and its own two sounds',()=>{
  const P=require('./frame-pack');
  for(const ally of ['mira','felix']){
    const s=D.example(E,'riposte',new URLSearchParams({ally}));
    const before=D.extend(E.compile(s)),base=before.segments.at(-1).stow;
    const step=ally==='mira'?56:49;
    for(const count of [16,26,32]){
      const files=Array.from({length:count},(_,i)=>i);
      const exposures=files.map(()=>step),to=f=>Math.round(f*(count-1)/M.stow.last);
      exposures[to(13)]=168;
      const track=id=>P.track(files,step,P.timing({pose:'sheathe',stowActor:id,durations:exposures},count));
      const compile=id=>{
        const tracks={ally:{sheathe:track(id)}};
        return D.extend(E.compile(s,{},{},{},tracks),tracks);
      };
      const c=compile(ally),z=c.segments.at(-1),f=z.stow;
      assert.deepEqual(c.final,before.final);
      assert.deepEqual(c.segments.map(v=>v.impact),before.segments.map(v=>v.impact));
      near(f.start,base.start);
      near(f.seat-f.mouth,(step*(to(23)-to(13)-1)+168)/1000);
      const sounds=sound.soundPlan(c).filter(x=>['slide','latch'].includes(x.sound));
      assert.deepEqual(sounds.map(x=>x.time),[f.mouth,f.seat]);
      assert.equal(f.local,true);
      assert.equal(D.studioShot(E,c,'ally',f.start-.001).action,z.weaponMotion.attackPose);
      assert.equal(D.studioShot(E,c,'enemy',f.start).action,'defeat');
      for(const [i,t] of f.frames.entries()){
        assert.equal(D.fallIndex(f,t),i);
        const shot=D.studioShot(E,c,'ally',t);
        assert.equal(shot.action,'sheathe');assert.equal(to(shot.stow),i);
        const u=D.present(c,E.evaluate(c,t)).units.ally;
        assert.equal(u.pose,'sheathe');
        assert.equal(P.at(files,u.pose,u.poseTime,step,{durations:exposures}),i);
      }
      const other=compile(ally==='mira'?'felix':'mira');
      assert.deepEqual(other.segments.at(-1).stow,base);
    }
  }
  assert.throws(()=>P.timing({pose:'sheathe',stowActor:'mira',character:'felix'},32));
  assert.throws(()=>P.timing({pose:'attack',stowActor:'mira'},32));
  assert.throws(()=>P.timing({pose:'sheathe',stowActor:'gina'},32));
  assert.throws(()=>P.timing({pose:'sheathe',stowActor:'mira'},1));
});

test('the chape stays behind the wearer and clear of the floor in both directions',()=>{
  const p=M.project();
  for(const id of ['mira','felix']){
    M.select(p,id,'foot','ready');
    const ready=R.solve(p,0,67);
    for(const action of ['sheathe','draw']){
      M.select(p,id,'foot',action);
      let previous;
      for(let f=0;f<=M.stow.last;f+=.25){
        const z=R.solve(p,action==='draw'?M.stow.last-f:f,67);
        const chape=z.P(z.sheathEnd);
        if(!previous){
          near(dist(ready.sheathEnd,z.sheathEnd),0);
          near(dist(ready.weapon.tip,z.weapon.tip),0);
        }else assert.ok(dist(previous,chape)<2);
        assert.ok(chape[0]< (id==='mira'?-65:-24));
        assert.ok(chape[1]<-28);
        previous=chape;
      }
    }
  }
});
