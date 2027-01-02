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
test('the body breathes before an attack and finishes the cry after a subtitle change',()=>{
  const clip={duration:.65,effort:'strike',person:'mira',performance:{keys:new Uint8Array(12).fill(3)}};
  const row={time:1,side:'ally',text:'そこだ！',clip,breath:.14};
  const spoken=[row],cue=(t,speed)=>T.bodyCue(spoken,'ally',t,speed);
  const intake=Act.gesture(cue(.94));
  assert.ok(intake.lift>.1);assert.equal(intake.jaw,0);
  assert.equal(Act.cell(clip,cue(.94).offset),0);
  assert.equal(cue(.83),undefined);
  assert.equal(T.bodyCue([{...row,breath:0}],'ally',.94),undefined);
  assert.equal(T.portraitCue(spoken,{side:'enemy',text:'ぐっ！'},1.2),undefined);
  assert.equal(Act.gesture(cue(1.2)).jaw,1);
  assert.equal(T.bodyCue(spoken,'enemy',1.2),undefined);
  assert.equal(cue(1.2,2),undefined);assert.equal(cue(1.2,0),undefined);
  assert.equal(cue(1.7),undefined);assert.equal(cue(1.5,.5),undefined);
  assert.ok(Math.abs(cue(1.1,.5).offset-.2)<1e-6);
});
test('only the original six Mira ready drawings use registered shoulder, neck and lip joints',()=>{
  const C=require('./performance-cels'),gear=require('./motion-studio/gear');
  const img={naturalWidth:512,naturalHeight:512},voice={lift:.65,accent:.6,jaw:.8};
  for(const sourcePose of ['ready','idle'])for(let frameIndex=0;frameIndex<6;frameIndex++){
    const id=k=>'mira-mobile-infantry-sword-'+k+'-20261226';
    const f={motionId:id(sourcePose),sourcePose,frameIndex,assetId:id('ready')+'-0'+(frameIndex+1),source:'github',height:512};
    const a={registered:true,unit:{motionFrame:f},sheath:gear.registered(f)};
    const rig=C.mira(a,img,voice);
    assert.ok(rig.dy<0&&rig.nod>0&&rig.lean>0);
    assert.ok(rig.lip[1]<rig.neck[1]&&rig.neck[1]<rig.root[1]);
    assert.equal(C.mira({...a,local:true},img,voice),undefined);
    assert.equal(C.mira({...a,registered:false},img,voice),undefined);
    assert.equal(C.mira(a,img,null),undefined);
    f.assetId='custom';assert.equal(C.mira(a,img,voice),undefined);
  }
});
test('the grip and lance share a rigid rotation, without mutating saddle or override data',()=>{
  const C=require('./performance-cels'),voice={lift:.8,accent:.72,jaw:.9};
  const src=require('./trial-art/index.json').figures.lance[0];
  const row=Object.freeze({...src,bundled:true,sheet:'lance',index:0});
  const result=C.rider(row,voice),before=A.lancePose(row,.94),after=A.lancePose(result,.94);
  const length=p=>Math.hypot(p.tip.x-p.hand.x,p.tip.y-p.hand.y);
  assert.ok(after.hand.y<before.hand.y);
  assert.ok(Math.abs(length(before)-length(after))<1e-6);
  assert.ok(Math.abs((after.angle-before.angle)-result.breath.lean)<1e-6);
  assert.deepEqual([row.x,row.y,row.box],[result.x,result.y,result.box]);
  assert.equal(row.lance,src.lance);assert.equal(row.breath,undefined);
  for(const extra of [{index:1},{bundled:false},{sheet:'dismount'},{lance:[0,0,0,1]}]){
    const other={...row,...extra};
    assert.equal(C.rider(other,voice),other);
  }
  assert.equal(C.rider(row,null),row);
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
