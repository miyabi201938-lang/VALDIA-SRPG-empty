/* VALDIA shared audio control: mute gates never pause or seek tracks. */
(function(){
 "use strict";
 const KEY_BGM="valdia_audio_bgm_enabled_v1";
 const KEY_SE="valdia_audio_se_enabled_v1";
 const tracks={bgm:new Set(),se:new Set()};
 const guardedBgmAudio=new WeakSet();
 let bgmEnabled=null,seEnabled=null;
 let sharedContext=null,seBus=null;
 function read(key,fallback){try{const v=localStorage.getItem(key);return v===null?fallback:v==="1";}catch(e){return fallback;}}
 function write(key,value){try{localStorage.setItem(key,value?"1":"0");}catch(e){}}
 function apply(set,enabled){set.forEach(audio=>{try{audio.muted=!enabled;}catch(e){}});}
 // Legacy code may still call audio.play() directly. Registered BGM must never
 // start while the shared BGM setting is OFF, even if an old caller bypasses the manager.
 function guardBgmPlayback(audio){
  if(guardedBgmAudio.has(audio))return;
  try{
   const nativePlay=audio.play.bind(audio);
   audio.play=function(...args){
    if(!getBgmEnabled(true)){try{audio.muted=true;}catch(e){}return Promise.resolve();}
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
  if(ctx===sharedContext){if(!seBus){seBus=ctx.createGain();seBus.gain.value=getSeEnabled(true)?1:0;seBus.connect(ctx.destination);}return seBus;}
  return ctx.destination;
 }
 function resumeFromGesture(){const ctx=getAudioContext();if(ctx&&ctx.state==="suspended")return ctx.resume();return Promise.resolve();}
 function registerAudio(audio,kind){
  if(!audio)return audio;
  const group=kind==="se"?tracks.se:tracks.bgm;
  group.add(audio);
  if(kind!=="se")guardBgmPlayback(audio);
  try{audio.preload="auto";if(audio.readyState===0)audio.load();}catch(e){}
  const enabled=kind==="se"?getSeEnabled(true):getBgmEnabled(true);
  audio.muted=!enabled;
  return audio;
 }
 function notify(kind,enabled){window.dispatchEvent(new CustomEvent("valdiaaudiochange",{detail:{kind,enabled}}));}
 function setBgmEnabled(value,persist=true){
  bgmEnabled=!!value;apply(tracks.bgm,bgmEnabled);notify("bgm",bgmEnabled);
  if(persist)write(KEY_BGM,bgmEnabled);
  return bgmEnabled;
 }
 function setSeEnabled(value,persist=true){
  seEnabled=!!value;apply(tracks.se,seEnabled);
  if(seBus&&sharedContext){const now=sharedContext.currentTime;seBus.gain.cancelScheduledValues(now);seBus.gain.setTargetAtTime(seEnabled?1:0,now,.012);}
  notify("se",seEnabled);
  if(persist)write(KEY_SE,seEnabled);
  return seEnabled;
 }
 function getBgmEnabled(fallback){if(bgmEnabled===null)bgmEnabled=read(KEY_BGM,!!fallback);return bgmEnabled;}
 function getSeEnabled(fallback){if(seEnabled===null)seEnabled=read(KEY_SE,!!fallback);return seEnabled;}
 function registerMany(list,kind){(list||[]).forEach(a=>registerAudio(a,kind));}
 window.addEventListener("storage",event=>{
  if(event.key===KEY_BGM&&event.newValue!==null)setBgmEnabled(event.newValue==="1",false);
  if(event.key===KEY_SE&&event.newValue!==null)setSeEnabled(event.newValue==="1",false);
 });
 // Central BGM registry. Screen code selects a logical track; this manager
 // owns playback permission and the active track reference.
 const bgmTracks=new Map();
 let activeBgmId=null;
 let lifecyclePaused=false;
 function registerBgm(id,audio,options={}){
  if(!id||!audio)throw new TypeError("[ValdiaAudio] registerBgm requires an id and audio element");
  registerAudio(audio,"bgm");
  if(options.loop!==undefined)audio.loop=!!options.loop;
  if(options.volume!==undefined)audio.volume=Math.max(0,Math.min(1,Number(options.volume)||0));
  bgmTracks.set(String(id),audio);
  return audio;
 }
 function getBgm(id){return bgmTracks.get(String(id))||null;}
 function playBgm(id,options={}){
  const audio=getBgm(id);
  if(!audio)return Promise.reject(new Error("[ValdiaAudio] Unknown BGM: "+id));
  if(!getBgmEnabled(true)||lifecyclePaused){try{audio.muted=true;}catch(e){}return Promise.resolve(false);}
  if(options.from!==undefined){try{audio.currentTime=Math.max(0,Number(options.from)||0);}catch(e){}}
  if(options.volume!==undefined)audio.volume=Math.max(0,Math.min(1,Number(options.volume)||0));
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
  if(!getBgmEnabled(true)||!activeBgmId)return Promise.resolve(false);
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
  registerAudio,registerMany,setBgmEnabled,setSeEnabled,getBgmEnabled,getSeEnabled,getAudioContext,getSeDestination,resumeFromGesture,
  registerBgm,getBgm,playBgm,stopBgm,pauseBgm,resumeBgm,setBgmScene,
  isBgmEnabled:()=>getBgmEnabled(true),isSeEnabled:()=>getSeEnabled(true),
  keys:{bgm:KEY_BGM,se:KEY_SE}
 };
})();