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
 const extraFog=Math.max(0,Math.min(1,(e.fogOverlay??0)/100));const visible=visibility*(1-extraFog*.80),obscurity=1-visible/100;return {visibility:visible,obscurity,extraFog,drift:(e.fogSpeed??100)/100};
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
// Original continuous rain texture, looped with a short equal-power crossfade.
 function rainSamples(rate=22050){
  const n=rate*5,fade=Math.round(rate*.35),raw=new Float32Array(n+fade),out=new Float32Array(n);let seed=763201,low=0,body=0;
  for(let i=0;i<raw.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/2147483648-1;low+=.025*(white-low);body+=.24*(white-body);raw[i]=Math.tanh((white-body)*.27+body*.72+low*.55)*.72}
  for(let i=0;i<n;i++){const u=i/fade;out[i]=i<fade?raw[n+i]*Math.cos(u*Math.PI/2)+raw[i]*Math.sin(u*Math.PI/2):raw[i]}return out;
 }
 // A separate, softly gusting wind loop. No audio assets or per-frame synthesis.
 function windSamples(rate=22050){
  // Air passing through gaps: bright, moving, noise-driven whistles.
  // Suppress the low-frequency swell that resembles surf.
  const n=Math.round(rate*13),fade=Math.round(rate*.65),raw=new Float32Array(n+fade),out=new Float32Array(n);
  let seed=943219,air=0,slow=0;
  const bands=[{y1:0,y2:0,c:0,r:.987},{y1:0,y2:0,c:0,r:.993},{y1:0,y2:0,c:0,r:.990}];
  const airK=1-Math.exp(-2*Math.PI*620/rate),slowK=1-Math.exp(-2*Math.PI*260/rate);
  const clamp01=x=>Math.max(0,Math.min(1,x));let gust=0,thin=0;
  for(let i=0;i<raw.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/2147483648-1,t=i/rate;
   air+=airK*(white-air);slow+=slowK*(white-slow);
   if(i%32===0){
    gust=clamp01(.52+.24*Math.sin(t*1.03+.4)+.16*Math.sin(t*2.37+1.5)+.08*Math.sin(t*.53));
    thin=.5+.5*Math.sin(t*1.72+.6);
    const f=[490+gust*280+35*Math.sin(t*.91),810+gust*420+55*Math.sin(t*1.19+1),1370+gust*410+80*Math.sin(t*.77+2)];
    for(let k=0;k<3;k++)bands[k].c=2*bands[k].r*Math.cos(2*Math.PI*f[k]/rate);
   }
   const input=white-air;
   for(const band of bands){const v=(1-band.r)*input+band.c*band.y1-band.r*band.r*band.y2;band.y2=band.y1;band.y1=v}
   const body=bands[0].y1*.28+bands[1].y1*.58+bands[2].y1*(.17+.11*thin);
   raw[i]=Math.tanh(body*(1.45+.95*gust)+(air-slow)*.075)*.82;
  }
  for(let i=0;i<n;i++){const u=i/fade;out[i]=i<fade?raw[n+i]*Math.cos(u*Math.PI/2)+raw[i]*Math.sin(u*Math.PI/2):raw[i]}return out;
 }
 // Wind strength is deliberately nonlinear above 100%: a gale must look
 // substantially faster than a breeze, not hit the old fog speed ceiling.
 function windMotionState(wind){
  const strength=Math.max(0,Math.min(2,Math.abs(Number(wind)||0))),sign=wind<0?-1:1;
  return {fog:sign*(13+24*strength+16*strength*strength),storm:sign*(16+48*strength+16*strength*strength),cloud:sign*(4+8*strength+8*strength*strength),particle:sign*strength*(1+.45*strength)};
 }
 function windAudioState(e){
  const speed=Math.max(0,Math.min(200,weatherState(e).windSpeed));
  return {speed,volume:Math.min(1,Math.pow(speed/200,.82)*.9)*Math.max(0,Math.min(100,e.windVolume??75))/100,rate:.82+.30*(speed/200)+.68*(speed/200)**2};
 }
 function createThunderAudio(){
 let context=null,rumbleBuffer=null,crashBuffer=null,rainBuffer=null,windBuffer=null,rumble=null,crash=null,rain=null,windVoice=null;
 async function unlock(){
  try{const C=root.AudioContext||root.webkitAudioContext;if(!C)return false;context??=new C();if(context.state!=="running")await context.resume();return context.state==="running"}catch(_){return false}
 }
 function stopVoice(v){if(v)try{v.source.stop()}catch(_){}}
 function stopRumble(){const v=rumble;rumble=null;stopVoice(v)}
 function stopCrash(){const v=crash;crash=null;stopVoice(v)}
 function stopRain(){const v=rain;rain=null;stopVoice(v)}
 function stopWind(){const v=windVoice;windVoice=null;stopVoice(v)}
 function stop(){stopRumble();stopCrash();stopRain();stopWind()}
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
 function isRunning(){return context?.state==="running"}
 function setRain(volume){
  volume=Math.max(0,Math.min(1,Number(volume)||0));if(!volume){stopRain();return false}
  if(!context||context.state!=="running")return false;
  try{rainBuffer??=makeBuffer(rainSamples());if(!rain){rain=voice(rainBuffer,volume,true,0,undefined,v=>{if(rain===v)rain=null})}const gain=rain.gain.gain;gain.cancelScheduledValues(context.currentTime);gain.setTargetAtTime(volume*.85,context.currentTime,.15);return true}catch(_){stopRain();return false}
 }
 function setWind(volume,rate=1){
  volume=Math.max(0,Math.min(1,Number(volume)||0));if(!volume){stopWind();return false}
  if(!isRunning())return false;
  try{windBuffer??=makeBuffer(windSamples());if(!windVoice)windVoice=voice(windBuffer,volume,true,0,undefined,v=>{if(windVoice===v)windVoice=null});
   const now=context.currentTime,gain=windVoice.gain.gain;gain.cancelScheduledValues(now);gain.setTargetAtTime(volume*.75,now,.24);
   windVoice.source.playbackRate?.setTargetAtTime(Math.max(.5,Math.min(2,rate)),now,.3);return true;
  }catch(_){stopWind();return false}
 }
 return {unlock,play,startRumble,stopRumble,setRain,stopRain,setWind,stopWind,stop,isRunning};
}
// A low-resolution advected heat field, upscaled with smooth sampling.
// The flame is coherent between frames, not a collection of fixed triangular sprites.
const smooth=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
function fireNoise(x,y){
 const ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy);
 const hash=(a,b)=>{let n=Math.imul(a,374761393)+Math.imul(b,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
 return mix(mix(hash(ix,iy),hash(ix+1,iy),fx),mix(hash(ix,iy+1),hash(ix+1,iy+1),fx),fy);
}
function fireField(w,h,time,intensity,wind){
 const out=new Uint8ClampedArray(w*h*4),t=Number.isFinite(time)?time:0,a=Math.max(0,Math.min(1,intensity));
 if(a<=0)return out;
 const ramp=[[0,105,12,5,0],[.15,177,22,3,115],[.34,239,58,5,225],[.57,255,126,12,250],[.78,255,210,70,255],[1,255,250,204,255]];
 for(let y=0;y<h;y++){
  const v=1-y/(h-1),bend=wind*.22*v*v,adv=v*5.6-t*2.15;
  const edge=smooth(Math.min(1,v/.035))*smooth(Math.min(1,(1-v)/.13));
  for(let x=0;x<w;x++){
   const u=(x/(w-1)*2-1)-bend,dist=Math.abs(u);
   const base=1-smooth(Math.max(0,Math.min(1,(dist-.48)/.25)));
   if(base<=0||edge<=0)continue;
   const warp=(fireNoise(u*4+13,adv*.65+4)-.5)*.34*v;
   const q=u+warp;
   const n=.64*fireNoise(q*9+11,adv)+.26*fireNoise(q*18+30,adv*1.9)+.10*fireNoise(q*38,adv*3.3);
   const pockets=.78+.22*fireNoise(u*12+50,t*.85);
   const heat=(.95+(.9*n-.36)*v+.28*n)*(1-v*1.19)*base*pockets;
   const k=Math.max(0,Math.min(1,(heat-.09)/.78));
   if(k<=0)continue;
   let i=1;while(i<ramp.length-1&&k>ramp[i][0])i++;
   const lo=ramp[i-1],hi=ramp[i],f=(k-lo[0])/(hi[0]-lo[0]),j=(y*w+x)*4;
   out[j]=mix(lo[1],hi[1],f);out[j+1]=mix(lo[2],hi[2],f);out[j+2]=mix(lo[3],hi[3],f);
   out[j+3]=mix(lo[4],hi[4],f)*edge*Math.min(1,a*1.6);
  }
 }
 return out;
}
// Stable fire origins are distributed in two dimensions, not on a moving horizontal line.
function fireSites(f,front=false){
 if(!f||f.intensity<=0)return [];
 const a=f.intensity/100,span=f.width*6.4,spread=(f.spread??65)/100,n=f.count??(front?3:4),seed=front?9200:6200;
 const height=(front?1.35:1)*(f.height??100)/100*(26+a*(70+Math.min(45,span*.1)));
 const sites=[];
 for(let i=0;i<n;i++){
  const z=seed+i*37,unit=n===1?0:(i/(n-1)-.5);
  const x=f.x*6.4+unit*span+(n===1?0:(rand(z)-.5)*span/n*.65*spread);
  const y=Math.max(15,Math.min(360,f.y*3.6+(n===1?0:(rand(z+1)-.5)*Math.min(110,span*.42)*spread)));
  const h=height*(1+(rand(z+2)-.5)*1.25*spread);
  const width=Math.max(16,span/Math.max(1,n)*1.65+h*.34)*(1+(rand(z+3)-.5)*.65*spread);
  sites.push({x,y,height:h,width,phase:rand(z+4)*8,variant:i%3,seed:z,intensity:a});
 }
 return sites.sort((a,b)=>a.y-b.y);
}
function fireLayerState(config){const flame=(config?.intensity??0)/100,smoke=(config?.smoke??config?.intensity??0)/100;return {flame,smoke,siteStrength:Math.max(flame,smoke)}}
function fireAtmosphere(e,night=false){
 const rear=(e.fire?.intensity??0)/100,front=(e.fireFront?.intensity??0)/100;
 const strength=e.fireAtmosphereStrength==null?1-(1-rear)*(1-front):e.fireAtmosphereStrength/100;
 return {strength,tint:strength*(e.fireTint??45)/100*(night?.44:.33),embers:Math.min(480,Math.round(160*strength*(e.ambientEmbers??100)/100))};
}
function emberState(e){
 const global=weatherState(e),direction=e.emberDirection==="left"?-1:e.emberDirection==="right"?1:global.wind<0?-1:1;
 return {wind:direction*(e.emberWindSpeed??global.windSpeed)/100,rise:(e.emberRise??100)/100,size:(e.emberSize??100)/100,waver:(e.emberWaver??100)/100};
}
function emberAt(i,t,wind,rise=1,size=1,waver=1){
 const seed=11200+i*29,speed=28+rand(seed+1)*70,life=(360+40)/speed;
 const age=mod(t*rise/life+rand(seed+2),1);
 const x=mod(rand(seed)*700+t*wind*(55+rand(seed+3)*115)+Math.sin(t*1.3+i)*12*waver,700)-30;
 const y=380-age*400;
 return {x,y,size:(.35+rand(seed+4)*.85)*size,alpha:Math.sin(Math.PI*age)*(.45+rand(seed+5)*.5)};
}
function backgroundGrade(e){
 const sat=e.gradeSaturation??100,exposure=e.gradeExposure??100,warm=e.gradeWarmth??0;
 if(sat===100&&exposure===100&&warm===0)return "";
 return "saturate("+sat/100+") brightness("+exposure/100+") sepia("+warm/100*.72+") saturate("+(1+warm/100*.24)+")";
}
function ambientWeatherShade(e,sky=skyState(e)){
 const base={clear:0,cloudy:.10,rain:.14,heavyRain:.22,fog:.045,denseFog:.07,snow:.06,blizzard:.18,sandstorm:.18}[e.weather]??0;
 const intensity=Math.max(0,Math.min(1,(e.intensity??50)/100));
 return Math.min(.30,Math.max(base*(.55+.9*intensity),sky.cover*(sky.mode==="storm"?.20:.10)));
}
// A clear scene can skip all three offscreen layers. Grade and sky art live in the stage.
function hasLayers(e,period){
 if(period&&period!=="day")return true;
 return e.weather!=="clear"||skyState(e).cover>0||visibilityState(e).obscurity>0||
   e.lightStrength>0||(e.brightness??100)!==100||!!e.lightning||
   fireLayerState(e.fire).siteStrength>0||fireLayerState(e.fireFront).siteStrength>0||
   fireAtmosphere(e).strength>0;
}
function create(rear,light,front){
 const canvases=[rear,light,front], contexts=canvases.map(c=>c.getContext("2d"));
 const flameCache=new Map(),fogCache=new Map(),patternCaches=new WeakMap();
 function cloudTexture(color,layer){
  const key=color+":"+layer;if(fogCache.has(key))return fogCache.get(key);
  const size=128,canvas=rear.ownerDocument.createElement("canvas");canvas.width=canvas.height=size;const ctx=canvas.getContext("2d");if(!ctx)return null;
  const im=ctx.createImageData(size,size),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),octaves=[[4,.55],[8,.25],[16,.14],[32,.06]];
  const noise=(x,y,n)=>{const hash=(a,b)=>{a=mod(a,n);b=mod(b,n);let v=Math.imul(a+31+layer*103,374761393)^Math.imul(b+17,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295};const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy);return mix(mix(hash(ix,iy),hash(ix+1,iy),u),mix(hash(ix,iy+1),hash(ix+1,iy+1),u),v)};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){let sum=0;for(const [n,weight] of octaves)sum+=weight*noise(x*n/size,y*n/size,n);const a=Math.max(0,Math.min(1,(sum-.31)/.49)),j=(y*size+x)*4;im.data[j]=rgb[0];im.data[j+1]=rgb[1];im.data[j+2]=rgb[2];im.data[j+3]=Math.round(255*a*a)}
  ctx.putImageData(im,0,0);fogCache.set(key,canvas);return canvas;
 }
 function cloudField(ctx,color,layer,W,H,t,speed,opacity,stretch=1){
  if(opacity<=0)return;const texture=cloudTexture(color,layer);if(!texture)return;
  let patterns=patternCaches.get(ctx);if(!patterns){patterns=new Map();patternCaches.set(ctx,patterns)}let pattern=patterns.get(texture);if(!pattern){pattern=ctx.createPattern(texture,"repeat");if(!pattern)return;patterns.set(texture,pattern)}
  const tw=W*(layer===0?.85:1.25)*stretch,th=H*(layer===0?.58:.82),x=-mod(t*speed,tw),y=-mod(t*Math.abs(speed)*.08,th),size=texture.width;
  ctx.save();ctx.globalAlpha=opacity;ctx.translate(x,y);ctx.scale(tw/size,th/size);ctx.fillStyle=pattern;ctx.fillRect(-x*size/tw,-y*size/th,W*size/tw,H*size/th);ctx.restore();
 }
 function flameTexture(variant,t,wind){
  let cache=flameCache.get(variant);if(!cache){const canvas=rear.ownerDocument.createElement("canvas");canvas.width=112;canvas.height=96;cache={canvas,ctx:canvas.getContext("2d"),key:""};flameCache.set(variant,cache)}
  if(!cache.ctx)return null;const frame=Math.floor(t*24),key=frame+":"+wind;if(cache.key!==key){const im=cache.ctx.createImageData(112,96);im.data.set(fireField(112,96,frame/24+variant*2.13,1,wind));cache.ctx.putImageData(im,0,0);cache.key=key}return cache.canvas;
 }
 function draw(e,time,night=false,reduced=false,ambientTime=time,idle=false,output=null,period){
  if(!e||contexts.some(c=>!c))return;
  const W=640,H=360,t=Number.isFinite(ambientTime)?ambientTime:(Number.isFinite(time)?time:0),driftTime=t,a=e.intensity/100,ws=weatherState(e),vs=visibilityState(e),wind=ws.wind,motion=windMotionState(wind);
  for(const [i,c] of canvases.entries()){const rect=output||c.getBoundingClientRect(),w=Math.max(1,Math.min(1280,Math.round(rect.width))),h=Math.max(1,Math.min(720,Math.round(rect.height)));if(c.width!==w||c.height!==h){c.width=w;c.height=h}const ctx=contexts[i];ctx.setTransform(w/W,0,0,h/H,0,0);ctx.clearRect(0,0,W,H)}
  const [r,l,p]=contexts;
  function fill(ctx,col){ctx.fillStyle=col;ctx.fillRect(0,0,W,H)}
  function haze(ctx,x,y,rx,ry,col,opacity){if(opacity<=0)return;ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,"transparent");ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()}
  const weather=e.weather;
  const sky=skyState(e);
  // The same ambient light falls on both combatants, including in a
  // stage battle. Keep the gauges, portraits and lettering outside it.
  if(period==="morning"||period==="evening"||period==="night"){
   const g=l.createLinearGradient(0,0,0,H);
   const colors=period==="morning"?["#ffdda532","#ffd89512","#456ab52d"]:
    period==="evening"?["#ffd3913d","#f9894226","#52245147"]:["#1a357243","#26437948","#0616345e"];
   colors.forEach((col,i)=>g.addColorStop(i*.5,col));fill(l,g);
  }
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
    for(let i=0;i<12;i++){const x=mod(rand(i+800)*900+driftTime*motion.particle*28,900)-130,y=depth*(.05+.52*rand(i+811));haze(r,x,y,95+rand(i+823)*125,depth*(.12+.15*rand(i+829)),night?(i%2?"#717e91":"#232c40"):(i%2?"#e1e3e5":"#59636f"),cover*(storm?.38:.28))}
    r.restore();
   }
   // Ambient shade affects sprites and terrain, not HUD; independent from cloud height.
   // Ambient shading is applied once below, before warm fire illumination.
  }
  const shade=ambientWeatherShade(e,sky)*(night?.55:1);
   if(shade>0){fill(l,"rgba(39,47,59,"+shade+")");cloudField(l,"#263345",0,W,H,driftTime,motion.cloud,Math.min(.14,shade*.55),1.45)}
   if(vs.obscurity>0){
   const dense=vs.obscurity,storm=weather==="blizzard"||weather==="sandstorm",fog=weather==="fog"||weather==="denseFog"||vs.extraFog>0;
   const color=weather==="sandstorm"?(night?"#99846b":"#cfb58b"):(night?"#8e9fb5":"#dce5e8");
   // Preserve a little distance haze, but use moving cloud density rather than a flat white veil.
    r.save();r.globalAlpha=dense*(fog?.12:.20);fill(r,color);r.restore();
    p.save();p.globalAlpha=dense*(fog?.045:.12);fill(p,color);p.restore();
    const signed=wind<0?-1:wind>0?1:e.windDirection==="left"?-1:1;
    const speed=Math.abs(storm?motion.storm:motion.fog)*signed*vs.drift;
    cloudField(r,color,0,W,H,driftTime,speed*.68,dense*(fog?.88:.70),storm?1.4:1);
    cloudField(p,color,1,W,H,driftTime,speed*1.25,dense*(fog?.75:.52),storm?1.4:1);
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
     const dx=motion.particle*(rain?270:240)*(.65+rand(i+82)*.5)*ws.speed;
     const x=mod(rand(i+9)*(W+60)+t*dx+(!rain?Math.sin(t*2+i)*5:0),W+60)-30;
     const y=mod(rand(i+20)*(H+60)+t*dy,H+60)-30;
     if(rain){const length=(5+rand(i+50)*6)*(fast?1.25:1)*s;ctx.moveTo(x,y);ctx.lineTo(x+dx/dy*length,y+length)}
     else {const radius=(.45+rand(i+2)*1.1)*s;ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,Math.PI*2)}
    }
    if(rain)ctx.stroke();else ctx.fill();ctx.globalAlpha=1;
   }
   if(rain){const count=Math.min(24,Math.round(ws.amount/35));p.strokeStyle="#d6ecff";p.lineWidth=.5*ws.size;for(let i=0;i<count;i++){const age=mod(t*3+rand(i+40),1);p.globalAlpha=(1-age)*a*.28;p.beginPath();p.ellipse(rand(i+60)*W,H*(.67+.29*rand(i+30)),(1+age*3)*ws.size,(.5+age)*ws.size,0,0,Math.PI*2);p.stroke()}p.globalAlpha=1}
  }
  for(const [config,isFront] of [[e.fire,false],[e.fireFront,true]]){
   const state=fireLayerState(config),sites=state.siteStrength>0?fireSites({...config,intensity:state.siteStrength*100},isFront):[],ctx=isFront?p:r;
   // Smoke and fire are drawn on the same depth layer. Lighting is shared.
   for(const s of sites){
    const {x,y,height,width,phase,seed}=s,fire=state.flame;
    const h=height*(.88+.10*Math.sin(t*5.3+phase)+.06*Math.sin(t*11.7+phase));
    const flicker=.85+.10*Math.sin(t*6.7+phase)+.05*Math.sin(t*13.1+phase);
    for(let i=0;state.smoke>0&&i<Math.max(3,Math.ceil(15/sites.length));i++){
     const z=seed+i*17,age=mod(t*(.11+rand(z)*.07)+rand(z+1),1);
     const xx=x+(rand(z+2)-.5)*width*.48+wind*age*age*100+Math.sin(age*5+i)*12;
     const yy=y-(fire>0?h*.36:0)-age*(95+h*.65),rx=12+age*38+width*.055,ry=10+age*28;
     const opacity=state.smoke*Math.sin(age*Math.PI)*.32;
     haze(ctx,xx,yy,rx,ry,night?"#22232b":"#393334",opacity);
     haze(ctx,xx-rx*.25,yy+ry*.20,rx*.63,ry*.66,night?"#4e4140":"#5f5150",opacity*.56);
    }
    if(fire<=0)continue;
    haze(ctx,x,y-h*.20,width*.65+12,h*.78,"#f65a13",fire*.34*flicker);
    const texture=flameTexture(s.variant,idle?Math.floor(t*4)/4:t,wind);
    if(texture){ctx.save();ctx.globalAlpha=Math.min(1,fire*1.5);ctx.imageSmoothingEnabled=true;ctx.drawImage(texture,x-width/2,y-h,width,h);ctx.restore()}
    for(let i=0;i<Math.ceil(fire*72/sites.length);i++){
     const z=seed+400+i*19,age=mod(t*(.27+rand(z)*.48)+rand(z+1),1);
     const xx=x+(rand(z+2)-.5)*width*.55+age*wind*135+Math.sin(age*7+i)*10;
     const yy=y-h*.26-age*(55+h*.85),size=(.55+rand(z+3)*1.15)*(1-age*.6)*(isFront?1.3:1);
     const alpha=fire*Math.sin(Math.PI*Math.min(1,age*2.3))*.85;
     ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=i%3===0?"#fff1b2":"#ff8c38";ctx.beginPath();ctx.ellipse(xx,yy,size,size*.62,wind*.3,0,Math.PI*2);ctx.fill();ctx.restore();
     if(i%9===0)haze(ctx,xx,yy,3+size,3+size,"#ff7827",alpha*.4);
    }
    haze(l,x,y,width*.9+40,h*1.15,"#ff6c20",fire*(night?.25:.16)*flicker);
   }
  }
  const atmosphere=fireAtmosphere(e,night),es=emberState(e);
  if(atmosphere.tint>0){
   // Warm reflected light across the entire scene, strongest near the bottom.
   const strength=atmosphere.tint*(.96+.04*Math.sin(t*3.7));
   fill(p,"rgba(178,43,18,"+strength*.62+")");
   const glow=p.createLinearGradient(0,H,0,0);
   glow.addColorStop(0,"rgba(255,99,35,"+strength+")");glow.addColorStop(.65,"rgba(217,57,26,"+strength*.36+")");glow.addColorStop(1,"rgba(178,43,18,0)");
   p.fillStyle=glow;p.fillRect(0,0,W,H);
  }
  // General color grading is independent of fire and can be used for dusk, dawn, cold light, etc.
  if(e.lightStrength>0){
   p.save();p.globalAlpha=e.lightStrength/100*.5;
   if(e.lightMode==="gradient"){
    const points={top:[0,0,0,H],bottom:[0,H,0,0],left:[0,0,W,0],right:[W,0,0,0],diagonal:[0,0,W,H]}[e.lightDirection]??[0,0,0,H];
    const g=p.createLinearGradient(...points);g.addColorStop(0,e.lightColor);g.addColorStop(1,e.lightColor2??"#ffbe72");p.fillStyle=g;p.fillRect(0,0,W,H);
   }else fill(p,e.lightColor);
   p.restore();
  }
  // Fine ambient sparks start below the screen and rise with the wind, even away from fire origins.
  if(atmosphere.embers>0){
   for(let i=0;i<atmosphere.embers;i++){
    const ember=emberAt(i,t,es.wind,es.rise,es.size,es.waver),ctx=i%3===0?r:p,scale=i%3===0?.65:1;
    ctx.globalAlpha=ember.alpha*atmosphere.strength;ctx.fillStyle=i%4===0?"#fff0a5":i%2?"#ff9c40":"#ff6530";
    ctx.beginPath();ctx.ellipse(ember.x,ember.y,ember.size*scale,ember.size*scale*(.8+Math.min(.7,Math.abs(es.wind)*.3)),es.wind*.4,0,Math.PI*2);ctx.fill();
    if(i%11===0){const alpha=ctx.globalAlpha;ctx.globalAlpha=1;haze(ctx,ember.x,ember.y,2.6,2.6,"#ff8c32",alpha*.35)}
   }
   r.globalAlpha=1;p.globalAlpha=1;
  }
  if(e.brightness<100)fill(l,"rgba(0,0,0,"+((100-e.brightness)/100)+")");
  if(e.brightness>100)fill(l,"rgba(255,255,255,"+((e.brightness-100)/100*.5)+")");
  const flash=lightningFlash(e,t,reduced);if(flash>0)fill(p,"rgba(226,239,255,"+flash+")");
 }
 return {draw};
}
const api={create,hasLayers,skyState,weatherState,visibilityState,lightningFlash,thunderCues,thunderSamples,rumbleSamples,createThunderAudio,fireField,fireSites,fireAtmosphere,fireLayerState,emberAt,emberState,backgroundGrade,ambientWeatherShade,rainSamples,windSamples,windAudioState,windMotionState};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaBattleEnvironment=api;
})(typeof globalThis!=="undefined"?globalThis:this);
