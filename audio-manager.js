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
 window.ValdiaAudio={
  registerAudio,registerMany,setBgmEnabled,setSeEnabled,getBgmEnabled,getSeEnabled,getAudioContext,getSeDestination,resumeFromGesture,
  isBgmEnabled:()=>getBgmEnabled(true),isSeEnabled:()=>getSeEnabled(true),
  keys:{bgm:KEY_BGM,se:KEY_SE}
 };
})();