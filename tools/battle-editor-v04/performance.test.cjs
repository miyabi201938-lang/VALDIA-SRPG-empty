const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const D=require('./director-data'),S=require('../battle-presentation-editor/motion-integration');
const T=require('./dialogue-track'),A=require('./anime-pack'),Act=require('./portrait-performance'),audio=require('./trial-audio');
const read=async(name,json)=>{
  const data=fs.readFileSync(path.join(__dirname,'trial-audio',name));
  if(json)return JSON.parse(data.toString('utf8'));
  return new Uint8Array(data);
};
test('27 retakes have an independently verified earlier version. The performance is unchanged by comparison.',async()=>{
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
  assert.equal(alternates,27);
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
    const voices=new Map(D.readings17[id].map(l=>[T.key(id,l.text),{duration:2.28,builtin:true}]));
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
