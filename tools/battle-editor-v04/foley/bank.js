/* 城塞の効果音。１ファイルから無音の隙間を除いた正確な範囲を再生する。
 * Sample offsets are on the 48 kHz master, independent of the device rate. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ValdiaFoley=api;
})(globalThis,function(){
 'use strict';
 const rate=48000;
 const clips=
  {"metal":[[0,75873],[76449,70605]],
  "heavy":[[147630,75591],[223797,56186]],
  "sharp":[[280559,86849],[367984,77071]],
  "sword":[[445631,18240],[464447,19200]],
  "swing":[[484223,23520]],
  "thrust":[[508319,15360]],
  "axe":[[524255,26880]],
  "punch":[[551711,26880]],
  "bow":[[579167,49890]],
  "magic":[[629633,107660]],
  "stepStone":[[737869,18960],[757405,18960],[776941,18960],[796477,18960]],
  "stepDirt":[[816013,20640],[837229,20640],[858445,20640]],
  "stepArmor":[[879661,23040]],
  "stepWater":[[903277,32640],[936493,32640],[969709,32640]],
  "hoof":[[1002925,11568],[1015069,11568],[1027213,11568],[1039357,15840],[1055773,11568],[1067917,11568],[1080061,11568],[1092205,15840]],
  "armor":[[1108621,35520],[1144717,29280],[1174573,28992],[1204141,34080]],
  "knee":[[1238797,33120],[1355725,27360]],
  "drop":[[1272493,34080],[1383661,31200]],
  "fall":[[1307149,48000],[1415437,46560]],
  "slide":[[1462573,26400],[1489549,21463]],
  "latch":[[1511588,25920],[1538084,25920]]};
 const duration=Math.max(...Object.values(clips).flat().map(([start,n])=>start+n))/rate;
 function select(kind,variant=0){
   if(!Object.hasOwn(clips,kind))return null;
   const list=clips[kind];
   const [offset,size]=list[Math.abs(Math.trunc(variant))%list.length];
   return {start:offset/rate,duration:size/rate};
 }
 // Keep the same timbre when the user studies the attack in slow motion.
 // The timeline controls spacing. Variations and small shifts are reproducible.
 function voice(cue){
   const {sound,variant=0,side,pan}=cue;
   const segment=select(sound,variant);if(!segment)return null;
   const position=pan??(side==='ally'?-.24:side==='enemy'?.24:0);
   const pitch=['hoof','stepDirt','stepStone','stepWater','armor'].includes(sound)?
     [1,.987,1.032,.971,1.02,1.011,.956,1.042][variant%8]:1;
   return {...segment,pan:position,rate:pitch,gain:(cue.gain??1)*.94};
 }
 function create(fallback){
   let ctx=null,tap=null,bus=null,buffer=null,loading=null,raw=null,mode='idle',volume=1;
   let clock=null;
   const active=new Set();
   const path=new URL('foley/courtyard.wav?v=20261230-1',document.baseURI).href;
   function prepare(){
     if(raw)return raw;
     const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
     raw=fetch(path,{credentials:'same-origin',signal:controller.signal}).then(r=>{
       if(!r.ok)throw Error('効果音の取得失敗');
       return r.arrayBuffer();
     }).catch(()=>null).finally(()=>clearTimeout(timer));
     return raw;
   }
   async function decode(){
     mode='loading';
     try{
       const data=await prepare();
       if(!data)throw Error('効果音がありません');
       const source=await ctx.decodeAudioData(data);
       if(!source||!Number.isFinite(source.duration)||source.duration<duration-.0005)
         throw Error('効果音が途中で切れています');
       buffer=source;mode='ready';
     }catch(_){mode='fallback'}
   }
   function retry(){
     if(mode!=='fallback')return;
     raw=null;loading=null;mode='idle';
   }
   async function unlock(){
     try{
       const C=globalThis.AudioContext||globalThis.webkitAudioContext;
       if(!C)return false;
       if(!ctx){
         ctx=new C({latencyHint:'interactive'});
         bus=ctx.createGain();
         bus.gain.value=volume;
         bus.connect(ctx.destination);
       }
       // Start resume within the click stack on WebKit, before awaiting fetch.
       const started=ctx.state!=='running'?ctx.resume():Promise.resolve();
       loading??=decode();
       await Promise.all([started,loading]);
       return ctx.state==='running';
     }catch(_){return false}
   }
   function now(){
     return ctx?.state==='running'&&mode!=='loading'?ctx.currentTime:null;
   }
   function play(kind,speed=1,cue={},delay=0,anchor=now()){
     if(anchor==null||!ctx||ctx.state!=='running'||mode==='loading')return false;
     return playAt(ctx,bus,kind,speed,cue,anchor+Math.max(0,delay),active);
   }
   function playAt(ctx,bus,kind,speed,cue,t,active){
     if(kind==='dialogue'||kind==='horseCall'){
       const voice=cue.clip?.buffer;
       if(!voice)return false;
       const offset=Math.max(0,cue.offset??0);
       if(offset>=voice.duration)return false;
       const node=ctx.createBufferSource(),gain=ctx.createGain();
       node.buffer=voice;
       if(kind==='horseCall')node.playbackRate.value=Math.max(1,speed);
       const volume=Math.max(0,Math.min(1,cue.gain??1));
       gain.gain.setValueAtTime(0,t);
       gain.gain.linearRampToValueAtTime(volume,t+.006);
       node.connect(gain);gain.connect(bus);
       active?.add(node);
       node.onended=()=>{active?.delete(node);node.disconnect();gain.disconnect()};
       node.start(t,offset);
       return true;
     }
     const params=voice({...cue,sound:kind});if(!params)return false;
     const node=ctx.createBufferSource(),gain=ctx.createGain();
     const stereo=ctx.createStereoPanner?.();
     if(buffer)node.buffer=buffer;
     else {
       // Only used if the bank is unavailable. Never layer this over the clips.
       const alias={knee:'stepArmor',drop:'metal',slide:'swing',latch:'armor'};
       const data=fallback(alias[kind]||kind,ctx.sampleRate);
       node.buffer=ctx.createBuffer(1,data.length,ctx.sampleRate);
       node.buffer.getChannelData(0).set(data);
     }
     // At 2x and 4x leave the tone almost unchanged and shorten the softer tails.
     const boost=Math.min(1.11,Math.max(1,speed*.55));
     node.playbackRate.value=params.rate*boost;
     const level=params.gain/(speed>=3?1.35:speed>=2?1.1:1);
     gain.gain.value=level;
     if(speed>1&&buffer){
       const end=params.duration/(Math.sqrt(speed)*params.rate*boost);
       gain.gain.setValueAtTime(level,t+end*.65);
       gain.gain.linearRampToValueAtTime(0,t+end);
     }
     node.connect(gain);
     if(stereo){stereo.pan.value=params.pan;gain.connect(stereo);stereo.connect(bus)}
     else gain.connect(bus);
     if(active)active.add(node);
     node.onended=()=>{active?.delete(node);node.disconnect();gain.disconnect();stereo?.disconnect()};
     if(buffer)node.start(t,params.start,params.duration);
     else node.start(t);
     return true;
   }
   async function renderTrack(score,seconds,speed=1){
     const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
     if(!Offline||!await unlock())throw Error('この端末では動画の音声を書き出せません。');
     const out=new Offline(2,Math.ceil(seconds*rate),rate);
     const gain=out.createGain();
     gain.gain.value=volume;
     gain.gain.setValueAtTime(volume,Math.max(0,seconds-.008));
     gain.gain.linearRampToValueAtTime(0,seconds);
     gain.connect(out.destination);
     for(const cue of score)if(cue.time<seconds*speed&&cue.sound!=='url')
       playAt(out,gain,cue.sound,speed,cue,cue.time/speed);
     return out.startRendering();
   }
   function stop(){for(const n of active)try{n.stop()}catch(_){}active.clear()}
   async function attach(){
     if(!await unlock()||!ctx.createMediaStreamDestination)return null;
     detach();tap=ctx.createMediaStreamDestination();bus.connect(tap);
     // Keep the recording clock continuous through rests. With no active
     // inputs some browsers skip entire silent packets in the exported file.
     clock=ctx.createBufferSource();
     clock.buffer=ctx.createBuffer(1,1024,ctx.sampleRate);
     clock.loop=true;clock.connect(tap);clock.start();
     return tap.stream;
   }
   function detach(){
     if(!tap)return;
     if(clock){clock.stop();clock.disconnect();clock=null}
     bus.disconnect(tap);tap.stream.getTracks().forEach(t=>t.stop());tap=null;
   }
   function setVolume(n){
     volume=Math.max(0,Math.min(1,n));
     if(bus)bus.gain.setTargetAtTime(volume,ctx.currentTime,.01);
   }
   return {prepare,retry,unlock,now,play,stop,attach,detach,renderTrack,setVolume,status:()=>mode};
 }
 return {rate,clips,select,voice,create};
});
