/* VALDIA shared audio control: mute gates never pause or seek tracks. */
(function(){
 "use strict";
 const KEY_BGM="valdia_audio_bgm_enabled_v1";
 const KEY_SE="valdia_audio_se_enabled_v1";
 const KEY_MANNER="valdia_audio_respect_silent_v1",KEY_MUTE="valdia_audio_master_mute_v1";let respectSilent=null,masterMute=null,sessionConfigured=false,sessionSupported=false,unknownMobile=false;
 const volumeKeys={bgm:"valdia_audio_bgm_volume_v1",se:"valdia_audio_se_volume_v1"},volumes={bgm:null,se:null},managed=new WeakMap();
 const tracks={bgm:new Set(),se:new Set()};
 const guardedBgmAudio=new WeakSet();
 let bgmEnabled=null,seEnabled=null;
 let sharedContext=null,seBus=null;
 function read(key,fallback){try{const v=localStorage.getItem(key);return v===null?fallback:v==="1";}catch(e){return fallback;}}
 function write(key,value){try{localStorage.setItem(key,value?"1":"0");}catch(e){}}
 function getRespectSilent(){return respectSilent??(respectSilent=read(KEY_MANNER,true))}
 function getMasterMute(){return masterMute??(masterMute=read(KEY_MUTE,false))}
 function sessionState(){return {respect:getRespectSilent(),supported:sessionSupported,fallbackMuted:sessionConfigured&&unknownMobile&&!sessionSupported&&getRespectSilent()}}
 function allowed(kind){return !getMasterMute()&&!sessionState().fallbackMuted&&(kind==="se"?getSeEnabled(true):getBgmEnabled(true))}
 function applyPolicy(){apply(tracks.bgm,allowed("bgm"));apply(tracks.se,allowed("se"));updateSeBus()}
 function configureSession({mobile=false}={}){sessionConfigured=true;unknownMobile=!!mobile;sessionSupported=false;try{const s=window.navigator?.audioSession;if(s){const type=getRespectSilent()?"ambient":"playback";s.type=type;sessionSupported=s.type===type}}catch(e){}applyPolicy();return sessionState()}
 function setRespectSilent(v,persist=true){respectSilent=!!v;if(persist)write(KEY_MANNER,respectSilent);if(sessionConfigured)configureSession({mobile:unknownMobile});notify("policy",allowed("bgm"));return sessionState()}
 function setMasterMute(v,persist=true){masterMute=!!v;if(persist)write(KEY_MUTE,masterMute);applyPolicy();notify("master",!masterMute);return masterMute}
 function clampVolume(v){const n=Number(v);if(!Number.isFinite(n))throw new TypeError("音量不正");return Math.max(0,Math.min(1,n))}
 function getVolume(kind){if(volumes[kind]===null){try{const raw=localStorage.getItem(volumeKeys[kind]);volumes[kind]=raw===null?1:clampVolume(raw)}catch(e){volumes[kind]=1}}return volumes[kind]}
 function applyVolume(audio,kind){const m=managed.get(audio);if(!m)return;const value=allowed(kind)?m.base*getVolume(kind):0;try{if(m.gain)m.gain.gain.value=value;else audio.volume=value}catch(e){}}
 function setVolume(kind,value,persist=true){const v=clampVolume(value);volumes[kind]=v;tracks[kind].forEach(a=>applyVolume(a,kind));if(kind==="se")updateSeBus();if(persist)try{localStorage.setItem(volumeKeys[kind],String(v))}catch(e){}window.dispatchEvent(new CustomEvent("valdiaaudiovolumechange",{detail:{kind,volume:v}}));return v}
 function updateSeBus(){if(seBus&&sharedContext){const now=sharedContext.currentTime;seBus.gain.cancelScheduledValues(now);seBus.gain.setTargetAtTime(allowed("se")?getVolume("se"):0,now,.012)}}
 function apply(set,enabled){set.forEach(audio=>{try{audio.muted=!enabled;const m=managed.get(audio);if(m)applyVolume(audio,m.kind)}catch(e){}});}
 // Legacy code may still call audio.play() directly. Registered BGM must never
 // start while the shared BGM setting is OFF, even if an old caller bypasses the manager.
 function guardBgmPlayback(audio){
  if(guardedBgmAudio.has(audio))return;
  try{
   const nativePlay=audio.play.bind(audio);
   audio.play=function(...args){
    if(!allowed("bgm")){try{audio.muted=true;}catch(e){}return Promise.resolve();}
    try{audio.muted=false;}catch(e){}
    return nativePlay(...args);
   };
   guardedBgmAudio.add(audio);
  }catch(e){console.warn("[ValdiaAudio] BGM再生ガードを設定できませんでした",e);}
 }
 function getAudioContext(){
  if(!sharedContext){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;sharedContext=new C();}
  return sharedContext;
 }
 function getSeDestination(context){
  const ctx=context||getAudioContext();if(!ctx)return null;
  if(ctx===sharedContext){if(!seBus){seBus=ctx.createGain();seBus.gain.value=allowed("se")?getVolume("se"):0;seBus.connect(ctx.destination);}return seBus;}
  return ctx.destination;
 }
 function resumeFromGesture(){const ctx=getAudioContext();if(ctx&&ctx.state==="suspended")return ctx.resume();return Promise.resolve();}
 function registerAudio(audio,kind,options={}){
  if(!audio)return audio;
  const group=kind==="se"?tracks.se:tracks.bgm;
  group.add(audio);
  if(kind!=="se")guardBgmPlayback(audio);
  if(options.managedVolume){const k=kind==="se"?"se":"bgm";let m=managed.get(audio);if(!m){m={kind:k,base:clampVolume(options.volume??audio.volume??1),gain:null,source:null};managed.set(audio,m);try{const ctx=getAudioContext();if(options.webAudio!==false&&ctx?.createMediaElementSource){m.source=ctx.createMediaElementSource(audio);m.gain=ctx.createGain();audio.volume=1;m.source.connect(m.gain);m.gain.connect(ctx.destination)}}catch(e){m.source?.disconnect();m.gain=null;m.source=null}}else if(options.volume!==undefined)m.base=clampVolume(options.volume);applyVolume(audio,k)}
  try{audio.preload=options.preload??"auto";if(audio.preload!=="none"&&audio.readyState===0)audio.load();}catch(e){}
  const enabled=allowed(kind==="se"?"se":"bgm");
  audio.muted=!enabled;
  return audio;
 }
 function notify(kind,enabled){window.dispatchEvent(new CustomEvent("valdiaaudiochange",{detail:{kind,enabled}}));}
 function setBgmEnabled(value,persist=true){
  bgmEnabled=!!value;apply(tracks.bgm,allowed("bgm"));notify("bgm",allowed("bgm"));
  if(persist)write(KEY_BGM,bgmEnabled);
  return bgmEnabled;
 }
 function setSeEnabled(value,persist=true){
  seEnabled=!!value;apply(tracks.se,allowed("se"));
  updateSeBus();
  notify("se",allowed("se"));
  if(persist)write(KEY_SE,seEnabled);
  return seEnabled;
 }
 function getBgmEnabled(fallback){if(bgmEnabled===null)bgmEnabled=read(KEY_BGM,!!fallback);return bgmEnabled;}
 function getSeEnabled(fallback){if(seEnabled===null)seEnabled=read(KEY_SE,!!fallback);return seEnabled;}
 function registerMany(list,kind){(list||[]).forEach(a=>registerAudio(a,kind));}
 window.addEventListener("storage",event=>{
  if(event.key===KEY_BGM&&event.newValue!==null)setBgmEnabled(event.newValue==="1",false);
  if(event.key===KEY_SE&&event.newValue!==null)setSeEnabled(event.newValue==="1",false);
  if(event.key===KEY_MANNER)setRespectSilent(event.newValue===null||event.newValue==="1",false);
  if(event.key===KEY_MUTE)setMasterMute(event.newValue==="1",false);
  for(const k of ["bgm","se"])if(event.key===volumeKeys[k])try{setVolume(k,event.newValue===null?1:event.newValue,false)}catch(e){}
 });
 // Central BGM registry. Screen code selects a logical track; this manager
 // owns playback permission and the active track reference.
 const bgmTracks=new Map();
 let activeBgmId=null;
 let lifecyclePaused=false;
 function registerBgm(id,audio,options={}){
  if(!id||!audio)throw new TypeError("[ValdiaAudio] registerBgm requires an id and audio element");
  registerAudio(audio,"bgm",options);
  if(options.loop!==undefined)audio.loop=!!options.loop;
  if(options.volume!==undefined){const m=managed.get(audio);if(m){m.base=clampVolume(options.volume);applyVolume(audio,"bgm")}else audio.volume=clampVolume(options.volume)}
  bgmTracks.set(String(id),audio);
  return audio;
 }
 function getBgm(id){return bgmTracks.get(String(id))||null;}
 function playBgm(id,options={}){
  const audio=getBgm(id);
  if(!audio)return Promise.reject(new Error("[ValdiaAudio] Unknown BGM: "+id));
  if(!allowed("bgm")||lifecyclePaused){try{audio.muted=true;}catch(e){}return Promise.resolve(false);}
  if(options.from!==undefined){try{audio.currentTime=Math.max(0,Number(options.from)||0);}catch(e){}}
  if(options.volume!==undefined){const m=managed.get(audio);if(m){m.base=clampVolume(options.volume);applyVolume(audio,"bgm")}else audio.volume=clampVolume(options.volume)}
  if(options.loop!==undefined)audio.loop=!!options.loop;
  activeBgmId=String(id);
  return Promise.resolve(audio.play()).then(()=>true);
 }
 function stopBgm(id,options={}){
  const all=id===undefined||id===null;
  const audio=all?null:getBgm(id);
  if(!all&&!audio)return false;
  const targets=all?Array.from(bgmTracks.values()):[audio];
  targets.forEach(track=>{try{track.pause();if(options.reset!==false)track.currentTime=0;}catch(e){}});
  if(all||activeBgmId===String(id))activeBgmId=null;
  return true;
 }
 function pauseBgm(){
  lifecyclePaused=true;
  const audio=getBgm(activeBgmId);
  if(audio)try{audio.pause();}catch(e){}
 }
 function resumeBgm(){
  lifecyclePaused=false;
  if(!allowed("bgm")||!activeBgmId)return Promise.resolve(false);
  return playBgm(activeBgmId);
 }
 function setBgmScene(id,options={}){
  const key=id===null||id==="silent"?null:String(id);
  if(key===activeBgmId&&key!==null){
   if(options.restart)return playBgm(key,{from:options.from??0,volume:options.volume,loop:options.loop});
   return Promise.resolve(true);
  }
  stopBgm(undefined,{reset:options.resetPrevious!==false});
  activeBgmId=key;
  return key===null?Promise.resolve(false):playBgm(key,options);
 }
 window.ValdiaAudio={
  registerAudio,registerMany,unregisterAudio(audio){tracks.bgm.delete(audio);tracks.se.delete(audio);const m=managed.get(audio);if(m){try{m.source?.disconnect();m.gain?.disconnect()}catch(e){}managed.delete(audio)}},getBgmVolume:()=>getVolume("bgm"),getSeVolume:()=>getVolume("se"),setBgmVolume:(v,p=true)=>setVolume("bgm",v,p),setSeVolume:(v,p=true)=>setVolume("se",v,p),setBgmEnabled,setSeEnabled,getBgmEnabled,getSeEnabled,getAudioContext,getSeDestination,resumeFromGesture,
  registerBgm,getBgm,playBgm,stopBgm,pauseBgm,resumeBgm,setBgmScene,
  configureSession,sessionState,getRespectSilent,setRespectSilent,getMasterMute,setMasterMute,canPlayBgm:()=>allowed("bgm"),canPlaySe:()=>allowed("se"),
  isBgmEnabled:()=>getBgmEnabled(true),isSeEnabled:()=>getSeEnabled(true),
  keys:{bgm:KEY_BGM,se:KEY_SE}
 };
})();