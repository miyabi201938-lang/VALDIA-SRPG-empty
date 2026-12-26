(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaReactionFX=api})(globalThis,function(){
"use strict";
const effects=[["auto","自動（共通素材／標準）"],["spark","金属火花"],["flash","斬撃閃光"],["ring","防御の光輪"],["dust","回避の風"],["none","なし"]];
const sounds=[["auto","自動（共通素材／標準）"],["metal","金属の打ち合い"],["heavy","重い衝撃音"],["swing","風切り音"],["sharp","鋭い斬撃音"],["sword","剣を振る"],["thrust","突き・槍"],["axe","斧の振り下ろし"],["bow","弓の発射"],["magic","魔法の発射"],["punch","打撃"],["stepDirt","土・草の足音"],["stepStone","石畳の足音"],["stepArmor","鎧の足音"],["stepWater","水辺の足音"],["hoof","馬の蹄"],["armor","鎧を構える音"],["fall","倒れる音"],["none","なし"]];
const defaults={guard:{effect:"spark",sound:"metal"},hit:{effect:"flash",sound:"heavy"},miss:{effect:"dust",sound:"swing"},critical:{effect:"spark",sound:"sharp"}};
function resolve(outcome,settings={},shared=null,manual=""){
 const d=defaults[outcome];if(!d)return {effect:"none",sound:"none",url:""};
 const fx=settings.effect??"auto",se=settings.sound??"auto";
 return {effect:fx==="auto"?(shared?.effectId?"shared":d.effect):fx,
 sound:se==="auto"?(manual||shared?.sound?"url":d.sound):se,
 url:se==="auto"?manual||shared?.sound||"":""};
}
const actions={attack:"通常攻撃",followup:"追撃",move:"走行・踏み込み",ready:"構え",defeat:"撃破・倒れる"};
function actionDefault(action,{weapon="common",terrain="plain",style="melee",mounted=false}={}){
 if(action==="ready")return "none";
 if(action==="defeat")return "fall";
 if(action==="move")return mounted||weapon==="cavalry"?"hoof":terrain==="water"?"stepWater":["city","fort","road"].includes(terrain)?"stepStone":"stepDirt";
 if(action==="followup"&&weapon==="sword")return "thrust";
 return ({sword:"sword",spear:"thrust",axe:"axe",bow:"bow",magic:"magic",cavalry:"thrust",unarmed:"punch"})[weapon]||(style==="ranged"?"bow":style==="magic"?"magic":"sword")
}
function resolveAction(action,settings={},context={},shared=null){
 const sound=settings.sound??"auto";
 return {sound:sound==="auto"?(shared?.sound?"url":actionDefault(action,context)):sound,url:sound==="auto"?shared?.sound||"":"",effect:"none"}
}
function actionCues(compiled){
 const a=[];for(const s of compiled.segments){
 const w=s.weaponMotion,weapon=compiled.scene.motion?.enabled?compiled.scene.motion.sides[s.actor].weapon:"common",terrain=compiled.scene.layout?.sides?.[s.actor]?.terrain,context={weapon,style:s.style,terrain:terrain&&terrain!=="inherit"?terrain:compiled.scene.terrain};
 const rider=w?.charge||compiled.scene.motion?.sides?.[s.actor]?.classId==="cavalry";
 if(rider)context.mounted=true;
 const add=(action,time,sharedKind=null)=>a.push({action,time,index:s.index,context,sharedKind});
 if(!w||w.ready>0)add("ready",s.start+.001,"ready");
 let moveStart=w?s.start+w.ready/1000:s.launch,moveEnd=w?s.launch:s.impact;
 if(s.style==="melee"&&s.positions?.advance>.001&&moveEnd>moveStart+.015){
 if(rider){
  // Ground contacts of the studio's four-beat gallop. SP / weapon classification stay intact.
  const cycle=.552/(w?.moveRate??1);
  for(let step=0;moveStart+step*cycle<moveEnd;step++)for(const phase of [0,.15,.39,.54]){
    const at=moveStart+(step+phase)*cycle+.001;if(at<moveEnd)add("move",at);
  }
 }else{
 const interval=(weapon==="cavalry"?.15:.19)/(w?.moveRate??1);
 const count=Math.max(1,Math.ceil((moveEnd-moveStart)/interval));
 for(let i=0;i<count;i++)add("move",moveStart+(i+.35)*(moveEnd-moveStart)/count);
 }
 }
 const onset=s.style==="melee"?(w?s.launch+Math.min(.10,(s.impact-s.launch)*.5):Math.max(s.launch,s.impact-.10)):(s.release??s.launch);
 add(s.attackKind==="followup"?"followup":"attack",onset,s.style!=="melee"?"release":null);
 if(s.after.hp[s.target]===0)add("defeat",Math.min(s.end-.001,s.impact+.16),"defeat");
 }return a.sort((x,y)=>x.time-y.time)
}
function geometry(frame,segment){
 const u=frame.units[segment.target],dir=segment.actor==="ally"?1:-1;
 const p=Math.max(0,(frame.time-segment.impact)/.28);
 return {x:u.x-(segment.style==="melee"?dir*.048:0),y:u.y-.31,p};
}
function waveform(kind,rate=24000){
 const durations={metal:.32,heavy:.23,swing:.22,sharp:.18,sword:.28,thrust:.16,axe:.34,bow:.19,magic:.48,punch:.15,stepDirt:.15,stepStone:.12,stepArmor:.18,stepWater:.23,hoof:.14,armor:.28,fall:.42};
 const d=durations[kind]??.22,n=Math.floor(rate*d),data=new Float32Array(n);let seed=901,low=0,slow=0;
 const tone=(f,t)=>Math.sin(2*Math.PI*f*t);
 for(let i=0;i<n;i++){
 const t=i/rate,p=t/d;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;low+=(noise-low)*.12;slow+=(noise-slow)*.023;const high=noise-low;
 const attack=Math.min(1,t*1000),tail=Math.min(1,(d-t)*80),env=Math.exp(-t*24),sw=Math.sin(Math.PI*p)**2;let s=0;
 switch(kind){
 case "metal":s=(.45*tone(1670,t)+.26*tone(2437,t)+.14*tone(3589,t)+.15*noise)*Math.exp(-t*17);break;
 case "heavy":s=(.64*tone(110-90*t,t)+.26*noise)*env;break;
 case "swing":s=high*sw*.65;break;
 case "sharp":s=(.55*noise+.3*tone(1120,t))*env;break;
 case "sword":s=(.85*high+.2*tone(1240-2200*t,t))*sw;break;
 case "thrust":s=(.9*high+.24*low)*Math.sin(Math.PI*p)*Math.exp(-p*1.5);break;
 case "axe":s=(.9*low+.48*noise+.24*tone(240-270*t,t))*sw;break;
 case "bow":s=(.44*tone(195-320*t,t)+.31*tone(880,t)+.53*high)*Math.exp(-t*29);break;
 case "magic":s=(.34*tone(260+640*t,t)+.20*tone(520+1100*t,t)+.16*high)*sw;break;
 case "punch":s=(.64*tone(100-120*t,t)+.6*low)*env;break;
 case "stepDirt":s=(.75*low+.35*noise+.24*tone(85,t))*Math.exp(-t*27);break;
 case "stepStone":s=(.35*tone(410,t)+.33*tone(710,t)+.55*high)*Math.exp(-t*44);break;
 case "stepArmor":s=(.29*tone(920,t)+.23*tone(1480,t)+.5*low+.25*noise)*Math.exp(-t*27);break;
 case "stepWater":s=(.65*high+.6*slow)*Math.sin(Math.PI*p)*Math.exp(-t*9);break;
 case "hoof":s=(.65*tone(135,t)+.35*tone(290,t)+.45*low)*Math.exp(-t*35);break;
 case "armor":s=(.24*tone(1240,t)+.24*tone(1950,t)+.32*high)*Math.exp(-t*13)*(.6+.4*Math.cos(t*68));break;
 case "fall":s=(.66*tone(76-75*t,t)+.6*low+.24*noise)*Math.exp(-t*12);break;
 }data[i]=Math.max(-.9,Math.min(.9,s*attack*tail*.46));
 }return data
}
function createAudio(){
 let context=null,tap=null;const active=new Set();
 async function unlock(){try{const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return false;context??=new C();if(context.state==="suspended")await context.resume();return context.state==="running"}catch(_){return false}}
 function play(kind,rate=1){if(!context||context.state!=="running"||!sounds.some(([id])=>id===kind&&id!=="auto"&&id!=="none"))return false;
 const data=waveform(kind,context.sampleRate),buffer=context.createBuffer(1,data.length,context.sampleRate);buffer.getChannelData(0).set(data);const src=context.createBufferSource();src.buffer=buffer;src.playbackRate.value=Math.max(.5,Math.min(4,rate));src.connect(context.destination);if(tap)src.connect(tap);active.add(src);src.onended=()=>{active.delete(src);src.disconnect()};src.start();return true}
 function stop(){for(const s of active){try{s.stop()}catch(_){}}active.clear()}
 async function attach(){
   if(!await unlock()||!context.createMediaStreamDestination)return null;
   detach();tap=context.createMediaStreamDestination();return tap.stream
 }
 function detach(){if(tap){tap.stream.getTracks().forEach(track=>track.stop());tap=null}}
 return {unlock,play,stop,attach,detach}
}
return {effects,sounds,defaults,actions,resolve,resolveAction,actionDefault,actionCues,geometry,waveform,createAudio}
});
