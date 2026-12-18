/* MV03 Archer Volley — one-shot cinematic sequence for the in-game opening. */
(function(global){
 "use strict";
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const cancelled=o=>o.isCancelled&&o.isCancelled();
 const load=(url)=>new Promise((resolve,reject)=>{
  const im=new Image(); im.onload=()=>resolve(im); im.onerror=()=>reject(new Error("MV03画像読み込み失敗: "+url)); im.src=url;
 });
 const animate=(el,keyframes,options)=>new Promise(resolve=>{
  const a=el.animate(keyframes,options); a.onfinish=()=>resolve(); a.oncancel=()=>resolve();
 });
 function makeEffects(mv){
  let layer=mv.querySelector("#archerVolleyEffects");
  if(!layer){layer=document.createElement("div");layer.id="archerVolleyEffects";Object.assign(layer.style,{position:"absolute",inset:"0",zIndex:"15",overflow:"hidden",pointerEvents:"none",opacity:"0",transition:"opacity 1.2s ease"});mv.appendChild(layer);}
  layer.replaceChildren();return layer;
 }
 function addRain(layer,count){
  const colors=["#ffd27a","#ffad45","#ffe19a","#ff8a35","#fff0bd"];
  for(let i=0;i<count;i++){
   const p=document.createElement("i"),sway=()=>((Math.random()*2-1)*34).toFixed(1)+"px";
   const color=colors[Math.floor(Math.random()*colors.length)];
   Object.assign(p.style,{position:"absolute",top:"-3vh",left:(Math.random()*100)+"%",width:(.2+Math.random()*.25)+"px",height:(.2+Math.random()*.25)+"px",borderRadius:"50%",background:color,color,opacity:(.72+Math.random()*.28),filter:"brightness(1.8)",boxShadow:"0 0 1.5px .5px currentColor,0 0 3.5px .8px currentColor,0 0 6px 1px currentColor",animation:"avEmberFloat "+(9+Math.random()*8)+"s linear "+(-Math.random()*12)+"s infinite,avEmberFlicker "+(.55+Math.random()*1.25)+"s ease-in-out infinite"});
   for(let n=1;n<=7;n++)p.style.setProperty("--sway"+n,sway());
   layer.appendChild(p);
  }
 }
 function addRise(layer,count){
  const zones=[
   {x:12,y:60},{x:22,y:58},{x:32,y:63},
   {x:42,y:60},{x:52,y:62},{x:62,y:60},
   {x:72,y:62},{x:82,y:59},{x:92,y:61}
  ];
  const colors=["#ffd27a","#ffad45","#ffe19a","#ff8a35","#fff0bd"];
  for(let i=0;i<count;i++){
   const p=document.createElement("i"),z=zones[Math.floor(Math.random()*zones.length)];
   const color=colors[Math.floor(Math.random()*colors.length)],life=500+Math.random()*5500,duration=16.5+Math.random()*1.5;
   Object.assign(p.style,{position:"absolute",left:(z.x+(Math.random()*11-5.5))+"%",top:(z.y+(Math.random()*2.4-1.2))+"%",width:(.2+Math.random()*.25)+"px",height:(.2+Math.random()*.25)+"px",borderRadius:"50%",background:color,color,opacity:".75",filter:"brightness(1.8)",boxShadow:"0 0 1.5px .5px currentColor,0 0 3.5px .8px currentColor",animation:"avEmberRise "+duration+"s linear both,avEmberFlickerRise "+duration+"s ease-in-out both"});
   for(let n=1;n<=7;n++)p.style.setProperty("--sway"+n,((Math.random()*2-1)*34)+"px");
   setTimeout(()=>{
    if(!p.isConnected)return;
    layer.appendChild(p);
    setTimeout(()=>{if(p.isConnected){p.style.transition="opacity .7s";p.style.opacity="0";setTimeout(()=>p.remove(),720);}},life);
   },i*25);
  }
 }
 function addStyles(){
  if(document.getElementById("archerVolleyStyle"))return;
  const st=document.createElement("style");st.id="archerVolleyStyle";st.textContent=`
  @keyframes avEmberFloat{0%{transform:translate3d(0,-5vh,0)}12%{transform:translate3d(var(--sway1),8vh,0)}25%{transform:translate3d(var(--sway2),22vh,0)}39%{transform:translate3d(var(--sway3),38vh,0)}53%{transform:translate3d(var(--sway4),54vh,0)}67%{transform:translate3d(var(--sway5),70vh,0)}82%{transform:translate3d(var(--sway6),88vh,0)}100%{transform:translate3d(var(--sway7),112vh,0)}}
  @keyframes avEmberRise{0%{transform:translate3d(0,0,0)}12%{transform:translate3d(var(--sway1),-8vh,0)}25%{transform:translate3d(var(--sway2),-18vh,0)}39%{transform:translate3d(var(--sway3),-30vh,0)}53%{transform:translate3d(var(--sway4),-43vh,0)}67%{transform:translate3d(var(--sway5),-56vh,0)}82%{transform:translate3d(var(--sway6),-68vh,0)}100%{transform:translate3d(var(--sway7),-80vh,0)}}
  @keyframes avEmberFlickerRise{0%{opacity:.2}18%{opacity:.78}38%{opacity:.42}61%{opacity:.9}82%{opacity:.5}100%{opacity:.68}}
  @keyframes avEmberFlicker{0%,100%{filter:brightness(1.15)}32%{filter:brightness(2.1)}58%{filter:brightness(1.35)}76%{filter:brightness(2.4)}}
  @keyframes avImpact{0%,11%,16%,42%,47%,73%,78%,100%{opacity:0}12%,14%{opacity:.72}43%,45%{opacity:.58}74%,76%{opacity:.66}}
  `;document.head.appendChild(st);
 }
 async function play(o){
  addStyles();
  const t=o.timing??{};
  const base=o.basePath,urls=["03_0001_master.png","03_0002.png","03_0003.png","03_0004.png"].map(x=>base+x);
  const [master,second,third,fourth]=await Promise.all(urls.map(load));
  if(cancelled(o))return;
  const {image,imgNext,mv}= {image:o.image,imgNext:o.imageNext,mv:o.mv};
  const layer=makeEffects(mv);
  const show=async(src,alt)=>{
   if(cancelled(o))return;
   image.style.transition="none";image.style.opacity="1";image.style.transform="none";image.style.transformOrigin="50% 50%";image.style.filter="none";imgNext.style.filter="none";
   imgNext.style.opacity="0";image.src=src;image.alt=alt;
   await new Promise(resolve=>{if(image.complete&&image.naturalWidth){resolve();return;}image.onload=()=>resolve();});
  };
  await show(urls[0],"弓兵の一斉射撃・マスター");
  await wait(t.firstHoldMs??2000);if(cancelled(o))return;
  await animate(image,[{transform:"translateY(0%) scale(1)"},{transform:"translateY(-55%) scale(3)"}],{duration:t.zoomInMs??3200,easing:"ease-in-out",fill:"forwards"});
  image.style.transform="translateY(-55%) scale(3)";
  await wait(t.zoomHoldMs??3000);if(cancelled(o))return;
  layer.replaceChildren();addRain(layer,t.frame2EmberCount??380);layer.style.opacity="1";
  await show(urls[1],"弓兵の一斉射撃・火矢");
  image.style.transform="translateY(-55%) scale(3)";
  await wait(t.zoomOutHoldMs??2000);if(cancelled(o))return;
  layer.style.opacity="1";
  await animate(image,[{transform:"translateY(-55%) scale(3)"},{transform:"translateY(0%) scale(1)"}],{duration:t.zoomOutMs??6000,easing:"ease-in",fill:"forwards"});
  image.style.transform="none";
  await wait(t.frame2HoldMs??4200);if(cancelled(o))return;
  layer.style.transition="none";layer.style.opacity="0";layer.replaceChildren();
  await show(urls[2],"弓兵の一斉射撃・夜の野営地");
  await wait(t.frame3HoldMs??3000);if(cancelled(o))return;
  await show(urls[3],"弓兵の一斉射撃・火矢が降り注ぐ野営地");
  const flash=document.createElement("div");Object.assign(flash.style,{position:"absolute",inset:"0",zIndex:"16",background:"rgba(255,232,190,.42)",opacity:"0",pointerEvents:"none",animation:"avImpact 3s linear both"});mv.appendChild(flash);
  layer.replaceChildren();layer.style.transition="opacity .65s ease";layer.style.opacity="0";
  await wait(t.frame4EmberDelayMs??1300);if(cancelled(o))return;
  addRise(layer,t.frame4EmberCount??70);
  layer.style.opacity="1";
  await wait(t.emberHoldMs??2500);if(cancelled(o))return;
  flash.remove();
  image.style.transform="none";image.style.transformOrigin="0 0";imgNext.style.opacity="0";
 }
 global.ValdiaArcherVolley=Object.freeze({play});
})(window);
