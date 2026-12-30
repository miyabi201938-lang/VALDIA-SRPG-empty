// node --test tools/battle-editor-v04/choreography.test.cjs
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const D=require('./director-data'),S=require('../battle-presentation-editor/motion-integration');
const W=require('../battle-presentation-editor/weapon-motion'),R=require('./reaction-fx'),F=require('./foley/bank');
const L=require('../character-graphics-editor/motion-storage'),P=require('./frame-pack');
const M=require('./motion-studio/model'),Rig=require('./motion-studio/rig');
const index=L.imageIndex(require('../../assets/character-library/index.json'));
const library=L.asLibrary(L.normalize(require('../../assets/character-library/motion-index.json')),index);
const E=S.create();E.setLibraries(null,D.presentationLibrary(library));
const make=(key,edit=()=>{},tracks={})=>{
  const raw=D.example(E,key);edit(raw);
  return D.extend(E.compile(raw,{},{},{},tracks),tracks);
};
const near=(v,x,d=1e-7)=>assert.ok(Math.abs(v-x)<d,v+' / '+x);
const at=(c,t)=>D.present(c,E.evaluate(c,t));

test('48 kHz mono PCM covers all standard cues and every variation stays inside the bank',()=>{
  const raw=fs.readFileSync(path.join(__dirname,'foley','courtyard.wav'));
  assert.equal(raw.toString('ascii',0,4),'RIFF');
  assert.equal(raw.toString('ascii',8,16),'WAVEfmt ');
  assert.equal(raw.readUInt32LE(4)+8,raw.length);
  assert.equal(raw.readUInt16LE(20),1);assert.equal(raw.readUInt16LE(22),1);
  assert.equal(raw.readUInt32LE(24),48000);assert.equal(F.rate,48000);
  assert.equal(raw.readUInt16LE(34),16);assert.equal(raw.toString('ascii',36,40),'data');
  assert.equal(raw.readUInt32LE(40)+44,raw.length);
  const ids=R.sounds.map(([k])=>k).filter(k=>!['auto','none'].includes(k));
  assert.deepEqual(Object.keys(F.clips).sort(),[...ids,'knee','drop','slide','latch'].sort());
  const ranges=[];
  for(const [sound,variations] of Object.entries(F.clips)){
    for(const [variant,[offset,size]] of variations.entries()){
      assert.ok(offset>=0&&size>=4800);
      const clip=F.voice({sound,variant});
      near(clip.start*F.rate,offset);near(clip.duration*F.rate,size);
      assert.ok(clip.rate>0&&clip.gain>0);
      ranges.push([offset,size]);
      let peak=0;
      for(let i=offset;i<offset+size;i++)peak=Math.max(peak,Math.abs(raw.readInt16LE(44+i*2)));
      assert.ok(peak>1000&&peak<32767,sound+' '+peak);
    }
  }
  let end=0;
  for(const [offset,size] of ranges.sort((a,b)=>a[0]-b[0])){
    assert.equal(offset,end?end+576:0);
    assert.ok(raw.subarray(end*2+44,offset*2+44).every(b=>b===0));
    end=offset+size;
  }
  assert.equal((end+576)*2+44,raw.length);
  assert.ok(raw.subarray(end*2+44).every(b=>b===0));
  assert.equal(ranges.length,47);
  assert.equal(F.select('none'),null);assert.equal(F.voice({sound:'constructor'}),null);
});

test('a studio file and a direct transfer hold the same cels on a non-uniform time sheet',()=>{
  const durations=[105,138,168,85,79,61],frames=durations.map((_,i)=>'f'+i);
  const old=P.timing({durations,order:[0,1,2,3,4,5],impact:2},frames.length);
  const direct=P.timing({durations,impact:2},frames.length);
  assert.deepEqual(old,direct);
  assert.deepEqual(P.track(frames,106,old),{duration:636,contact:243});
  for(const time of [0,.104,.105,.242,.243,.4,.411,.56,.78])
    assert.equal(P.at(frames,'attack',time,106,old),P.at(frames,'attack',time,106,direct));
  assert.equal(P.at(frames,'attack',.243,106,old),'f2');
  const repeated=P.timing({durations:[42,84,42],order:[0,1,1,2],impact:1},4);
  assert.equal(repeated.durations,undefined);
  assert.deepEqual(P.track(['a','b','b','c'],42,repeated),{duration:168,contact:42});
  assert.throws(()=>P.timing({durations:[40,1],order:[0,1]},2));
});

test('one forward cut through hit-stop, reaction and recovery, including a long edited fall',()=>{
  for(const rate of [.5,1,2])for(const pause of [0,100,300]){
    const edit=x=>{x.motionSpeed.attack=rate;x.hitStop.hit=pause};
    const a=make('retreat',edit),b=make('retreat',edit,{ally:{defeat:{duration:3340}}});
    const s=a.segments.at(-1),long=b.segments.at(-1);
    near(s.impact,long.impact);near(s.settle,long.settle);near(D.returnAt(s),D.returnAt(long));
    assert.ok(long.end>s.end);
    const swing=t=>D.swing(long,E.motionTime(long,t),6,11);
    assert.ok(D.windup(s)>=s.start&&D.windup(s)<s.impact);
    near(swing(D.windup(s)),0);near(swing(s.impact),6);near(swing(s.impact+s.hitStopSeconds),6);
    near(swing(s.end),11);near(swing(long.end),11);
    let n=0,last=0;
    for(let j=0;j<=800;j++){
      const t=s.start+(long.end-s.start)*j/800,f=swing(t);
      assert.ok(f>=last-1e-7&&f<=11);
      if(last<6&&f>=6)n++;
      last=f;
    }
    assert.equal(n,1);
    assert.equal(at(b,s.end+.1).units.enemy.pose,'idle');
    assert.equal(at(b,s.impact-.001).units.ally.hp,6);assert.equal(at(b,s.impact).units.ally.hp,0);
    assert.equal(b.cues.filter(v=>v.index===long.index&&v.kind==='impact').length,1);
  }
});

test('protect explicit cel markers and align the original painted attack, parry and dodge',()=>{
  const before=structuredClone(library),display=D.presentationLibrary(library);
  const orig=library.motions.find(m=>m.id==='mira-mobile-infantry-sword-attack-20261226');
  const marked={...orig,impactFrameId:orig.frames[5].id};
  const own={...orig,id:'private'};
  assert.deepEqual(D.presentationLibrary({motions:[marked,own]}).motions,[marked,own]);
  assert.deepEqual(library,before);
  const edited=display.motions.find(m=>m.id===orig.id);
  assert.equal(edited.frames.reduce((n,f)=>n+f.ms,0),540);
  assert.equal(edited.frames[0].ms+edited.frames[1].ms,243);
  assert.deepEqual(M.presentationMotion(edited),edited);
  const c=make('duel'),d=make('evade');
  for(const [scene,s,idx] of [[c,c.segments[0],2],[c,c.segments[1],2],[c,c.segments[2],3],[d,d.segments[0],3]]){
    const cel=t=>at(scene,t).units.ally.motionFrame.frameIndex;
    assert.equal(cel(s.impact-.001),idx-1);
    assert.equal(cel(s.impact),idx);
    assert.equal(cel(s.impact+s.hitStopSeconds*.96),idx);
  }
  const clash=c.segments[1];
  assert.equal(at(c,clash.impact-.09).units.ally.pose,'guard');
  assert.equal(at(c,clash.impact-.09).units.ally.hp,30);
  assert.equal(at(c,clash.impact).units.ally.hp,27);
  const trial=(contact)=>W.compile(null,{actor:'enemy',character:'enemy',weapon:'sword',
    targetCharacter:'mira',outcome:'guard',targetTracks:{guard:{duration:600,contact}}});
  for(const marker of [null,0,150,550]){
    const w=trial(marker);
    assert.equal(w.anticipation,marker||0);
    near(W.evaluate(w,w.impact).units.ally.reactionTime||0,(marker||0)/1000);
    assert.equal(W.evaluate(w,w.impact-.001).units.ally.pose,marker?'guard':'idle');
  }
});

test('loss holds the correct character at full opacity and honours per-cel exposure times',()=>{
  const noTail=x=>{x.direction.closingMs=0};
  for(const [key,side] of [['duel','enemy'],['retreat','ally'],['dismount','ally']]){
    const c=make(key,noTail),s=c.segments.at(-1),f=s.fall;
    near(f.start,s.impact+s.hitStopSeconds);near(f.knee-f.start,.45);
    near(f.weapon-f.start,.72);near(f.body-f.start,1.08);
    assert.ok(c.duration>=f.end+.68-1e-7);
    for(const t of [c.duration,f.body,s.impact,f.weapon,f.knee]){
      const frame=at(c,t),u=frame.units[side];
      assert.equal(u.hp,0);assert.equal(u.pose,'defeat');assert.equal(u.opacity,1);
      near(u.poseTime,Math.max(0,t-f.start));
      assert.equal(D.isRecoil(D.frameOrStandby(c,frame,side,u)),key==='retreat');
    }
    const mark=D.studioShot(E,c,side,f.knee);
    assert.deepEqual(mark,{role:key==='dismount'?'rider':'foot',action:'defeat'});
    const track={duration:1518,contacts:Array.from({length:16},(_,i)=>i*90+(i>5?78:0)),dismount:key==='dismount'};
    const changed=make(key,noTail,{[side]:{defeat:track}}).segments.at(-1).fall;
    near(changed.knee,f.knee);near(changed.weapon-f.weapon,.078);near(changed.body-f.body,.078);
    assert.equal(D.fallIndex(changed,f.start-.01),0);
    assert.equal(D.fallIndex(changed,changed.knee+.165),M.fall.knee);
    assert.equal(D.fallIndex(changed,changed.weapon),M.fall.weapon);
    assert.equal(D.fallIndex(changed,changed.body),M.fall.body);
    assert.equal(D.fallIndex(changed,changed.end+.8),M.fall.last);
    if(f.hooves)f.hooves.forEach((t,i)=>near(changed.hooves[i]-t,i?.078:0));
  }
  const hand=make('retreat',x=>{x.assets.ally.poses.defeat={frameMs:500,frames:['a.png','b.png','c.png','d.png']}});
  const fall=hand.segments.at(-1).fall;near(fall.end-fall.start,2);
  assert.equal(E.frameAt(hand.scene.assets.ally,'defeat',2.9),'d.png');
  assert.throws(()=>P.timing({figureScale:3},16));
  assert.deepEqual(P.timing({figureScale:1.2,dismount:true},16),{figureScale:1.2,dismount:true});
});

test('sound follows contacts once, respects assigned effects and omits the second whoosh on a miss',()=>{
  for(const key of Object.keys(D.takes)){
    const c=make(key),score=R.soundPlan(c),s=c.segments.at(-1);
    assert.deepEqual(score,R.soundPlan(c));
    assert.ok(score.every((v,i)=>v.time>=0&&v.time<c.duration&&(!i||v.time>=score[i-1].time)&&F.voice(v)));
    for(const [kind,contact] of [['knee','knee'],['drop','weapon'],['fall','body']]){
      const silent=kind==='drop'&&['unarmed','magic','bow'].includes(c.scene.motion.sides[s.target].weapon);
      assert.deepEqual(score.filter(v=>v.sound===kind).map(x=>x.time),s.fall&&!silent?[s.fall[contact]]:[]);
    }
    for(const x of c.segments){
      const parts=score.filter(y=>y.index===x.index);
      const impacts=parts.filter(y=>y.kind==='impact');
      assert.equal(impacts.length,x.outcome==='miss'&&x.style==='melee'?0:1);
      if(x.style==='ranged'){
        const loose=parts.filter(y=>y.sound==='bow');
        assert.equal(loose.length,1);near(loose[0].time,x.release);
        if(x.outcome==='miss'){
          assert.equal(impacts[0].sound,'swing');near(impacts[0].time,x.impact);
        }
      }
      assert.equal(parts.filter(y=>['attack','followup'].includes(y.action)).length,1);
    }
    if(s.fall?.hooves)assert.deepEqual(score.filter(y=>y.index===s.index&&y.sound==='hoof').map(j=>j.time),s.fall.hooves);
  }
  const fallSounds=c=>R.soundPlan(c).filter(v=>v.action==='defeat').map(v=>v.sound);
  assert.deepEqual(fallSounds(make('retreat',x=>{x.reactionMedia.defeat.sound='none'})),[]);
  assert.deepEqual(fallSounds(make('retreat',x=>{x.reactionMedia.defeat.sound='fall'})),['fall']);
  assert.deepEqual(fallSounds(make('retreat',x=>{x.motion.sides.ally.weapon='unarmed'})),['knee','fall']);
  const manual=R.soundPlan(make('retreat'),cue=>R.resolveAction(cue.action,{},cue.context,{sound:'own.ogg'}));
  assert.deepEqual(manual.filter(c=>c.action==='defeat').map(c=>c.url),['own.ogg']);
  const c=make('duel'),s=c.segments[0],steps=R.soundPlan(c).filter(v=>v.action==='move');
  near(steps[0].time,s.start+1.44);near(steps[1].time-steps[0].time,.27);near(steps[2].time,s.launch+.105);
});

test('planted knee, released weapons and retreating diagonal pairs remain grounded in eight directions',()=>{
  const p=M.project();
  for(const role of ['foot','rider'])for(const weapon of Object.keys(M.weapons)){
    M.select(p,'lucas',role,'collapse');M.who(p).weapon=weapon;
    for(let angle=0;angle<360;angle+=45){
      const knee=Rig.solve(p,M.fall.knee,angle).legs.R.knee;
      let prior=null;
      for(let i=0;i<=60;i++){
        const f=i/4,z=Rig.solve(p,f,angle);
        near(Rig.math.dist(z.weapon.grip,z.weapon.tip),z.weapon.reach);
        if(f>=M.fall.knee){assert.deepEqual(z.legs.R.knee,knee);assert.equal(z.legs.R.kneeContact,true)}
        if(f>=M.fall.weapon&&z.weapon.reach)assert.ok(z.weapon.tip[1]<=0);
        if(role==='rider'){
          if(i===0)assert.deepEqual(z.body,z.horse.seat);
          for(const [j,leg] of z.horse.legs.entries()){
            if(leg.step.contact&&prior?.legs[j].step.contact)near(leg.toe[2],prior.legs[j].toe[2]);
            assert.ok(leg.toe[1]<=0);
          }
          prior=z.horse;
        }
      }
    }
  }
});
