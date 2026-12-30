const test=require('node:test'),assert=require('node:assert/strict');
const D=require('./director-data'),T=require('./dialogue-track'),A=require('./anime-pack');
const audio=require('./trial-audio'),S=require('../battle-presentation-editor/motion-integration');
const shared=D.duelProfiles(require('../battle-presentation-editor/speech-library.json').profiles);
const fs=require('node:fs/promises'),path=require('node:path');
const E=S.create();
const scene=(ally,key,condition='')=>D.example(E,key,new URLSearchParams({ally,lines:'acted',condition}));
const cue=(c,local={})=>time=>D.cue(c,time,{opponents:true,profiles:{local,shared},levels:{},configs:c.scene.portraitFx,faces:[]});

test('Each actor has 10 situations and 6 distinct HP / stamina readings. Local lines take priority.',()=>{
  for(const id of Object.keys(D.squad)){
    const rows=D.duel17[id];
    assert.equal(new Set(rows.map(r=>r.text)).size,16);
    assert.equal(new Set(rows.map(r=>r.action)).size,10);
    const lookup=rows.filter(r=>r.action==='attack');
    assert.deepEqual(lookup.map(r=>r.health||r.staBand||''),['','wounded','heavy','critical','light','medium','heavy']);
    const library=D.library(id,shared);
    for(const r of rows)assert.equal(library.filter(q=>q.text===r.text).length,1);
    for(const [i,condition] of ['','wounded','heavy','critical','tired','winded','spent'].entries()){
      const s=scene(id,'duel',condition),c=E.compile(s);
      assert.equal(cue(c)(0).text,lookup[i].text,id+' '+condition);
      assert.equal(E.normalize(JSON.parse(JSON.stringify(s))).direction.lineSet,'acted');
      const custom={[id]:[{action:'attack',text:'個別台本'}]};
      assert.equal(cue(c,custom)(0).text,'個別台本');
      s.direction.lineSet='standard';
      const standard=E.compile(s);
      assert.equal(D.newReading(id,cue(standard)(0)?.text),false);
      assert.deepEqual(c.final,standard.final);
      s.direction.lineSet='unknown';
      assert.throws(()=>E.normalize(s),/台詞集/);
    }
  }
});

test('Packed voices follow the active subtitle through the last syllable and never overlap',async()=>{
  const pack=A.media();
  await audio.populate(pack,async(name,json)=>{
    const data=await fs.readFile(path.join(__dirname,'trial-audio',name));
    return json?JSON.parse(data.toString()):new Uint8Array(data);
  },A,T);
  // A conservative bound for the bundled constant 160 kb/s MP3s, including
  // padding. Playback in the browser uses AudioBuffer.duration.
  for(const clip of pack.voices.values())clip.duration=clip.data.byteLength/20000;
  for(const id of ['gina','gareth','felix']){
    for(const row of D.duel17[id])assert.ok(pack.voices.get(T.key(id,row.text))?.duration>.2);
    for(const key of ['showcase','riposte','duel','defense','evade','retreat']){
      const s=scene(id,key),c=E.compile(s),at=cue(c),v=pack.voices;
      const baseline=JSON.parse(JSON.stringify(c.final));
      T.fit(c,at,v,true);D.extend(c);T.finish(c,at,v);
      const plan=T.plan(c,at,v),script=T.entries(c,at).filter(q=>T.match(c,q.line,v));
      assert.deepEqual(plan.map(r=>r.text),script.map(q=>q.line.text),id+' '+key);
      for(const [i,x] of plan.entries()){
        const end=x.time+x.clip.duration;
        assert.ok(end<=(plan[i+1]?.time??c.duration)+.001);
        for(const t of [x.time+.001,end-.001])assert.equal(at(t)?.text,x.text,[id,key,t].join(' '));
      }
      assert.deepEqual(c.final,baseline);
    }
  }
});

test('Rehearse every script row at its own HP and stamina, including the ten actions and three support cues',async()=>{
  const pack=A.media();
  await audio.populate(pack,async(name,json)=>{
    const b=await fs.readFile(path.join(__dirname,'trial-audio',name));
    return json?JSON.parse(b.toString()):new Uint8Array(b);
  },A,T);
  for(const clip of pack.voices.values())clip.duration=clip.data.byteLength/20000;
  const voices=pack.voices,ran=new Set();
  let n=0,recordings=0;
  for(const id of Object.keys(D.squad)){
    const rows=D.library(id,shared);
    for(const [index,row] of rows.entries()){
      const mark=id+' '+row.text,acted=D.newReading(id,row.text);
      const p=new URLSearchParams({ally:id,lines:acted?'acted':'standard',
        ...(acted?{cue:D.readingCode(row)}:{row:String(index+1)})});
      const request=D.readingFrom(p,shared);
      assert.deepEqual(request,{actor:id,row},mark);
      const trial=D.rehearsal(E,id,row),c=E.compile(trial),at=cue(c),expected=structuredClone(c.final);
      T.fit(c,at,voices,true);D.extend(c);T.finish(c,at,voices);
      const entry=T.entries(c,at).find(x=>x.line.side==='ally'&&x.line.action===row.action&&x.line.text===row.text);
      assert.ok(entry,mark);
      const time=entry.time+1e-6,config=trial.portraitFx.ally;
      const hp=E.evaluate(c,time).units.ally.hp;
      const actual=S.speechContext({maxHp:trial.units.ally.maxHp,maxSta:config.maxSta,
        sta:D.stamina(c,'ally',time,config.sta)}, {},hp,row.action);
      if(row.health)assert.equal(actual.health,row.health,mark);
      if(row.staBand)assert.equal(actual.staBand,row.staBand,mark);
      if(['defeat','victory'].includes(row.action)&&id==='lucas')
        assert.equal(c.segments.at(-1).serena.kind,row.action==='victory'?'joy':'grief');
      const v=T.match(c,entry.line,voices);
      if(v){
        const sample=T.plan(c,at,voices).find(q=>q.clip===v);
        assert.ok(sample,mark);
        assert.equal(at(sample.time+v.duration-.001)?.text,row.text,mark);
        recordings++;
      }
      assert.deepEqual(c.final,expected);
      assert.deepEqual(E.normalize(JSON.parse(JSON.stringify(c.scene))),trial);
      ran.add(row.action);n++;
    }
  }
  assert.deepEqual([...ran].sort(),[...S.speechActions].sort());
  assert.equal(n,216);
  assert.equal(recordings,84);
});

test('No reading can force a different speaker, unverified URL or changed condition',()=>{
  const row=D.duel17.gina.at(-1),trial=D.rehearsal(E,'gina',row);
  const fresh=()=>D.extend(E.compile(trial));
  assert.equal(cue(fresh())(0).text,row.text);
  assert.equal(cue(fresh(),{gina:[{action:'attack',text:'端末の台本'}]})(0).text,'端末の台本');
  const reading=trial.direction.reading;
  for(const changes of [{actor:'unknown'},{text:''},{action:'fake'},{staBand:'broken'},{portraitExpression:'bad'}]){
    const direction={...trial.direction,reading:{...reading,...changes}};
    assert.throws(()=>E.normalize({...trial,direction}),/台詞と条件/);
  }
  reading.portrait='https://example.org/no.png';
  assert.equal(fresh().scene.direction.reading.portrait,undefined);
  trial.portraitFx.ally.sta=10;
  assert.notEqual(cue(fresh())(0).text,row.text);
  D.castAlly(trial,'mira');
  assert.equal(trial.direction.reading,undefined);
});
