/* VALDIA reusable MV playback engine.
 * Scene assets and timings live in opening-mv/scenes.js.
 * The caller owns story transitions, audio synchronization and scene-specific camera choreography.
 */
(function(global){
 "use strict";
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,Math.max(0,ms)));
 const cameraTransform=(xPercent,yPercent,scale)=>"translate("+(50-xPercent*scale)+"%,"+(50-yPercent*scale)+"%) scale("+scale+")";
 function preload(url){
  return new Promise((resolve,reject)=>{
   const image=new Image();
   image.onload=()=>resolve(url);
   image.onerror=()=>reject(new Error("画像読み込み失敗: "+url));
   image.src=url;
  });
 }
 function loadInto(target,src){
  return new Promise((resolve,reject)=>{
   let settled=false;
   const done=()=>{if(settled)return;settled=true;target.onload=null;target.onerror=null;resolve();};
   const fail=()=>{if(settled)return;settled=true;target.onload=null;target.onerror=null;reject(new Error("画像読み込み失敗: "+src));};
   target.onload=done;target.onerror=fail;target.src=src;
   if(target.complete&&target.naturalWidth>0)done();
  });
 }
 async function playFrameSequence(options){
  const images=options.images||[],urls=options.urls||[],order=options.order||urls.map((_,i)=>i+1);
  const isCancelled=options.isCancelled||(()=>false);
  if(images.length!==2)throw new Error("フレーム再生には画像レイヤーが2枚必要です");
  if(!urls.length||!order.length)throw new Error("フレームURLまたは再生順が空です");
  await Promise.all(urls.map(preload));
  if(isCancelled())return null;
  let active=images[0];
  for(let i=0;i<order.length;i++){
   if(isCancelled())return null;
   const frameNumber=order[i];
   if(!Number.isInteger(frameNumber)||frameNumber<1||frameNumber>urls.length)throw new Error("再生順のフレーム番号が不正です: "+frameNumber);
   if(i>0){
    const outgoing=active,incoming=outgoing===images[0]?images[1]:images[0];
    incoming.style.transition="none";incoming.style.transform="none";incoming.style.opacity="0";
    await loadInto(incoming,urls[frameNumber-1]);
    if(isCancelled())return null;
    incoming.style.transition="opacity "+options.transitionMs+"ms linear";
    outgoing.style.transition="opacity "+options.transitionMs+"ms linear";
    requestAnimationFrame(()=>{if(!isCancelled()){incoming.style.opacity="1";outgoing.style.opacity="0";}});
    await wait(options.transitionMs);
    if(isCancelled())return null;
    outgoing.removeAttribute("src");outgoing.style.transition="none";outgoing.style.transform="none";
    active=incoming;
    if(options.onActiveImage)options.onActiveImage(active);
   }else if(!active.getAttribute("src")){
    await loadInto(active,urls[frameNumber-1]);
   }
   if(i===order.length-1&&typeof options.onFinalFrame==="function"){
    const flashDelay=Math.max(0,Math.min(options.finalHoldMs||0,options.finalFlashDelayMs||0));
    if(flashDelay)await wait(flashDelay);
    if(isCancelled())return null;
    options.onFinalFrame();
    await wait(Math.max(0,(options.finalHoldMs||0)-flashDelay));
   }else{
    await wait(i===order.length-1?options.finalHoldMs:options.holdMs);
    if(i===options.extraHoldAfterIndex&&options.extraHoldMs){
     await wait(options.extraHoldMs);
     if(isCancelled())return null;
    }
   }
  }
  return active;
 }
 global.ValdiaMvPlayer=Object.freeze({wait,cameraTransform,preload,loadInto,playFrameSequence});
})(window);
