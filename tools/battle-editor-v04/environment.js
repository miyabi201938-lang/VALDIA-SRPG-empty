/* Valdia battle environment: procedural, asset-free, deterministic on timeline. */
(function(root){"use strict";
const mod=(x,m)=>((x%m)+m)%m, rand=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
function skyState(e){
 const auto=["heavyRain","blizzard"].includes(e.weather)?"storm":["cloudy","rain","snow","fog","denseFog"].includes(e.weather)?"cloudy":"clear";
 const mode=(!e.sky||e.sky==="auto")?auto:e.sky;
 return {mode,cover:mode==="clear"?0:(e.cloudCover??90)/100,height:(e.skyHeight??34)/100};
}
function weatherState(e){
 const preset={clear:0,cloudy:15,rain:25,heavyRain:90,fog:10,denseFog:6,snow:20,blizzard:150,sandstorm:120};
 const legacy=Number(e.wind)||0,windSpeed=e.windSpeed??(legacy?Math.abs(legacy):preset[e.weather]??0);
 const direction=e.windDirection==="left"?-1:e.windDirection==="right"?1:legacy<0?-1:1;
 const base={rain:520,heavyRain:1050,snow:230,blizzard:600,sandstorm:420}[e.weather]??0;
 const amount=Math.min(2400,Math.round(base*(e.intensity??50)/100*(e.particleAmount??100)/100));
 return {windSpeed,wind:direction*windSpeed/100,amount,size:(e.particleSize??100)/100,speed:(e.particleSpeed??100)/100};
}
function visibilityState(e){
 const a=Math.max(0,Math.min(1,(e.intensity??50)/100));
 const atHalf={fog:58,denseFog:20,blizzard:26,sandstorm:45,snow:90,rain:94,heavyRain:75}[e.weather]??100;
 const auto=100-(100-atHalf)*Math.min(1.25,2*a);
 const visibility=Math.max(0,Math.min(100,e.visibility??auto));
 return {visibility,obscurity:1-visibility/100,drift:(e.fogSpeed??100)/100};
}
// Three spaced warning flashes and one sustained, smoothly decaying strike flash.
// The strike peak uses the same timeline offset as the audio cue.
const pulseTimes=[.20,.65,1.10];
function strikeOffset(e){return pulseTimes.at(-1)+(e.thunderDelay??.8)}
function lightningFlash(e,time,reduced=false){
 if(!e.lightning||reduced||!Number.isFinite(time)||time<0)return 0;
 const phase=mod(time,e.lightningInterval??10),strength=(e.lightningStrength??85)/100;
 let flash=0;
 for(let i=0;i<pulseTimes.length;i++){
  const p=Math.max(0,1-Math.abs(phase-pulseTimes[i])/[.11,.12,.13][i]);
  flash=Math.max(flash,p*[.48,.63,.79][i]);
 }
 const d=phase-strikeOffset(e),duration=e.lightningDuration??.85,hold=duration*.26;
 if(d>=-.04&&d<0)flash=Math.max(flash,1+d/.04);
 else if(d>=0&&d<duration){
  const tail=d<=hold?1:Math.pow(Math.max(0,1-(d-hold)/(duration-hold)),1.35);
  flash=Math.max(flash,tail);
 }
 return Math.max(0,Math.min(.72,flash*strength*.72));
}
function thunderCues(e,from,to){
 if(!e.lightning||!Number.isFinite(from)||!Number.isFinite(to)||to<=from)return [];
 const interval=e.lightningInterval??10,offset=strikeOffset(e);
 const first=Math.max(0,Math.floor((from-offset)/interval)+1),last=Math.floor((to-offset)/interval);
 const due=[];for(let i=first;i<=last&&due.length<32;i++){const time=i*interval+offset;if(time>from&&time<=to)due.push({time,index:i})}return due;
}
// Two independent original sound layers: continuous distant thunder and a bright cracking strike.
function rumbleSamples(rate=22050){
 const n=Math.round(rate*12),fade=Math.round(rate*.6),raw=new Float32Array(n+fade),out=new Float32Array(n);
 let seed=183729,low=0,body=0;const slow=1-Math.exp(-2*Math.PI*55/rate),fast=1-Math.exp(-2*Math.PI*155/rate);
 for(let i=0;i<raw.length;i++){
  const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;
  low+=slow*(noise-low);body+=fast*(noise-body);
  const swell=.58+.20*Math.sin(t*1.8)+.12*Math.sin(t*3.7+.4)+.07*Math.sin(t*8.1);
  raw[i]=Math.tanh((low*6+body*1.7)*swell)*.65;
 }
 for(let i=0;i<n;i++){if(i<fade){const u=i/fade;out[i]=raw[n+i]*Math.cos(u*Math.PI/2)+raw[i]*Math.sin(u*Math.PI/2)}else out[i]=raw[i]}
 return out;
}
function thunderSamples(rate=22050){
 const n=Math.round(rate*4.2),out=new Float32Array(n);
 let seed=123456789,low=0,mid=0,previous=0;
 const slow=1-Math.exp(-2*Math.PI*95/rate),fast=1-Math.exp(-2*Math.PI*900/rate);
 for(let i=0;i<n;i++){
  const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;
  low+=slow*(noise-low);mid+=fast*(noise-mid);
  const high=noise-mid,edge=noise-previous;previous=noise;
  let crack=0;
  for(const [at,amp] of [[0,1],[.065,.72],[.15,.46],[.29,.26]]){const d=t-at;if(d>=0)crack+=amp*Math.min(1,d/.002)*Math.exp(-d*32)}
  const crash=Math.min(1,t/.012)*Math.exp(-t*4.4);
  const roar=Math.min(1,t/.06)*Math.exp(-t*1.12);
  const echo=t>.42?Math.exp(-(t-.42)*2.2)*Math.min(1,(t-.42)/.06):0;
  const tail=Math.max(0,Math.min(1,(4.2-t)/.4));
  out[i]=Math.tanh((high*1.5+edge*.40+mid*.8)*crack+(high*.38+mid*2.5+low*2.8)*crash+(low*4.2+mid*.8)*roar+mid*.45*echo)*tail*.94;
 }
 return out;
}
function createThunderAudio(){
 let context=null,rumbleBuffer=null,crashBuffer=null,rumble=null,crash=null;
 async function unlock(){
  try{const C=root.AudioContext||root.webkitAudioContext;if(!C)return false;context??=new C();if(context.state!=="running")await context.resume();return context.state==="running"}catch(_){return false}
 }
 function stopVoice(v){if(v)try{v.source.stop()}catch(_){}}
 function stopRumble(){const v=rumble;rumble=null;stopVoice(v)}
 function stopCrash(){const v=crash;crash=null;stopVoice(v)}
 function stop(){stopRumble();stopCrash()}
 function makeBuffer(samples){const b=context.createBuffer(1,samples.length,22050);b.getChannelData(0).set(samples);return b}
 function voice(buffer,volume,loop,delay,duration,onEnd){
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.loop=loop;
  const when=context.currentTime+Math.max(0,delay),level=Math.max(0,Math.min(1,volume))*(loop?.20:.73);
  gain.gain.setValueAtTime(loop?0:level,when);if(loop)gain.gain.linearRampToValueAtTime(level,when+.18);
  source.connect(gain);gain.connect(context.destination);const v={source,gain};
  source.onended=()=>{source.disconnect();gain.disconnect();onEnd(v)};
  if(Number.isFinite(duration)){if(loop){gain.gain.setValueAtTime(level,when+Math.max(.18,duration-.25));gain.gain.linearRampToValueAtTime(0,when+duration)}source.start(when,0,duration)}else source.start(when);
  return v;
 }
 function startRumble(volume,duration){
  if(!context||context.state!=="running"||!(volume>0))return false;
  try{stopRumble();rumbleBuffer??=makeBuffer(rumbleSamples());rumble=voice(rumbleBuffer,volume,true,0,duration,v=>{if(rumble===v)rumble=null});return true}catch(_){stopRumble();return false}
 }
 function play(volume,delay=0){
  if(!context||context.state!=="running"||!(volume>0))return false;
  try{stopCrash();crashBuffer??=makeBuffer(thunderSamples());crash=voice(crashBuffer,volume,false,delay,undefined,v=>{if(crash===v)crash=null});return true}catch(_){stopCrash();return false}
 }
 return {unlock,play,startRumble,stopRumble,stop};
}
function create(rear,light,front){
 const canvases=[rear,light,front], contexts=canvases.map(c=>c.getContext("2d"));
 function draw(e,time,night=false,reduced=false){
  if(!e||contexts.some(c=>!c))return;
  const W=640,H=360,t=Number.isFinite(time)?time:0,a=e.intensity/100,ws=weatherState(e),vs=visibilityState(e),wind=ws.wind,f=e.fire,fire=f.intensity/100;
  for(const [i,c] of canvases.entries()){const rect=c.getBoundingClientRect(),w=Math.max(1,Math.min(1280,Math.round(rect.width))),h=Math.max(1,Math.min(720,Math.round(rect.height)));if(c.width!==w||c.height!==h){c.width=w;c.height=h}const ctx=contexts[i];ctx.setTransform(w/W,0,0,h/H,0,0);ctx.clearRect(0,0,W,H)}
  const [r,l,p]=contexts;
  function fill(ctx,col){ctx.fillStyle=col;ctx.fillRect(0,0,W,H)}
  function haze(ctx,x,y,rx,ry,col,opacity){if(opacity<=0)return;ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,"transparent");ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()}
  const weather=e.weather;
  const sky=skyState(e);
  if(sky.cover>0){
   const storm=sky.mode==="storm",cover=sky.cover,depth=H*sky.height;
   if(depth>0){
    // Composite a drifting cloud bank with a soft lower edge, independently of precipitation.
    // The editor sets the visible sky height; set zero for enclosed terrain.
    r.save();r.beginPath();r.rect(0,0,W,depth);r.clip();
    const g=r.createLinearGradient(0,0,0,depth);
    const top=night?(storm?"32,39,55":"50,61,77"):(storm?"95,103,113":"158,169,178");
    const bottom=night?"76,87,103":storm?"134,140,148":"192,198,201";
    g.addColorStop(0,"rgba("+top+","+cover+")");g.addColorStop(.52,"rgba("+bottom+","+cover*.98+")");g.addColorStop(.78,"rgba("+bottom+","+cover*.62+")");g.addColorStop(1,"rgba("+bottom+",0)");
    r.fillStyle=g;r.fillRect(0,0,W,depth);
    for(let i=0;i<12;i++){const x=mod(rand(i+800)*900+t*wind*28,900)-130,y=depth*(.05+.52*rand(i+811));haze(r,x,y,95+rand(i+823)*125,depth*(.12+.15*rand(i+829)),night?(i%2?"#717e91":"#232c40"):(i%2?"#e1e3e5":"#59636f"),cover*(storm?.38:.28))}
    r.restore();
   }
   // Ambient shade affects sprites and terrain, not HUD; independent from cloud height.
   fill(l,"rgba(39,47,59,"+(cover*(storm?.24:.13))+")");
  }
  if(vs.obscurity>0){
   const dense=vs.obscurity,storm=weather==="blizzard"||weather==="sandstorm",fog=weather==="fog"||weather==="denseFog";
   const color=weather==="sandstorm"?(night?"#99846b":"#cfb58b"):(night?"#8e9fb5":"#dce5e8");
   // Distance haze obscures terrain first; a separate front veil obscures actors without covering HUD.
   r.save();r.globalAlpha=dense*.82;fill(r,color);r.restore();
   const horizon=r.createLinearGradient(0,0,0,H);
   horizon.addColorStop(0,"transparent");horizon.addColorStop(.32,color);horizon.addColorStop(.58,color);horizon.addColorStop(1,"transparent");
   r.save();r.globalAlpha=dense*.28;r.fillStyle=horizon;r.fillRect(0,0,W,H);r.restore();
   p.save();p.globalAlpha=dense*(storm?.73:fog?.64:.34);fill(p,color);p.restore();
   // Broad, feathered, repeating bands drift gently in fog and rapidly in a snowstorm.
   const signed=wind<0?-1:wind>0?1:e.windDirection==="left"?-1:1;
   const speed=(storm?Math.min(115,16+Math.abs(wind)*48):Math.min(18,2+Math.abs(wind)*26))*signed*vs.drift;
   for(let layer=0;layer<2;layer++){
    const ctx=layer?p:r,period=900;
    for(let i=0;i<6;i++){
     const seed=1000+layer*100+i*13;
     const x=mod(rand(seed)*period+t*speed*(layer?1.25:.68),period);
     const y=H*(.18+.72*rand(seed+1)) + Math.sin(t*.16*vs.drift+i)*8*vs.drift;
     const rx=145+rand(seed+2)*110,ry=28+rand(seed+3)*(storm?52:33);
     for(const offset of [-period,0,period]){const xx=x+offset;if(xx+rx>0&&xx-rx<W)haze(ctx,xx,y,rx,ry,color,dense*(layer?.32:.45))}
    }
   }
  }
  if(ws.amount>0){
   const rain=weather==="rain"||weather==="heavyRain",sand=weather==="sandstorm",fast=weather==="heavyRain"||weather==="blizzard";
   // Two depths, two width bands. Batch paths instead of stroking every particle.
   for(let depth=0;depth<2;depth++)for(let band=0;band<2;band++){
    const near=depth===1,ctx=near?p:r,s=(near?1:.65)*ws.size;
    ctx.globalAlpha=(near?.58:.36)*Math.min(1,.45+a*.8);
    ctx.strokeStyle=ctx.fillStyle=sand?"#d3b184":rain?"#d5eaff":"#f4f8ff";
    ctx.lineWidth=(band?.55:.34)*s;ctx.beginPath();
    for(let i=depth*2+band;i<ws.amount;i+=4){
     const dy=(rain?(fast?420:300)+rand(i+4)*220:(fast?52:23)+rand(i+4)*55)*ws.speed;
     const dx=wind*(rain?270:240)*(.65+rand(i+82)*.5)*ws.speed;
     const x=mod(rand(i+9)*(W+60)+t*dx+(!rain?Math.sin(t*2+i)*5:0),W+60)-30;
     const y=mod(rand(i+20)*(H+60)+t*dy,H+60)-30;
     if(rain){const length=(5+rand(i+50)*6)*(fast?1.25:1)*s;ctx.moveTo(x,y);ctx.lineTo(x+dx/dy*length,y+length)}
     else {const radius=(.45+rand(i+2)*1.1)*s;ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,Math.PI*2)}
    }
    if(rain)ctx.stroke();else ctx.fill();ctx.globalAlpha=1;
   }
   if(rain){const count=Math.min(24,Math.round(ws.amount/35));p.strokeStyle="#d6ecff";p.lineWidth=.5*ws.size;for(let i=0;i<count;i++){const age=mod(t*3+rand(i+40),1);p.globalAlpha=(1-age)*a*.28;p.beginPath();p.ellipse(rand(i+60)*W,H*(.67+.29*rand(i+30)),(1+age*3)*ws.size,(.5+age)*ws.size,0,0,Math.PI*2);p.stroke()}p.globalAlpha=1}
  }
  if(fire>0){const x=f.x*W/100,y=f.y*H/100,span=f.width*W/100;
   haze(r,x,y,span*.85+30,100,"#fc6d22",fire*.4);
   for(let i=0;i<16;i++){const age=mod(t*.26+rand(i+100),1),xx=x+(rand(i+110)-.5)*span+age*wind*90,yy=y-age*150;haze(r,xx,yy,22+age*48,16+age*25,"#454048",fire*(1-age)*.38)}
   for(let i=0;i<Math.ceil(fire*10);i++){const xx=x+(rand(i+205)-.5)*span,h=(18+rand(i+209)*40)*(.7+.3*Math.sin(t*7+i))*fire,w=8+rand(i+212)*13;r.save();r.translate(xx,y);const g=r.createLinearGradient(0,-h,0,0);g.addColorStop(0,"#f24a18");g.addColorStop(.65,"#ff9b24");g.addColorStop(1,"#ffec95");r.fillStyle=g;r.beginPath();r.moveTo(-w,0);r.quadraticCurveTo(-w*1.3,-h*.45,Math.sin(t*5+i)*w,-h);r.quadraticCurveTo(w*1.5,-h*.35,w,0);r.closePath();r.fill();r.restore()}
   for(let i=0;i<Math.ceil(fire*45);i++){const age=mod(t*(.35+rand(i+303)*.3)+rand(i+304),1),xx=x+(rand(i+305)-.5)*span+age*wind*120,yy=y-age*155;const ctx=i%3?p:r;ctx.globalAlpha=(1-age)*fire;ctx.fillStyle=i%2?"#ffca70":"#ff7433";ctx.fillRect(xx,yy,1+rand(i+306)*2,1+rand(i+307)*2);ctx.globalAlpha=1}
   haze(l,x,y,span+90,120,"#ff7228",fire*(.10+.025*Math.sin(t*7)));
  }
  if(e.lightStrength>0){l.globalAlpha=e.lightStrength/100*.5;fill(l,e.lightColor);l.globalAlpha=1}
  if(e.brightness<100)fill(l,"rgba(0,0,0,"+((100-e.brightness)/100)+")");
  if(e.brightness>100)fill(l,"rgba(255,255,255,"+((e.brightness-100)/100*.5)+")");
  const flash=lightningFlash(e,t,reduced);if(flash>0)fill(p,"rgba(226,239,255,"+flash+")");
 }
 return {draw};
}
const api={create,skyState,weatherState,visibilityState,lightningFlash,thunderCues,thunderSamples,rumbleSamples,createThunderAudio};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaBattleEnvironment=api;
})(typeof globalThis!=="undefined"?globalThis:this);
