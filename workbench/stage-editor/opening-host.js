/* Adopted candidate for the existing opening choreography. Legacy title-preview is retained as reference. */
(function(root){"use strict";
// Strip only GIF loop application blocks before the first frame. Keep frame delays and the master intact.
function singlePass(bytes){
 const ascii=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
 if(bytes.length<13||ascii(0,3)!=="GIF")throw Error("進軍GIFの形式が不正です");
 let i=13+((bytes[10]&128)?3*(2<<(bytes[10]&7)):0),start=0;
 const parts=[];
 while(bytes[i]===0x21){
  const offset=i,app=bytes[i+1]===255&&bytes[i+2]===11&&["NETSCAPE2.0","ANIMEXTS1.0"].includes(ascii(i+3,11));
  i+=2;while(bytes[i])i+=1+bytes[i];i++;
  if(app){parts.push(bytes.subarray(start,offset));start=i}
 }
 parts.push(bytes.subarray(start));
 return new Blob(parts,{type:"image/gif"})
}
function create({mount,baseUrl,onMusic=()=>{},onStatus=()=>{},logoPath=null,logoHoldMs=1800}){
 let job=null;
 function interrupt(reason){if(job){job.finished=true;job.resolve(reason)}}
 async function play({swordOnly=false,faceTiming=null,project=null}={}){
  if(job)throw Error("オープニング再生中");
  let resolve;const stop=new Promise(r=>resolve=r),j={finished:false,resolve};job=j;
  const host=document.createElement("div");host.className="openingHost";host.innerHTML='<div id="openingMv" class="show"><div id="openingMvFaceReveal"><img id="openingMvImage" alt=""></div><img id="openingMvImageNext" alt=""><div id="openingMvBlackCurtain"></div><div id="openingMvPageEdge"></div><div id="swordImpactFlash"></div></div>';mount.replaceChildren(host);
  const mv=host.querySelector("#openingMv"),img=host.querySelector("#openingMvImage"),imgNext=host.querySelector("#openingMvImageNext"),blackCurtain=host.querySelector("#openingMvBlackCurtain");
  const scenes=project??root.ValdiaOpeningScenes,swordScene=faceTiming?{...scenes.swordClash,faceZoom:faceTiming}:scenes.swordClash,frameUrls=swordScene.frames.map(p=>new URL(p,baseUrl).href);
  let finished=false;const cancelled=()=>finished||j.finished;
  const wait=ms=>new Promise(r=>{const t=setTimeout(r,Math.max(0,ms));stop.then(()=>{clearTimeout(t);r()})});
  const load=async(src,target=img)=>{await Promise.race([new Promise((ok,no)=>{let settled=false;const timer=setTimeout(()=>done(Error("オープニング画像読込タイムアウト")),10000);function done(e){if(settled)return;settled=true;clearTimeout(timer);target.onload=target.onerror=null;e?no(e):ok()}target.onload=()=>done();target.onerror=()=>done(Error("オープニング画像読込失敗"));target.src=src;if(target.complete&&target.naturalWidth)done();stop.then(()=>done())}),stop]);};
   const playSwordClashIntro=async()=>{
  let faceImage=null,duelLayer=null;
  try{
   const faceDuelUrl=new URL(swordScene.faceDuelImage,baseUrl).href;
   faceImage=document.createElement('img');
   faceImage.alt='';
   await new Promise((resolve,reject)=>{
    let settled=false;
    const timer=setTimeout(()=>{if(settled)return;settled=true;cleanup();reject(new Error('顔アップ画像の読み込みタイムアウト'));},10000);
    const cleanup=()=>{clearTimeout(timer);faceImage.removeEventListener('load',onLoad);faceImage.removeEventListener('error',onError);};
    const onLoad=()=>{if(settled)return;settled=true;cleanup();if(faceImage.naturalWidth>0)resolve();else reject(new Error('顔アップ画像の幅が0です'));};
    const onError=()=>{if(settled)return;settled=true;cleanup();reject(new Error('顔アップ画像を読み込めません'));};
    faceImage.addEventListener('load',onLoad);faceImage.addEventListener('error',onError);
    stop.then(()=>{if(!settled){settled=true;cleanup();resolve()}});
    faceImage.src=faceDuelUrl;
    if(faceImage.complete){if(faceImage.naturalWidth>0)onLoad();else onError();}
   });
   if(cancelled())return;
   img.style.opacity='0';imgNext.style.opacity='0';
   duelLayer=document.createElement('div');duelLayer.className='faceDuelLayer';
   const left=document.createElement('div');left.className='faceDuelPanel left';
   const right=document.createElement('div');right.className='faceDuelPanel right';
   const leftImage=faceImage.cloneNode(false);leftImage.src=faceImage.src;
   const rightImage=faceImage.cloneNode(false);rightImage.src=faceImage.src;
   const leftCurtain=document.createElement('div');leftCurtain.className='faceDuelCurtain left';
   const rightCurtain=document.createElement('div');rightCurtain.className='faceDuelCurtain right';
   const peelDuration=Math.max(0,Number(swordScene.faceZoom.peelMs)||1100);
   leftCurtain.style.setProperty('--peel-duration',peelDuration+'ms');
   rightCurtain.style.setProperty('--peel-duration',peelDuration+'ms');
   left.append(leftImage);right.append(rightImage);
   duelLayer.append(left,right,leftCurtain,rightCurtain);mv.appendChild(duelLayer);
   // 左右の紙幕は元画像の斜め境界を共通ヒンジにし、左→間→右の順にめくる。
   mv.classList.remove("fadeBlack");
   leftCurtain.classList.add('open');
   await wait(swordScene.faceZoom.peelMs);
   if(cancelled())return;
   // めくり完了後は左の紙幕をDOMから取り除き、顔の上に残さない。
   leftCurtain.remove();
   await wait(swordScene.faceZoom.betweenPeelMs);
   if(cancelled())return;
   rightCurtain.classList.add('open');
   await wait(swordScene.faceZoom.peelMs);
   if(cancelled())return;
   // めくり完了後は右の紙幕もDOMから取り除く。
   rightCurtain.remove();
   // 両者の顔が見えた状態で間を取る。
   await wait(swordScene.faceZoom.displayMs);
   if(cancelled())return;
  }catch(error){
   if(!cancelled())throw error;
  }finally{
   if(duelLayer)duelLayer.remove();
  }
  if(cancelled())return;
  img.style.transition='none';img.style.transform='none';img.style.opacity='1';
  imgNext.style.transition='none';imgNext.style.transform='none';imgNext.style.opacity='0';
  try{
   const flash=mv.querySelector('#swordImpactFlash');
   await root.ValdiaMvPlayer.playFrameSequence({
    images:[img,imgNext],urls:frameUrls,order:swordScene.order,
    holdMs:swordScene.holdMs,finalHoldMs:swordScene.finalHoldMs,
    finalFlashDelayMs:swordScene.finalFlashDelayMs,
    onFinalFrame:()=>{
     if(!flash)return;
     flash.style.animation='none';
     void flash.offsetWidth;
     flash.style.animation='swordImpactFlash 130ms ease-out';
    },
    transitionMs:swordScene.transitionMs,isCancelled:cancelled,
    extraHoldAfterIndex:swordScene.extraHoldAfterIndex,extraHoldMs:swordScene.extraHoldMs
   });
   if(!cancelled()&&!swordOnly){
    await root.ValdiaArcherVolley.play({
     image:img,imageNext:imgNext,mv,timing:project?.archerVolley,
     basePath:new URL('opening-mv/03_archer_volley/',baseUrl).href,
     isCancelled:cancelled
    });
   }
   
  }catch(sequenceError){
   if(!cancelled())throw sequenceError;
  }
 };

  const showLogo=async()=>{
   if(!logoPath||cancelled())return;
   const layer=document.createElement("div"),logo=document.createElement("img");logo.alt="興亡のヴァルディア";
   Object.assign(layer.style,{position:"absolute",inset:"0",zIndex:"40",background:"#000",opacity:"0",transition:"opacity 300ms ease"});
   Object.assign(logo.style,{filter:"none",opacity:"1",objectFit:"contain"});
   layer.appendChild(logo);mv.appendChild(layer);
   await load(new URL(logoPath,baseUrl).href,logo);if(cancelled())return;
   void layer.offsetWidth;layer.style.opacity="1";await wait(project?.logoHoldMs??logoHoldMs);if(cancelled())return;
   layer.style.opacity="0";await wait(300);
  };
  const controller=new AbortController();
  let marchUrl;
  const sequence=async()=>{
   onStatus("オープニング");
   blackCurtain.style.clipPath="inset(100% 0 0 0)";
   img.style.transition="none";img.style.transform="none";imgNext.style.opacity="0";
   if(!swordOnly){
    const march=scenes.marching;
    img.style.opacity="1";
    const prepare=async()=>{
     const res=await fetch(new URL(march.animation,baseUrl),{signal:controller.signal});
     if(!res.ok)throw Error("進軍画像の読み込み失敗");
     return singlePass(new Uint8Array(await res.arrayBuffer()))
    };
    const [blob]=await Promise.all([prepare(),load(new URL(march.footHold,baseUrl).href).then(()=>wait(march.footHoldMs))]);
    if(cancelled())return;
    marchUrl=URL.createObjectURL(blob);
    await load(marchUrl);if(cancelled())return;
    onMusic("opening");await wait(march.animationToNextMs);if(cancelled())return;
    mv.style.animationDuration=march.fadeMs+"ms";
    mv.classList.add("fadeBlack");await wait(march.fadeMs);if(cancelled())return;
   }
   // Keep the first full-body frame invisible through the entire face preload.
   img.style.opacity="0";
   await load(frameUrls[0]);if(cancelled())return;
   await playSwordClashIntro();
   if(!cancelled()&&!swordOnly)await showLogo();
   return "completed"
  };
  try{return await Promise.race([sequence(),stop])}finally{finished=true;j.finished=true;controller.abort();if(marchUrl)URL.revokeObjectURL(marchUrl);onMusic(null);host.remove();if(job===j)job=null}
 }
 return {play,skip:()=>interrupt("skipped"),abort:()=>interrupt("aborted")}
}
const api={create,singlePass};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaOpeningHost=api
})(typeof globalThis!=="undefined"?globalThis:this);
