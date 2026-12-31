const test=require('node:test'),assert=require('node:assert/strict');
const D=require('./director-data'),T=require('./dialogue-track'),L=require('./line-takes');
const S=require('../battle-presentation-editor/motion-integration');
const shared=D.duelProfiles(require('../battle-presentation-editor/speech-library.json').profiles);
const E=S.create();
const cue=c=>time=>D.cue(c,time,{opponents:true,profiles:{local:{},shared},levels:{},configs:c.scene.portraitFx,faces:[]});
const voice=(person,text,duration)=>({person,text,provider:'local',duration});
function cast(id,seconds){
  return new Map(D.library(id,shared).map(r=>[T.key(id,r.text),voice(id,r.text,seconds)]));
}
function schedule(s,voices){
  const c=E.compile(s),line=cue(c),state=structuredClone(c.final);
  T.fit(c,line,voices,true);D.extend(c);T.finish(c,line,voices);
  const readings=T.plan(c,line,voices);
  assert.deepEqual(c.final,state);
  assert.deepEqual(c.scene,s);
  const matched=T.entries(c,line).filter(x=>T.match(c,x.line,voices));
  assert.deepEqual(readings.map(x=>x.text),matched.map(x=>x.line.text));
  for(const [i,r] of readings.entries()){
    const end=r.time+r.clip.duration;
    assert.ok(end<=(readings[i+1]?.time??c.duration)+1e-6,r.text);
    for(const t of [r.time+.001,(r.time+end)/2,end-.001])
      assert.equal(line(t)?.text,r.text,r.text+' @ '+t);
  }
  return {c,readings};
}

test('Every individual reading can take a long recording without losing the line or changing the battle',()=>{
  let count=0;
  for(const id of Object.keys(D.squad)){
    for(const row of D.library(id,shared)){
      const voices=new Map([[T.key(id,row.text),voice(id,row.text,11.95)]]);
      const s=D.rehearsal(E,id,row),orig=E.compile(s);
      const {c,readings}=schedule(s,voices);
      const read=readings.find(r=>r.text===row.text);
      assert.ok(read,id+' '+row.text);
      const last=c.segments.at(-1);
      if(id==='lucas'&&['victory','defeat'].includes(row.action)){
        const h=last.serena;
        assert.ok(h.start>=read.time+read.clip.duration+.139);
        assert.ok(Math.abs((h.time-h.start)-(h.kind==='joy'?.19:.23))<1e-6);
        assert.ok(c.duration>=h.time+2.2);
      }
      for(const [i,a] of c.segments.entries()){
        const old=orig.segments[i];
        assert.ok(Math.abs((old.impact-old.launch)-(a.impact-a.launch))<1e-6);
        assert.equal(c.cues.find(x=>x.kind==='impact'&&x.index===i).time,a.impact);
        if(a.weaponMotion.charge){
          assert.ok(Math.abs((old.impact-old.start)-(a.impact-a.start))<1e-6);
          assert.equal(D.travel(c,a,a.start-.01).blur,0);
        }
      }
      count++;
    }
  }
  assert.equal(count,216);
});

test('Long takes in consecutive attacks and replies share a clock with subtitles and explicit lines',()=>{
  for(const id of Object.keys(D.squad)){
    const voices=cast(id,6.2);
    for(const key of ['duel','showcase','riposte','defense','retreat','evade']){
      const s=D.example(E,key,new URLSearchParams({ally:id,lines:'acted'}));
      schedule(s,voices);
      const r=D.duel17[id].find(x=>x.action==='attack');
      const ally=s.strikes.find(x=>x.actor==='ally');
      if(!ally)continue;
      ally.dialogue={attack:{text:r.text,portrait:''}};
      const c=E.compile(s);
      const line=t=>T.scripted(E,c,t)||cue(c)(t);
      T.fit(c,line,voices,true);D.extend(c);T.finish(c,line,voices);
      const clip=T.plan(c,line,voices).find(x=>x.text===r.text);
      assert.ok(clip?.clip);
      assert.equal(line(clip.time+clip.clip.duration-.001).text,r.text);
    }
  }
});

test('Level, leading and trailing silence, internal breaths and 24 kHz mono WAV export',async()=>{
  const a=new Float32Array(L.rate*3);
  a.fill(.9,L.rate*.5,L.rate);a.fill(-.22,L.rate*2,L.rate*2.25);
  const pcm=L.prepare(a);
  assert.equal(pcm.length,L.rate*2.02);
  assert.equal(pcm[L.rate],0);
  assert.ok(pcm[L.rate*.3]>0&&pcm[L.rate*1.8]<0);
  let peak=0;for(const y of pcm)peak=Math.max(peak,Math.abs(y));
  assert.ok(peak<25900);
  const record={person:'mira',text:'一歩、引け。',pcm};
  const bytes=Buffer.from(await L.wave(record).arrayBuffer());
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.readUInt32LE(24),L.rate);
  assert.equal(bytes.readUInt16LE(22),1);
  assert.equal(bytes.readUInt32LE(40),pcm.length*2);
  assert.equal(bytes.readInt16LE(44+L.rate*2*.3),pcm[L.rate*.3]);
  assert.throws(()=>L.prepare(new Float32Array(L.rate)),/聞こえません/);
  assert.throws(()=>L.prepare(new Float32Array(L.rate*13)),/12秒/);
  assert.throws(()=>L.validate({...record,person:'__proto__'}));
  assert.throws(()=>L.validate({...record,text:'  '}));
  assert.throws(()=>L.validate({...record,pcm:new Int16Array(22)}));
});
