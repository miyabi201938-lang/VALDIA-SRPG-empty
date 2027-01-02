/* node --test tools/battle-editor-v04/efforts.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const Audio=require('./trial-audio'),Pack=require('./anime-pack'),Track=require('./dialogue-track'),D=require('./director-data');
const E=require('../battle-presentation-editor/motion-integration').create();
const shared=D.duelProfiles(require('../battle-presentation-editor/speech-library.json').profiles);
const read=async(name,json)=>{
  const data=fs.readFileSync(path.join(__dirname,'trial-audio',name));
  return json?JSON.parse(data.toString('utf8')):new Uint8Array(data);
};
async function library(){
  const p=Pack.media();
  await Audio.efforts(p,read,Pack,Track);
  for(const clip of p.efforts.values()){
    // Conservative upper bound for a 160 kb/s MP3 with its header and padding.
    clip.duration=clip.data.length/20000;
  }
  return p.efforts;
}
test('eight distinct dry efforts for each of the five speakers, separated from lines and horse calls',async()=>{
  const bank=await library();
  assert.equal(bank.size,40);
  assert.equal(new Set([...bank.values()].map(v=>v.hash)).size,40);
  for(const id of Object.keys(D.squad))for(const slot of Object.keys(Track.effortNames)){
    const clip=bank.get(Track.effortKey(id,slot));
    assert.ok(clip.builtin&&clip.duration>.16&&clip.duration<1.1&&clip.accent>0&&clip.accent<clip.duration);
    assert.equal(clip.person,id);
    assert.ok(!bank.has(Track.key(id,clip.text)));
    assert.equal(Buffer.from(clip.data.slice(0,3)).toString(),'ID3');
  }
});
test('a damaged effort pack never displaces personal recordings or partially installs',async()=>{
  for(const bad of ['efforts.bin','efforts.json']){
    const p=Pack.media(),clip={local:true};
    p.voices.set('mira',clip);
    await assert.rejects(Audio.efforts(p,async(name,json)=>{
      const data=await read(name,json);
      if(name===bad){
        if(json)data.clips[0].person='serena';else data[132]^=1;
      }
      return data;
    },Pack,Track));
    assert.equal(p.voices.get('mira'),clip);assert.equal(p.efforts.size,0);
  }
});
test('efforts follow attack, guard and pain cues while retaining the full subtitles and outcomes',async()=>{
  const bank=await library();
  for(const id of Object.keys(D.squad)){
    for(const take of ['clutch','riposte','showcase','duel','defense','evade','retreat']){
      const s=D.example(E,take,new URLSearchParams({ally:id,lines:'acted'}));
      const c=E.compile(s),final=structuredClone(c.final);
      const lineAt=t=>D.cue(c,t,{opponents:true,profiles:{local:{},shared},levels:{},configs:c.scene.portraitFx,faces:[]});
      Track.fit(c,lineAt,bank,true);D.extend(c);Track.finish(c,lineAt,bank);
      const cues=Track.plan(c,lineAt,bank);
      const list=Track.entries(c,lineAt).filter(v=>Track.match(c,v.line,bank));
      assert.deepEqual(cues.map(v=>v.text),list.map(v=>v.line.text),id+' '+take);
      if(take==='clutch'){
        assert.deepEqual(cues.map(v=>v.clip.effort),['evade','guard','quick','hit','critical','breath']);
      }
      for(const [i,row] of cues.entries()){
        assert.equal(row.clip.person,id);
        const val=row.time+row.clip.accent;
        assert.equal(row.text,lineAt(val)?.text,id+' '+take+' '+row.clip.effort);
        assert.equal(Track.speaking(cues,lineAt(val),val).clip,row.clip);
        assert.ok(row.time+row.clip.duration<=(cues[i+1]?.time??c.duration)+.001);
        if(list[i].line.phase==='attack'){
          const seg=c.segments.find(q=>q.actor===row.side&&q.impact>=val-1e-8);
          assert.ok(seg);
          if(seg.style==='ranged')assert.ok(Math.abs(seg.release-val)<.001);
          else assert.ok(val<seg.impact&&seg.impact-val<.55);
        }
      }
      assert.deepEqual(c.final,final);
    }
  }
});
