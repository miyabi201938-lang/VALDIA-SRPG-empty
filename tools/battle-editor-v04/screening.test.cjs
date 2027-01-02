/* node --test tools/battle-editor-v04/screening.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const D=require('./director-data'),S=require('../battle-presentation-editor/motion-integration');
const M=require('./motion-studio/model'),R=require('./motion-studio/rig'),G=require('./motion-studio/gear');
const O=require('./opponents'),AI=require('./squad-lines'),Track=require('./dialogue-track'),A=require('./anime-pack');
const L=require('../character-graphics-editor/motion-storage');
const people=require('../character-encyclopedia/profiles.json').people;
const profiles=require('../battle-presentation-editor/speech-library.json').profiles;
const classes=require('../class-equipment/catalog.json').classes;
const E=S.create(),shared=require('../../assets/character-library/motion-index.json');
const assets=L.imageIndex(require('../../assets/character-library/index.json'));
E.setLibraries(null,D.presentationLibrary(L.asLibrary(L.normalize(shared),assets)));
const near=(a,b,eps=.0001)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
const make=(name,edit=()=>{})=>{const sc=D.example(E,name);edit(sc);return D.extend(E.compile(sc))};
const options=(c,local={})=>({opponents:true,profiles:{local,shared:profiles},levels:{},configs:c.scene.portraitFx,faces:[]});
test('the five cast entries, studio scale and battle defaults agree with the current character profiles',()=>{
  const p=M.project(),sc=D.example(E);
  assert.deepEqual(M.heights,{mira:178,lucas:187,gareth:195,felix:175,gina:168});
  for(const [id,cm] of Object.entries(M.heights)){
    assert.equal(cm,parseInt(people[id].height,10));
    const a=p.cast[id];assert.equal(M.mantleOf(a),'seventeenth');
    near(a.scale,cm/178);
    assert.ok(D.castAlly(sc,id));assert.equal(sc.units.ally.heightCm,cm);
    delete sc.units.ally.heightCm;
    assert.equal(E.normalize(sc).units.ally.heightCm,cm);
    sc.units.ally.heightCm=181.5;
    assert.equal(E.normalize(sc).units.ally.heightCm,181.5);
  }
  assert.equal(D.castAlly(sc,'__proto__'),false);
  assert.equal(M.mantleOf(M.guardModel('enemy','衛兵','sword')),'personal');
  const ally={side:'ally',name:'ルーカス',characterId:'lucas',weaponType:'lance',hp:12,maxHp:20};
  const enemy={side:'enemy',name:'守備兵',characterId:'enemy',weaponType:'sword',hp:18,maxHp:25,ai:{profile:'support'}};
  const input={attacker:ally,defender:enemy,strike:{hpAfter:13,hit:true},enemyMission:{profile:'retreat'}};
  const s=S.fromStrike(input);
  assert.equal(s.units.ally.heightCm,187);assert.equal(s.direction.enemyDefaultAI,'support');
  const custom=S.fromStrike({...input,attacker:{...ally,heightCm:180},enemyMission:{profile:'guard',guardRadius:0}});
  assert.equal(custom.direction.enemyDefaultAI,'guard');assert.equal(custom.units.ally.heightCm,180);
});
test('15 classes use 5 concealed silhouettes per country with a separate elite cast',()=>{
  const scene=D.example(E,'defense');
  assert.deepEqual(O.units.map(u=>u.id),classes.map(u=>u.id));
  const mob=new Set(),named=new Set();
  assert.equal(O.nations.length,6);
  for(const nation of O.nations){
    assert.ok(fs.existsSync(path.resolve(__dirname,nation.flag)));
    for(const u of O.units){
      assert.ok(O.assign(scene,u.id));
      assert.ok(O.uniform(scene,nation.id,'regular'));
      const r=O.cast(scene);mob.add(r.portraitId);
      assert.ok(r.regular);assert.equal(r.country.id,nation.id);
      assert.equal(scene.motion.sides.enemy.weapon,u.weapon);
      const guard=O.dress(M.guardModel('enemy',r.title,r.weapon),r);
      assert.equal(M.mantleOf(guard),'personal');
      assert.ok(O.uniform(scene,nation.id,'elite'));
      const hero=O.cast(scene);named.add(hero.portraitId);
      assert.ok(!hero.regular);assert.equal(hero.portraitId,u.id);
    }
  }
  assert.equal(mob.size,30);assert.equal(named.size,15);assert.equal(O.portraitIds.size,49);
  for(const id of ['gareth','gina','felix','lucas'])assert.ok(O.portraitIds.has(id));
  assert.ok(!O.portraitIds.has('mira'));
  assert.equal(O.uniform(scene,'unknown','regular'),false);
  scene.motion.sides.enemy.character='gina';
  assert.equal(O.cast(scene),null);
  assert.equal(O.assign(scene,'heavy-armor'),false);
});
test('eight orders cover each action and every HP / stamina band independent of seek direction',()=>{
  assert.deepEqual(Object.values(AI.profiles),['突撃','待機','防衛','慎重','連携','支援','撤退','指揮官']);
  const sc=D.example(E,'defense'),orders=new Set();
  for(const k of Object.keys(AI.profiles)){
    assert.ok(AI.set(sc,k));
    const role=O.cast(E.normalize(JSON.parse(JSON.stringify(sc))));
    assert.equal(role.ai,k);
    orders.add(O.say(role,{action:'attack',health:'healthy',staBand:'fresh'}).text);
    const openers=new Set();
    for(const temper of Object.keys(O.temperaments)){
      openers.add(O.say({...role,temper},{action:'attack',health:'healthy',staBand:'fresh'}).text);
      const seen=new Set();
      for(const health of S.speechHp.slice(0,4))for(const staBand of S.speechSta)for(const action of AI.actions){
        const ctx={action,health,staBand},r={...role,temper};
        const line=O.say(r,ctx,1);
        assert.ok(line.text.trim()&&!line.text.includes('undefined')&&line.text.length<=56);
        assert.deepEqual(O.say(r,ctx,1),line);
        if(action==='attack')seen.add(line.text);
        assert.ok(S.portraitExpressions.includes(line.portraitExpression));
      }
      assert.equal(seen.size,16,k+' '+temper);
    }
    assert.equal(openers.size,6,k);
    const end=O.say(role,{action:'defeat',health:'defeated',staBand:'heavy'},1);
    assert.equal(end.portraitExpression,'defeat');
  }
  assert.equal(orders.size,8);
  sc.direction.enemyDefaultAI='wait';
  assert.equal(AI.set(sc,'__proto__'),false);
  AI.set(sc,'');assert.equal(O.cast(sc).ai,'wait');
  sc.direction.enemyAI='bogus';assert.throws(()=>E.normalize(sc),/部隊AI/);
});
test('stage and squad exports preserve actual unit, guard radius and mission precedence',()=>{
  const input=require('../../workbench/enemy-ai/squad-example.json');
  const ai=require('../../workbench/enemy-ai/squad').create(input);
  const rows=AI.read(input);
  for(const row of rows){
    assert.equal(row.profile,ai.missionFor(row.id).profile??'assault');
    const own={profile:'retreat'},mission=ai.missionFor(row.id);
    assert.equal(S.speechAI(mission,own,'assault'),ai.missionFor(row.id,own).profile);
  }
  const stage=require('../../stages/stage-01-night-forest-ambush/stage.json');
  const lib=require('../character-build-v2/design-library.json');
  const roster=lib.entries.find(x=>x.id===stage.designVersion).design.characters;
  const imported=AI.read(stage,roster);assert.equal(imported.length,stage.placements.filter(x=>x.side==='enemy').length);
  const draft=structuredClone(stage),unit=draft.placements.find(u=>u.side==='enemy');
  const group=draft.groups.find(g=>g.id===unit.group);
  const select=()=>AI.read(draft,{[unit.characterId]:{ai:{profile:'cautious'}}}).find(r=>r.id===unit.id);
  group.mission={profile:'cooperate'};assert.equal(select().profile,'cautious');
  unit.ai={profile:'commander'};assert.equal(select().profile,'commander');
  group.mission={profile:'guard',guardRadius:0};assert.equal(select().profile,'guard');
  const bad=structuredClone(input);bad.groups.push(bad.groups[0]);assert.throws(()=>AI.read(bad));
  assert.throws(()=>AI.read({groups:[]}));
});
test('an explicit line overrides orders and visiting a deep link only changes the sample',()=>{
  const first=D.example(E,'defense');
  const s=D.example(E,'defense',new URLSearchParams('nation=eastern_coalition&ai=support'));
  const c=E.compile(s),role=O.cast(s);
  assert.equal(role.country.id,'eastern_coalition');assert.equal(role.ai,'support');
  assert.equal(O.cast(first).ai,null);
  const time=c.segments[0].start+.01,id=s.motion.sides.enemy.character;
  const auto=D.cue(c,time,options(c));assert.equal(auto.ai,'support');
  const manual=D.cue(c,time,options(c,{[id]:[{action:'critical',text:'合図はまだだ。'}]}));
  assert.equal(manual.text,'合図はまだだ。');
  assert.equal(O.cast(D.example(E,'defense',new URLSearchParams('nation=invalid&ai=constructor'))).ai,null);
  const before=c.segments.map(s=>[s.impact-s.launch,s.settle-s.impact]);
  Track.fit(c,t=>D.cue(c,t,options(c)),new Map(),true);
  assert.ok(c.segments[0].impact>E.compile(first).segments[0].impact);
  for(const [i,s] of c.segments.entries()){
    near(s.impact-s.launch,before[i][0]);near(s.settle-s.impact,before[i][1]);
    near(s.impact,c.cues.find(q=>q.kind==='impact'&&q.index===i).time);
  }
  assert.deepEqual(c.final,E.compile(first).final);
});
test('charge moves the background towards the rear, brakes before impact and honours motion preferences',()=>{
  for(const side of ['ally','enemy']){
    const c=make('cavalry',sc=>{
      if(side==='enemy'){
        D.castAlly(sc,'mira');O.assign(sc,'cavalry');
        Object.assign(sc.strikes[0],{actor:'enemy',approach:'charge',damage:3,spCost:0});
      }
    }),s=c.segments[0];
    const at=u=>D.travel(c,s,s.start+(s.launch-s.start)*u);
    near(at(0).blur,0);assert.ok(at(.44).blur>.5);
    assert.ok(Math.sign(at(.5).track)===(side==='ally'?1:-1));
    assert.ok(at(.9).blur<at(.73).blur);
    near(at(1).blur,0);near(at(1).track,at(1.5).track);
    near(D.travel(c,c.segments[1],c.segments[1].start).track,at(1).track);
    assert.deepEqual(D.travel(c,s,(s.launch+s.start)/2,true),{track:0,blur:0});
    const base=at(.4);c.scene.layout.charge.speed=50;near(at(.4).track,base.track/2);
    c.scene.layout.charge.scroll=false;assert.deepEqual(at(.4),{track:0,blur:0});
    c.scene.layout.charge.scroll=true;c.scene.layout.charge.speed=0;near(at(.5).blur,0);
  }
  const f=make('duel');near(D.travel(f,f.segments[0],.5).blur,0);
});
test('planted defenders and single measured reach work in both directions',()=>{
  for(const name of ['duel','defense','cavalry']){
    const c=make(name),s=c.segments[0],b=s.target,home=b==='ally'?307.2:972.8;
    for(let i=0;i<=24;i++){
      const t=s.start+(s.impact-s.start)*i/24;
      const feet=D.floor(c,s,E.evaluate(c,t),E.motionTime(s,t),{reach:311});
      near(feet[b],home);
      if(i===24)near(Math.abs(feet.ally-feet.enemy),311);
    }
  }
  const a={hand:{x:115,y:-180},tip:{x:283,y:-222}},b={hand:{x:-58,y:-160},tip:{x:-138,y:-300}};
  near(D.contactReach(a,b,'ally','hit'),299);
  const reach=D.contactReach(a,b,'ally','guard');
  const place=p=>({...p,x:p.x+reach});
  assert.ok(D.crossing(a,{hand:place(b.hand),tip:place(b.tip)}));
});
test('long shield parries reserve room across the exchange without a backwards lunge',()=>{
  for(const key of ['duel','defense']){
    const c=make(key,scene=>D.castAlly(scene,'gareth'));
    const reach=s=>s.outcome==='guard'?503:348;
    const spacing=D.clearances(c,reach);
    assert.ok(spacing.every(n=>n===523));
    for(const s of c.segments){
      const at=t=>D.floor(c,s,E.evaluate(c,t),E.motionTime(s,t),{reach:reach(s),spacing});
      const a=s.actor,b=s.target,dir=a==='ally'?1:-1,start=at(s.start);
      let prev=start[a];
      for(let i=1;i<=30;i++){
        const f=at(s.start+(s.impact-s.start)*i/30);
        near(f[b],start[b]);
        assert.ok((f[a]-prev)*dir>=-.001);
        prev=f[a];
      }
      near(Math.abs(at(s.impact)[b]-at(s.impact)[a]),reach(s));
      if(s.index){
        const prior=c.segments[s.index-1];
        const end=D.floor(c,prior,E.evaluate(c,prior.end),E.motionTime(prior,prior.end),{reach:reach(prior),spacing});
        near(start[a],end[a]);near(start[b],end[b]);
      }
    }
  }
});
test('both sides fight at the landed lance until the exchange ends, including a missed riposte',()=>{
  for(const name of ['cavalry','dismount']){
    const c=make(name),reach=s=>s.actor==='ally'?511:334;
    const spacing=D.clearances(c,reach);
    assert.deepEqual(spacing,c.segments.map(()=>511));
    const at=(s,t,brace=0)=>D.floor(c,s,E.evaluate(c,t),E.motionTime(s,t),{reach:reach(s),spacing,brace});
    const rest=at(c.segments[0],c.segments[0].impact);
    near(rest.ally,972.8-511);
    for(const s of c.segments){
      const t0=s.index?s.start:s.impact;
      for(let j=0;j<=60;j++){
        const feet=at(s,t0+(s.end-t0)*j/60);
        if(s.outcome!=='miss'||s.actor==='ally')near(feet.ally,rest.ally);
      }
      const end=at(s,s.end);
      near(end.ally,rest.ally);near(end.enemy,rest.enemy);
      if(s.outcome==='miss')near(at(s,s.impact,.5).ally,rest.ally-39);
    }
    near(at(c.segments.at(-1),c.duration).ally,rest.ally);
  }
});
test('the rigid lance, scabbard and saddle retain their length through mounted and grounded actions',async()=>{
  for(const [key,arr] of Object.entries(G.mounts))for(let i=0;i<arr.length;i++){
    const m=G.placement(key,i),type=/^(knight|foot)/.test(key)?'service':'sword';
    assert.equal(m.type,type);
    near(Math.hypot(m.endX-m.x,m.endY-m.y),M.blades[type].length);
    assert.ok(m.endY<0,key+' '+i+' tip under ground');
  }
  for(const {motion:m} of shared.entries)if(m.id.endsWith('20261226')&&m.character==='mira'){
    for(const [frameIndex,f] of m.frames.entries()){
      const mf={...f,sourcePose:m.pose,motionId:m.id,frameIndex,width:m.width,height:m.height};
      const a=G.registered(mf);assert.ok(a);
      const painted=['ready','idle'].includes(m.pose)||
        ['attack','followup'].includes(m.pose)&&[0,5].includes(frameIndex);
      assert.equal(a.embedded,painted,m.pose+' '+frameIndex);
      assert.equal(a.type,'sword');
      assert.equal(G.registered({...mf,assetId:'original-copy'}),undefined);
      assert.equal(G.registered({...mf,frameIndex:frameIndex+1}),undefined);
      const file=fs.readFileSync(path.resolve(__dirname,'../..',assets.get(f.assetId).path));
      assert.deepEqual(await G.identify(file),a);
      assert.equal(G.registered({...mf,source:'local'}),undefined);
      assert.equal(await G.identify(Buffer.alloc(file.length)),undefined);
    }
  }
  const p=M.project();M.select(p,'lucas','rider','collapse');
  for(const f of [0,2,5,8,12,15]){
    const z=R.solve(p,f,67);
    near(R.math.dist(z.weapon.grip,z.weapon.tip),364);
    near(z.worldScale,M.lance.riderScale*187/178);
    const row={x:201,y:398,ratio:.97+f*.005,lance:[247,179,2*f-21,f>=8?1:0]};
    const {hand,tip}=A.lancePose(row,.9);
    near(Math.hypot(hand.x-tip.x,hand.y-tip.y),364*.9);
  }
});
test('Lucas and Serena get one post-contact sound, while a foot battle never plays it',()=>{
  const calls=new Map([['joy',{duration:1.96}],['grief',{duration:2.47}]]);
  for(const [key,kind] of [['cavalry','joy'],['dismount','grief']]){
    const c=make(key),last=c.segments.at(-1),m=last.serena;
    assert.equal(m.kind,kind);assert.ok(m.start>=last.fall.body);
    const score=Track.horse([],c,calls);
    assert.equal(score.length,1);near(score[0].time,m.time);
    assert.ok(score[0].time+score[0].clip.duration<=c.duration);
    if(kind==='grief'){
      assert.match(D.cue(c,m.time,options(c)).text,/セレナ/);
      assert.equal(D.cue(c,c.duration-.01,options(c)),null);
    }
    assert.deepEqual(Track.horse([],c,new Map()),[]);
  }
  assert.deepEqual(Track.horse([],make('duel'),calls),[]);
});
test('duel rows follow the visible lines, the reply and the result without repeating the injury',()=>{
  const sc=D.example(E,'duel',new URLSearchParams({ally:'gareth',ai:'guard'}));
  const c=E.compile(sc),at=t=>D.cue(c,t,options(c));
  Track.fit(c,at,new Map(),true);D.extend(c);
  const entries=Track.entries(c,at);
  assert.deepEqual(entries.map(v=>v.line.text),[
    '俺をどかしてみろ。','傷は浅い。','一歩でも退くと思ったか！','効かんな。','まだ終わってないぞ。','お前を……止められなかった……','悪くない腕だ。'
  ]);
  for(const [i,row] of entries.entries()){
    assert.ok(i===0?row.time===0:row.time>entries[i-1].time);
    assert.deepEqual(at(row.time+.001),row.line);
  }
  assert.equal(entries.at(-1).time,c.segments.at(-1).fall.victory);
  assert.deepEqual(Track.entries(c,()=>null),[]);
});
test('a scripted reaction remains visible to its last syllable in a gap and on the final fall',()=>{
  const sc=D.example(E,'defense',new URLSearchParams({ally:'felix',ai:'guard'}));
  sc.strikes=sc.strikes.slice(0,3);sc.strikes[2].damage=6;
  sc.strikes[0].dialogue={reaction:{text:'少し、深いですね。'}};
  sc.strikes[2].dialogue={reaction:{text:'見落としましたか……'}};
  const c=E.compile(sc),at=t=>Track.scripted(E,c,t)||D.cue(c,t,options(c));
  const voices=new Map(sc.strikes.filter(s=>s.dialogue).map(s=>[Track.key('felix',s.dialogue.reaction.text),{duration:2.5}]));
  Track.fit(c,at,voices,true);D.extend(c);
  const rows=Track.plan(c,at,voices);
  assert.equal(rows.length,2);
  for(const [i,n] of [0,2].entries()){
    const s=c.segments[n],text=sc.strikes[n].dialogue.reaction.text;
    assert.equal(at(s.end+.01).text,text);
    assert.equal(at(s.impact+2.49).text,text);
    assert.equal(rows[i].text,text);
    assert.equal(rows[i].time,s.impact);
  }
  assert.equal(at(c.segments[2].fall.victory+.01).action,'victory');
});
test('a short lance finisher has a readable call without slowing the strike',()=>{
  const c=E.compile(D.example(E,'cavalry')),last=c.segments.at(-1);
  const span=last.impact-last.launch,first=c.segments[0].impact;
  Track.fit(c,t=>D.cue(c,t,options(c)),new Map());
  assert.ok(last.impact-last.start>=1);
  near(last.impact-last.launch,span);near(c.segments[0].impact,first);
});
test('a screening import fails closed on wrong source, unknown asset, excessive frames or hash mismatch',async()=>{
  const raw={schema:A.schema,status:'unapproved-preview',voices:{},heads:{},faces:{lucas:'bogus'},figures:{}};
  assert.throws(()=>A.shape({...raw,faces:{unknown:1}}));
  assert.throws(()=>A.shape({...raw,figures:{lance:[{}]}}));
  assert.throws(()=>A.shape({...raw,voices:{a:{provider:'unknown'}}}));
  assert.throws(()=>A.inspectPNG(new Uint8Array(32)));
  await assert.rejects(A.audio({mp3:'SUQzWA==',sha256:'a'.repeat(64)},'joy'));
  const old=A.get();await assert.rejects(A.use(new Blob([JSON.stringify(raw)])));assert.equal(A.get(),old);
});

test('duel readings address the opponent and never alter imported dialogue, portraits or condition tags',()=>{
  const snapshot=JSON.stringify(profiles),adapted=D.duelProfiles(profiles);
  const calls=/隊長|お前たち|待機せよ|全員|左右に|全隊|撃て|放て|斉射|伝令を|追うな[。！]|担当を|交代を|引き継|構えろ|手当て|先頭は|我に続け|俺に続け|隊列|合図|味方|二列目|皆、|前列|押し返せ|離れるな|守りを固め|突撃の|報告せよ/;
  assert.equal(adapted.mira[0].text,'退け。私の剣が届くぞ。');
  assert.match(adapted.lucas.find(v=>v.action==='defeat').text,/セレナ/);
  for(const [id,lines] of Object.entries({...adapted,...D.readings17})){
    if(id in profiles)assert.deepEqual(lines.map(({text,...v})=>v),profiles[id].map(({text,...v})=>v));
    for(const r of lines)assert.doesNotMatch(r.text,calls);
  }
  for(const item of O.units)for(const country of O.nations)for(const ai of [null,...Object.keys(AI.profiles)]){
    for(const rank of ['elite','regular']){
      const role={...O.roleFor(item.id,country.id,rank),ai};
      for(const action of AI.actions)for(const seed of [0,1]){
        const ctx={action,health:seed?'heavy':'healthy',staBand:seed?'medium':'fresh'};
        assert.doesNotMatch(O.say(role,ctx,seed).text,calls);
        if(seed)assert.doesNotMatch(O.say(role,{action},1).text,calls);
      }
    }
  }
  assert.equal(JSON.stringify(profiles),snapshot);
});
test('a new voice only plays for its own actor, honours local dialogue, avoids overlaps and keeps the final syllable',()=>{
  for(const [id,rows] of Object.entries(D.readings17)){
    const voices=new Map(rows.map(v=>[Track.key(id,v.text),{person:id,text:v.text,duration:2.35}]));
    for(const key of ['duel','defense','evade','retreat']){
      const sc=D.example(E,key,new URLSearchParams({ally:id}));
      const c=E.compile(sc),baseline=structuredClone(c.final);
      const at=t=>D.cue(c,t,options(c));
      const mine={side:'ally',text:rows[0].text};
      assert.equal(Track.match(c,mine,voices).person,id);
      assert.equal(Track.match(c,{...mine,side:'enemy'},voices),undefined);
      assert.equal(Track.match(c,{...mine,text:'別の台詞'},voices),undefined);
      if(key==='duel'){
        const local=D.cue(c,0,options(c,{[id]:[{action:'attack',text:'手入力のセリフ'}]}));
        assert.equal(local.text,'手入力のセリフ');
      }
      Track.fit(c,at,voices);D.extend(c);Track.finish(c,at,voices);
      const list=Track.plan(c,at,voices);
      assert.equal(list.length,({duel:4,defense:5,evade:4,retreat:2})[key],id+' '+key);
      for(const [i,line] of list.entries()){
        assert.equal(at(line.time+.001).text,line.text);
        assert.equal(at(line.time+line.clip.duration-.001).text,line.text);
        assert.ok(line.time+line.clip.duration<=(list[i+1]?.time??c.duration));
      }
      assert.deepEqual(c.final,baseline);assert.deepEqual(Track.mix([],list,1,2),[]);
    }
  }
});
