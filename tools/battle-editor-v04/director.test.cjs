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
test('all takes, with or without direction, preserve the authoritative HP/SP',()=>{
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
       if(side==='ally'&&raw.motion.sides.ally.character==='mira'){
         const mf=D.frameOrStandby(c,f,side,f.units[side]);
         assert.equal(images.get(mf.assetId)?.character,'mira',key+' @ '+t);
       }
     }
     const line=lines(c,t);
     if(line&&raw.motion.sides.ally.character==='mira')assert.match(line.portrait,/^\/characters\/mira\/battle\/portraits\/face\//);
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

test('opening lines respect the speaking side, pre-contact state and local choices',()=>{
 const c=compile('defense'),s=c.segments[0],line=lines(c,0);
 assert.equal(line.side,'ally');assert.equal(line.action,'brace');
 assert.match(line.text,/傷を/);assert.match(line.portrait,/fatiguelight/);
 assert.deepEqual(lines(c,s.impact-.001),line);
 assert.equal(lines(c,s.impact).action,'hit');
 assert.match(lines(c,s.impact).portrait,/surprise|lowhp|anxiety/);
 assert.equal(lines(c,0,{mira:[{action:'brace',text:'構えろ。'}]}).text,'構えろ。');
 const local={enemy:[{action:'attack',text:'敵の第一声'}]};
 assert.equal(lines(c,0,local).side,'enemy');assert.equal(lines(c,0,local).text,'敵の第一声');
 assert.equal(lines(compile('evade'),0).action,'brace');
 assert.equal(lines(compile('duel'),0).action,'attack');
});
test('opening hold shifts combat cues, motion and stamina together without changing results',()=>{
 for(const enabled of [true,false]){
   const raw=D.example(E,'duel');raw.motion.enabled=enabled;
   const base=E.compile(raw);raw.direction.openingMs=850;
   const delayed=E.compile(raw);
   assert.deepEqual(delayed.final,base.final);
   assert.ok(Math.abs(delayed.duration-base.duration-.85)<1e-9);
   for(const [i,s] of delayed.segments.entries()){
     const old=base.segments[i];
     for(const key of ['start','launch','impact','settle','end',...(enabled?['release']:[])])
       assert.equal(s[key],old[key]+.85);
     assert.equal(delayed.cues[i].time,s.impact);
     assert.equal(E.evaluate(delayed,s.impact).units[s.target].hp,s.after.hp[s.target]);
     assert.equal(D.stamina(delayed,'ally',s.impact,10),D.stamina(base,'ally',old.impact,10));
   }
   for(const bad of [-1,5001,1.1,'2'])assert.throws(()=>E.normalize({...raw,direction:{openingMs:bad}}));
 }
 const c=compile('duel');c.scene.direction.closingMs=0;
 assert.equal(lines(c,c.duration),null);
});

test('studio starts on the selected side and move, including contact and reaction shots',()=>{
 const duel=compile('duel'),[a,b,c]=duel.segments;
 assert.equal(D.studioShot(E,duel,'ally',0).action,'attack');
 assert.equal(D.studioShot(E,duel,'enemy',a.impact).action,'hit');
 assert.equal(D.studioShot(E,duel,'ally',b.impact).action,'guard');
 assert.equal(D.studioShot(E,duel,'ally',c.impact).action,'followup');
 assert.equal(D.studioShot(E,duel,'enemy',c.impact).action,'defeat');
 const v=compile('evade');
 assert.equal(D.studioShot(E,v,'ally',0).action,'evade');
 assert.equal(D.studioShot(E,v,'ally',v.segments[1].impact).action,'critical');
 const mounted=compile('cavalry');
 assert.deepEqual(D.studioShot(E,mounted,'ally',0),{role:'rider',action:'move'});
 assert.deepEqual(D.studioShot(E,mounted,'ally',mounted.segments[0].impact),{role:'rider',action:'attack'});
});

test('weapon coordinates follow a mirrored cel, survive the image bundle and reject malformed tracks',async()=>{
 const pack=require('./production-bundle');
 const src={weaponAxes:[[.64,.35,.87,.52],[.63,.34,.88,.5]],shieldEdges:[[.72,.5,.33,.63],[.74,.45,.28,.6]],impact:1,arrowRelease:[.4,.31,.6,.29]};
 const m=P.timing(src,2);
 assert.deepEqual(m,src);assert.notEqual(m.weaponAxes[0],src.weaponAxes[0]);
 const left=D.placeAxis(m.weaponAxes[0],{x:420,y:534},768,512,{mirror:false,anchorX:.49,anchorY:.9});
 const right=D.placeAxis(m.weaponAxes[0],{x:860,y:534},768,512,{mirror:true,anchorX:.51,anchorY:.9});
 for(const part of ['hand','tip']){
  assert.ok(Math.abs(left[part].x+right[part].x-1280)<1e-8);
  assert.equal(left[part].y,right[part].y);
 }
 assert.ok(Math.abs(left.tip.angle-right.tip.angle)<1e-8);
 const shield=mirror=>D.placeAxis(null,{x:mirror?860:420,y:534},768,512,
   {mirror,anchorX:mirror?.51:.49,anchorY:.9,shieldEdge:m.shieldEdges[1]}).shield;
 assert.ok(Math.abs(shield(true).x+shield(false).x-1280)<1e-8);
 for(const k of ['top','bottom','y'])assert.equal(shield(true)[k],shield(false)[k]);
 for(const bad of [[0,0],[.6,.25,.58,.95],[.6,.94,.75,.7],[.5,null,0,1],['.5',.5,.4,.6]])
   assert.throws(()=>P.timing({shieldEdges:[bad]},1));
 assert.throws(()=>P.timing(src,1));
 for(const bad of [[.5,.5,.8],[-1,.5,.8,.5],[null,.1,.2,.3],[1.1,.1,.2,.3]])
   assert.throws(()=>P.timing({weaponAxes:[bad]},1));
 const img=images.get(lib.motions.find(m=>m.pose==='attack').frames[0].assetId);
 const bytes=fs.readFileSync(path.join(__dirname,'../..',img.path));
 const file=(b,n)=>Object.assign(new Blob([b],{type:'image/png'}),{name:n});
 const scene=D.example(E,'cavalry'),x={poses:{ally:{attack:[file(bytes,'a.png'),file(bytes,'b.png')]}},
  poseMeta:{ally:{attack:{...src,facing:'right',anchorX:.49,anchorY:.9}}}};
 const decode=async()=>({width:img.width,height:img.height});
 const data=await pack.write(scene,x,S.emptySpeech(),E.normalize,S.normalizeSpeech,P);
 const copy=await pack.read(JSON.parse(JSON.stringify(data)),E.normalize,S.normalizeSpeech,P,decode,file);
 assert.deepEqual(copy.images.poseMeta.ally.attack.weaponAxes,src.weaponAxes);
 assert.deepEqual(copy.images.poseMeta.ally.attack.shieldEdges,src.shieldEdges);
 assert.deepEqual(copy.images.poseMeta.ally.attack.arrowRelease,src.arrowRelease);
});

test('only completely clear conditions can omit the three weather canvases',()=>{
 const layers=require('./environment').hasLayers,e=D.example(E).environment;
 assert.equal(layers(e),false);
 for(const change of [{weather:'rain'},{weather:'denseFog'},{visibility:60},{fogOverlay:1},
  {sky:'storm'},{lightStrength:5},{brightness:99},{lightning:true},{fireAtmosphereStrength:1},
  {fire:{intensity:0,smoke:20}},{fireFront:{intensity:15}}])
    assert.equal(layers({...e,...change}),true,JSON.stringify(change));
});
