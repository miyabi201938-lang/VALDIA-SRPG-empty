// node --test tools/battle-editor-v04/director.test.cjs
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto');
const D=require('./director-data'),S=require('../battle-presentation-editor/motion-integration'),B=require('../battle-presentation-editor/engine');
const L=require('../character-graphics-editor/motion-storage'),P=require('./frame-pack'),FX=require('./portrait-fx'),R=require('./reaction-fx');
const C=require('../../assets/character-library/index.json'),audit=require('../../assets/character-library/hash-audit.json');
const images=L.imageIndex(C),lib=L.asLibrary(L.normalize(require('../../assets/character-library/motion-index.json')),images);
const E=S.create();E.setLibraries(null,D.presentationLibrary(lib));
const shared=S.normalizeSpeech(require('../battle-presentation-editor/speech-library.json')).profiles,faces=S.faceIndex(C);
const lines=(c,t,local={})=>D.cue(c,t,{profiles:{local,shared},faces,base:'/',levels:{ally:10,enemy:10},configs:c.scene.portraitFx});
const compile=(k,tracks)=>D.extend(E.compile(D.example(E,k),{},{},{},tracks));
test('full five-take sweep, with or without direction, preserves the authoritative HP/SP',()=>{
 for(const key of Object.keys(D.takes)){
   const raw=D.example(E,key),c=compile(key),before=structuredClone(raw),without=structuredClone(raw);
   delete without.direction;
   assert.deepEqual(c.final,B.compile(raw).final);assert.deepEqual(E.compile(without).final,c.final);
   assert.deepEqual(E.normalize(JSON.parse(JSON.stringify(c.scene))),raw);
   for(let i=0;i<=Math.ceil(c.duration*60);i++){
     const t=Math.min(i/60,c.duration),f=E.evaluate(c,t);
     for(const side of B.SIDES){
       const cfg=c.scene.portraitFx[side],sta=D.stamina(c,side,t,cfg.sta);
       assert.ok(sta>=0&&sta<=cfg.sta);
       if(side==='ally'&&key!=='cavalry'){
         const mf=D.frameOrStandby(c,f,side,f.units[side]);
         assert.equal(images.get(mf.assetId)?.character,'mira',key+' @ '+t);
       }
     }
     const line=lines(c,t);
     if(line&&key!=='cavalry')assert.match(line.portrait,/^\/characters\/mira\/battle\/portraits\/face\//);
   }
   assert.deepEqual(raw,before);assert.deepEqual(c.final,B.compile(raw).final);
 }
});
test('all registered frames and portraits match the actual audit, no frame leakage',()=>{
 const list=lib.motions.filter(m=>m.id.startsWith('mira-mobile-infantry-sword-')&&m.id.endsWith('20261226'));
 assert.equal(list.length,8);
 const frames=list.flatMap(m=>m.frames.map(f=>images.get(f.assetId)));
 assert.equal(frames.length,46);assert.equal(new Set(frames.map(x=>x.path)).size,40);
 const overlays=require('./speech-portraits').sharedIndex(C,'face_overlay');
 const all=[...frames,...faces.filter(x=>x.character==='mira'),...overlays.filter(x=>x.character==='mira')];
 assert.equal(all.length,70);
 for(const f of new Map(all.map(f=>[f.path,f])).values()){
  const bin=fs.readFileSync(path.join(__dirname,'../..',f.path));
  const expected=audit.assets.find(v=>v.path===f.path);
  assert.equal(crypto.createHash('sha256').update(bin).digest('hex'),expected.sha256);
 }
 const [s,,d]=compile('duel').segments;
 assert.equal(E.evaluate(compile('duel'),s.impact).units.ally.motionFrame.frameIndex,2);
 assert.equal(E.evaluate(compile('duel'),d.impact).units.ally.motionFrame.frameIndex,3);
 assert.equal(list.find(x=>x.pose==='followup').impactFrameId,null);
});
test('stamina and HP are sampled on the correct side of contact, including seek and local fallback',()=>{
 const c=compile('duel'),[s,k,d]=c.segments;
 assert.equal(D.stamina(c,'ally',s.impact-.001,10),10);assert.equal(D.stamina(c,'ally',s.impact,10),8);
 assert.equal(D.stamina(c,'ally',k.impact,10),7);assert.equal(D.stamina(c,'ally',d.impact,10),5);
 assert.equal(D.stamina(c,'ally',s.impact,10),8);
 const local={mira:[{action:'attack',text:'合図'}]};
 assert.equal(lines(c,0,local).text,'合図');assert.equal(lines(c,k.impact,local).action,'guard');
 assert.equal(lines(c,d.impact-.1).action,'followup');assert.equal(lines(c,c.duration).action,'victory');
 const lost=compile('retreat');assert.equal(lines(lost,lost.duration).action,'defeat');
 const lineSet=new Set();
 for(const [hp,sta] of [[30,10],[10,9],[30,3],[6,1]]){
   const raw=D.example(E);raw.units.ally.hp=hp;raw.portraitFx.ally.sta=sta;
   const v=E.compile(raw),line=lines(v,0);lineSet.add(line.text);
   if(hp===6)assert.match(line.portrait,/fatigueheavy/);
   assert.deepEqual(E.evaluate(v,0).units.ally.sp,10);
 }
 assert.equal(lineSet.size,4);
 assert.deepEqual(FX.autoValues({hp:1,maxHp:30,sta:0,maxSta:10},{}),{wound:97,sweat:100,dirt:74,light:'normal'});
 assert.throws(()=>E.normalize({...D.example(E),direction:{defenseSta:-1}}));
});
test('direct holds and contact frame, old uniform packs and attack rates',()=>{
 const meta={durations:[84,42,205,92,105,115],impact:2},frames=['a','b','c','d','e','f'];
 assert.equal(P.at(frames,'attack',.125,90,meta),'b');assert.equal(P.at(frames,'attack',.126,90,meta),'c');
 assert.equal(P.at(frames,'attack',.330,90,meta),'c');assert.equal(P.at(frames,'attack',.331,90,meta),'d');
 const track=P.track(frames,90,meta);assert.deepEqual(track,{duration:643,contact:126});
 const tracks={ally:{attack:track}},one=compile('duel',tracks).segments[0];
 assert.equal(one.weaponMotion.attack,643);assert.ok(Math.abs(one.impact-one.launch-.126)<1e-8);
 const raw=D.example(E);raw.motionSpeed.attack=.5;
 const slow=E.compile(raw,{},{},{},tracks).segments[0];
 assert.ok(Math.abs(slow.impact-slow.launch-.252)<1e-8);
 assert.throws(()=>P.timing({durations:[40,41]},3));assert.throws(()=>P.timing({impact:2},2));
 assert.deepEqual(P.timing({},6),{});
});
test('four hoof contacts and silence during suspension for the spear rider',()=>{
 const steps=R.actionCues(compile('cavalry')).filter(v=>v.action==='move');
 const cues=steps.filter(v=>v.index===0);
 assert.equal(R.resolveAction('move',{},steps.find(x=>x.index===1).context).sound,'stepStone');
 assert.equal(cues[0].context.weapon,'spear');
 for(const c of cues)assert.equal(R.resolveAction('move',{},c.context).sound,'hoof');
 assert.deepEqual(cues.slice(0,4).map(v=>Math.round((v.time-.001)/.552*100)),[0,15,39,54]);
});
