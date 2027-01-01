const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const D=require('./director-data'),S=require('../battle-presentation-editor/motion-integration');
const T=require('./dialogue-track'),A=require('./anime-pack'),Act=require('./portrait-performance'),audio=require('./trial-audio');
const read=async(name,json)=>{
  const data=fs.readFileSync(path.join(__dirname,'trial-audio',name));
  if(json)return JSON.parse(data.toString('utf8'));
  return new Uint8Array(data);
};
test('36 retakes have an independently verified earlier version. The performance is unchanged by comparison.',async()=>{
  const pack=A.media();
  await audio.populate(pack,read,A,T);
  const before=[...pack.voices.values()];
  let alternates=0;
  for(const id of ['gina','gareth','felix']){
    const prior=await audio.earlier(id,read,A,T);
    assert.equal(prior.size,12);
    for(const [key,v] of prior){
      const clip=pack.voices.get(key);
      assert.equal(clip.person,id);
      assert.equal(clip.text,v.text);
      assert.equal(!!clip.alternate,clip.hash!==v.hash);
      if(clip.alternate)alternates++;
    }
  }
  assert.equal(alternates,36);
  assert.deepEqual(before,[...pack.voices.values()]);
  await assert.rejects(audio.earlier('serena',read,A,T));
  await assert.rejects(audio.earlier('gina',async(name,json)=>{
    const b=await read(name,json);if(!json)b[100]^=1;return b;
  },A,T));
});
test('cel envelope follows vowels, rests and stereo energy reproducibly at different sample rates',()=>{
  for(const sr of [44100,48000]){
    const x=Float32Array.from({length:sr},(_,i)=>i>sr*.25&&i<sr*.75?.2*Math.sin(2*Math.PI*288*i/sr):0);
    const clip={duration:1,performance:Act.analyse({sampleRate:sr,numberOfChannels:2,length:sr,getChannelData:i=>i?x:x.map(v=>-v)})};
    assert.equal(clip.performance.keys.length,Act.fps);
    for(const t of [-.02,0,.08,.95,1,2])assert.equal(Act.cell(clip,t),0);
    assert.equal(Act.cell(clip,.45),3);
    const plan=[{clip,side:'ally',text:'同じ台詞',time:1}],line={side:'ally',text:'同じ台詞'};
    assert.equal(T.speaking(plan,line,1.25,.5).offset,.5);
    assert.equal(T.speaking(plan,line,1.75,.5),undefined);
    assert.equal(T.speaking(plan,line,1.25,2),undefined);
    assert.equal(T.speaking(plan,{...line,side:'enemy'},1.1),undefined);
    assert.equal(T.speaking(plan,{...line,text:'別の台詞'},1.1),undefined);
  }
});
test('voiced windup preserves boot, blade and arrow markers and never changes the outcome',()=>{
  const E=S.create();
  const testScene=(id,key,edit=()=>{})=>{
    const scene=D.example(E,key,new URLSearchParams({ally:id,ai:'guard'}));
    edit(scene);
    const c=E.compile(scene),baseline=structuredClone(c.final);
    const lineAt=t=>D.cue(c,t,{opponents:true,profiles:{local:{},shared:{}},levels:{},configs:c.scene.portraitFx,faces:[]});
    const w=c.segments[0].weaponMotion,dt=w.plant-w.attackStart;
    const voices=new Map(D.library(id,{}).map(l=>[T.key(id,l.text),{duration:2.28,builtin:true}]));
    T.fit(c,lineAt,voices,true);D.extend(c);T.finish(c,lineAt,voices);
    if(Number.isFinite(dt))assert.ok(Math.abs(w.plant-w.attackStart-dt)<1e-6);
    const plan=T.plan(c,lineAt,voices);
    assert.ok(plan.length>=2);
    for(const [i,q] of plan.entries()){
      assert.ok(q.time+q.clip.duration<=(plan[i+1]?.time??c.duration));
      for(const time of [q.time+.001,q.time+q.clip.duration-.001])
        assert.equal(lineAt(time)?.text,q.text,id+' '+key+' '+q.text+' '+time);
    }
    assert.deepEqual(c.final,baseline);
    return c.segments[0];
  };
  for(const id of ['gina','gareth','felix'])
    for(const key of ['showcase','duel','defense','evade','retreat'])testScene(id,key);
  const knee=testScene('gina','snipe'),standing=testScene('gina','snipe',s=>s.strikes[0].shooting='standing');
  assert.ok(knee.release>standing.release+.12);
  assert.ok(Math.abs((knee.impact-knee.release)-(standing.impact-standing.release))<1e-6);
});

test('speech moves the chest and shoulders without shifting weapons, belt or feet',()=>{
  const R=require('./motion-studio/rig'),M=require('./motion-studio/model');
  const clip={duration:1,performance:{keys:Uint8Array.from([0,0,0,1,2,3,3,2,1,0,0,0,0,0,0,0])}};
  const emphasis=Act.delivery(clip,.39);
  assert.ok(emphasis.lift>.5&&emphasis.jaw>.8);
  assert.equal(Act.delivery(clip,1),null);
  for(const id of Object.keys(D.squad)){
    const p=M.project();
    M.select(p,id,id==='lucas'?'rider':'foot',id==='lucas'?'stand':'ready');
    const z=R.solve(p,1,67);
    const fixed=()=>JSON.stringify([z.legs,z.weapon,z.sheath,z.arms.L.wrist,z.arms.R.wrist]);
    const before=fixed(),y=z.shoulders[1],left=z.arms.L.shoulder[1];
    z.reduced=true;R.speak(z,emphasis);assert.equal(z.shoulders[1],y);
    z.reduced=false;R.speak(z,emphasis);
    assert.ok(z.shoulders[1]<y&&z.arms.L.shoulder[1]<left&&z.jawDrop>0,id);
    assert.equal(fixed(),before);
    for(const arm of Object.values(z.arms)){
      assert.ok(Math.abs(R.math.dist(arm.wrist,arm.elbow)-R.skeleton.lower)<.001);
    }
  }
});

test('a voiced subtitle keeps closed lips outside the audio, without an active voice cue',()=>{
  const clip={duration:1,performance:{keys:[3,2,1]}};
  const line={side:'ally',text:'今だ！'};
  const plan=[{...line,clip,time:.2}];
  for(const t of [0,.185,1.2,2]){
    assert.equal(T.speaking(plan,line,t),undefined);
    const {clip:reading,offset}=T.portraitCue(plan,line,t);
    assert.equal(Act.cell(reading,offset),0);
    assert.equal(Act.delivery(reading,offset),null);
  }
  assert.deepEqual(T.portraitCue(plan,line,.2),{clip,offset:0});
  assert.equal(T.portraitCue(plan,line,.2,2),undefined);
  assert.equal(T.portraitCue(plan,{...line,side:'enemy'},.3),undefined);
  assert.equal(T.portraitCue([],line,.1),undefined);
});
test('speech keeps the hair and cape pinned while the hands stay on the weapon',()=>{
  const R=require('./motion-studio/rig'),M=require('./motion-studio/model');
  const {dist,sub,add,D}=R.math;
  const p=M.project();
  for(const [id,move] of Object.entries({mira:'sheathe',felix:'draw',gina:'snipe',gareth:'breaker',lucas:'couch'})){
    M.select(p,id,id==='lucas'?'rider':'foot',move);
    for(const frac of [0,.25,.48,.65,1]){
      const z=R.solve(p,M.last(p)*frac,67),{arms,tail,cape}=z;
      const before=JSON.stringify([z.head,z.shoulders,arms,tail,cape,z.nod]);
      R.speak(z,{lift:0,accent:0,jaw:0});
      assert.equal(JSON.stringify([z.head,z.shoulders,arms,tail,cape,z.nod]),before);
      const anchors=()=>JSON.stringify([arms.R.wrist,arms.L.wrist,z.weapon,z.shield,z.sheath,z.horse,z.legs]);
      const fixed=anchors(),mount=sub(cape[0].center,z.shoulders);
      R.speak(z,{lift:.86,accent:.33,jaw:.65});
      assert.equal(anchors(),fixed);
      assert.ok(dist(mount,sub(cape[0].center,z.shoulders))<1e-6);
      const knot=add(z.head,R.turn(R.rotate([0,-20,-20],z.nod*D),z.headTurn));
      assert.ok(dist(knot,z.tail[0])<1e-6);
      for(const arm of Object.values(arms)){
        assert.ok(Math.abs(dist(arm.wrist,arm.elbow)-R.skeleton.lower)<.001);
        assert.ok(Math.abs(dist(arm.shoulder,arm.elbow)-R.skeleton.upper)<.001);
      }
    }
  }
});
