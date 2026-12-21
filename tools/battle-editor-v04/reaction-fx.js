(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaReactionFX=api})(globalThis,function(){
"use strict";
const effects=[["auto","自動（共通素材／標準）"],["spark","金属火花"],["flash","斬撃閃光"],["ring","防御の光輪"],["dust","回避の風"],["none","なし"]];
const sounds=[["auto","自動（共通素材／標準）"],["metal","金属の打ち合い"],["heavy","重い衝撃音"],["swing","風切り音"],["sharp","鋭い斬撃音"],["none","なし"]];
const defaults={guard:{effect:"spark",sound:"metal"},hit:{effect:"flash",sound:"heavy"},miss:{effect:"dust",sound:"swing"},critical:{effect:"spark",sound:"sharp"}};
function resolve(outcome,settings={},shared=null,manual=""){
 const d=defaults[outcome];if(!d)return {effect:"none",sound:"none",url:""};
 const fx=settings.effect??"auto",se=settings.sound??"auto";
 return {effect:fx==="auto"?(shared?.effectId?"shared":d.effect):fx,
 sound:se==="auto"?(manual||shared?.sound?"url":d.sound):se,
 url:se==="auto"?manual||shared?.sound||"":""};
}
function geometry(frame,segment){
 const u=frame.units[segment.target],dir=segment.actor==="ally"?1:-1;
 const p=Math.max(0,(frame.time-segment.impact)/.28);
 return {x:u.x-(segment.style==="melee"?dir*.048:0),y:u.y-.31,p};
}
function waveform(kind,rate=24000){
 const n=Math.floor(rate*(kind==="metal"?.32:.22)),data=new Float32Array(n);let seed=901;
 for(let i=0;i<n;i++){const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;
 const env=Math.exp(-t*(kind==="metal"?17:24)),attack=Math.min(1,t*1000);let s=0;
 if(kind==="metal")s=.45*Math.sin(2*Math.PI*1670*t)+.26*Math.sin(2*Math.PI*2437*t)+.14*Math.sin(2*Math.PI*3589*t)+.15*noise;
 if(kind==="heavy")s=.64*Math.sin(2*Math.PI*(110*t-90*t*t))+.26*noise;
 if(kind==="swing")s=noise*Math.sin(Math.PI*Math.min(1,t/.20))*.65;
 if(kind==="sharp")s=.55*noise+.3*Math.sin(2*Math.PI*1120*t);
 data[i]=s*env*attack*.42;
 }return data
}
function createAudio(){
 let context=null;const active=new Set();
 async function unlock(){try{const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return false;context??=new C();if(context.state==="suspended")await context.resume();return context.state==="running"}catch(_){return false}}
 function play(kind,rate=1){if(!context||context.state!=="running"||!defaults||!["metal","heavy","swing","sharp"].includes(kind))return false;
 const data=waveform(kind,context.sampleRate),buffer=context.createBuffer(1,data.length,context.sampleRate);buffer.getChannelData(0).set(data);const src=context.createBufferSource();src.buffer=buffer;src.playbackRate.value=Math.max(.5,Math.min(4,rate));src.connect(context.destination);active.add(src);src.onended=()=>{active.delete(src);src.disconnect()};src.start();return true}
 function stop(){for(const s of active){try{s.stop()}catch(_){}}active.clear()}
 return {unlock,play,stop}
}
return {effects,sounds,defaults,resolve,geometry,waveform,createAudio}
});
