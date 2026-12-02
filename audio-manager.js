/* VALDIA shared audio control: mute gates never pause or seek tracks. */
(function(){
 "use strict";
 const KEY_BGM="valdia_audio_bgm_enabled_v1";
 const KEY_SE="valdia_audio_se_enabled_v1";
 const tracks={bgm:new Set(),se:new Set()};
 let bgmEnabled=null,seEnabled=null;
 function read(key,fallback){try{const v=localStorage.getItem(key);return v===null?fallback:v==="1";}catch(e){return fallback;}}
 function write(key,value){try{localStorage.setItem(key,value?"1":"0");}catch(e){}}
 function apply(set,enabled){set.forEach(audio=>{try{audio.muted=!enabled;}catch(e){}});}
 function registerAudio(audio,kind){
  if(!audio)return audio;
  const group=kind==="se"?tracks.se:tracks.bgm;
  group.add(audio);
  const enabled=kind==="se"?seEnabled:bgmEnabled;
  if(enabled!==null)audio.muted=!enabled;
  return audio;
 }
 function notify(kind,enabled){window.dispatchEvent(new CustomEvent("valdiaaudiochange",{detail:{kind,enabled}}));}
 function setBgmEnabled(value,persist=true){
  bgmEnabled=!!value;apply(tracks.bgm,bgmEnabled);notify("bgm",bgmEnabled);
  if(persist)write(KEY_BGM,bgmEnabled);
  return bgmEnabled;
 }
 function setSeEnabled(value,persist=true){
  seEnabled=!!value;apply(tracks.se,seEnabled);notify("se",seEnabled);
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
  registerAudio,registerMany,setBgmEnabled,setSeEnabled,getBgmEnabled,getSeEnabled,
  isBgmEnabled:()=>getBgmEnabled(true),isSeEnabled:()=>getSeEnabled(true),
  keys:{bgm:KEY_BGM,se:KEY_SE}
 };
})();