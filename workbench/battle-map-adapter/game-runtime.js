/* 作業中／未採用／公開機能から未接続。実ゲーム用の戦闘演出表示。 */
(function(root){
"use strict";
const $=id=>document.getElementById(id),E=root.ValdiaBattleMotion.create(),M=root.ValdiaMotionModel,S=root.ValdiaMotionStorage,A=root.ValdiaBattleMotionAssets;
let running=null,local=M.empty(),shared=M.empty(),catalog=null,loading=false;
const Composer=root.ValdiaBattleComposer;let media=Composer?.create(),mediaLoading=false;
async function loadMedia(){if(!Composer||mediaLoading)return;mediaLoading=true;$("qaMedia").disabled=true;try{const next=await Composer.load(root.fetch.bind(root),new URL(document.documentElement?.dataset.battleMediaIndex||"assets/battle-library/index.json",document.baseURI).href);media=next;$("qaMediaStatus").textContent="共有戦闘素材 "+media.count+"件"}catch(e){$("qaMediaStatus").textContent="素材取得失敗・仮表示を継続"}finally{mediaLoading=false;$("qaMedia").disabled=false}}

const assets=A.create({read:id=>A.readLocal(root.indexedDB,id),makeURL:b=>URL.createObjectURL(b),revokeURL:u=>URL.revokeObjectURL(u),notify:()=>{if(running)running.draw()}});
function note(s){$("qaNote").textContent=String(s)}
function enabled(){return $("qaEnabled").checked}
function provisionalArt(c,side,kind){try{const u=c.scene.units[side];return root.ValdiaDialoguePlaceholders?.previewUrl(c.scene.motion?.sides?.[side]?.character||"",u.name,u.weapon,side,kind)||""}catch(_){return ""}}
function setImage(img,src,dummy){
 if(img.dataset.src===src)return;
 img.dataset.src=src;img.hidden=true;dummy.hidden=false;
 if(!src){img.removeAttribute("src");return}
 img.onload=()=>{if(img.dataset.src!==src)return;img.hidden=false;dummy.hidden=true};
 img.onerror=()=>{if(img.dataset.src!==src)return;img.hidden=true;dummy.hidden=false};img.src=src
}
function loadLocal(){try{const raw=root.localStorage.getItem("valdia-character-motion-library-v1");local=raw?M.normalize(JSON.parse(raw)):M.empty();E.setLibraries(local,shared);note("端末モーション "+local.motions.length+"件")}catch(e){note("端末読込失敗："+e.message)}}
async function loadShared(){if(loading||running)return;loading=true;$("qaShared").disabled=true;try{catalog=await S.fetchCatalog(root.fetch.bind(root));shared=S.asLibrary(catalog.shared,catalog.images);E.setLibraries(local,shared);assets.setIndex(catalog.images);note("共有モーション "+shared.motions.length+"件")}catch(e){note("共有読込失敗："+e.message)}finally{loading=false;$("qaShared").disabled=false}}
const Speech=root.ValdiaBattleMotion;
const Portraits=root.ValdiaSpeechPortraits,PortraitFX=root.ValdiaPortraitFX;
let sharedSpeech=Speech.emptySpeech(),faces=[],sharedLayers=[],localFaces=[],localLayers=[],speechSeed=0;
let localLoad=null;
function refreshLocalFaces(){
 if(!Portraits||!root.indexedDB||running)return Promise.resolve();
 if(localLoad)return localLoad;
 localLoad=Promise.allSettled([Portraits.createStore(root.indexedDB).list(),Portraits.createOverlayStore(root.indexedDB).list()]).then(([f,l])=>{
  if(running)return;
  for(const [result,old,slots,assign] of [[f,localFaces,Portraits.expressions,v=>localFaces=v],[l,localLayers,Portraits.overlaySlots,v=>localLayers=v]]){
   if(result.status!=="fulfilled")continue;
   const next=[];for(const row of result.value){if(!row||typeof row.character!=="string"||!slots.includes(row.expression)||!(row.blob instanceof Blob))continue;try{next.push({...row,localURL:URL.createObjectURL(row.blob)})}catch(_){}}
   for(const row of old)URL.revokeObjectURL(row.localURL);assign(next);
  }
 }).finally(()=>{localLoad=null});return localLoad;
}
root.addEventListener("focus",()=>refreshLocalFaces().catch(()=>{}));
root.addEventListener("pagehide",()=>{if(!running){for(const row of [...localFaces,...localLayers])URL.revokeObjectURL(row.localURL);localFaces=[];localLayers=[]}});
async function loadSpeech(){
 const read=async path=>{const res=await root.fetch(S.base+path,{cache:"no-store"});if(!res.ok)throw Error("HTTP "+res.status);return res.json()};
 await Promise.allSettled([
  read("tools/battle-presentation-editor/speech-library.json").then(v=>{sharedSpeech=Speech.normalizeSpeech(v)}),
  read(S.imagePath).then(v=>{faces=Speech.faceIndex(v);if(Portraits)sharedLayers=Portraits.sharedIndex(v,"face_overlay")}),refreshLocalFaces()
 ]);
}
function speechFor(event){
 let localSpeech=Speech.emptySpeech();
 try{const raw=root.localStorage.getItem(Speech.speechStorageKey);if(raw)localSpeech=Speech.normalizeSpeech(JSON.parse(raw))}catch(_){}
 const profiles=Speech.speechProfiles(sharedSpeech,localSpeech);
 const list=Array.isArray(event)?event:[event],seed=speechSeed++;
 const result=list.map((e,i)=>{
  try{
   const d=Speech.selectSpeech(e,profiles,seed+i,[...localFaces,...faces],S.base),transientPortraits={};
   // Legacy manual paths in the speech library are relative to the battle editor.
   for(const [phase,line] of Object.entries(d)){
    if(e.dialogue?.[phase])continue;
    if(line.portrait?.startsWith("blob:")){transientPortraits[phase]=line.portrait;line.portrait=""}
    else if(line.portrait&&!/^https:\/\//i.test(line.portrait))line.portrait=new URL(line.portrait,S.base+"tools/battle-editor-v04/").href;
   }
   return {...e,dialogue:{...d,...e.dialogue},transientPortraits};
  }catch(_){return e}
 });
 return Array.isArray(event)?result:result[0];
}
loadSpeech().catch(()=>{});

function sound(cue){
 if(!cue.sound||!(root.ValdiaAudio?.canPlaySe?.()??root.ValdiaAudio?.getSeEnabled(true)))return;
 // 正式SE参照が設定された場合のみ再生。BGMと設定値は変更しない。
 try{const owner=running;if(!owner)return;const audio=root.ValdiaAudio,a=new Audio();const url=new URL(cue.sound,document.baseURI);const managed=url.origin===new URL(document.baseURI).origin||url.hostname==="raw.githubusercontent.com"||url.protocol==="data:"||url.protocol==="blob:";if(url.hostname==="raw.githubusercontent.com")a.crossOrigin="anonymous";a.src=cue.sound;a.volume=.5;audio.registerAudio?.(a,"se",{managedVolume:true,volume:.5,webAudio:managed,preload:"none"});owner.sounds.add(a);const release=()=>{owner.sounds.delete(a);audio.unregisterAudio?.(a)};a.onended=a.onerror=release;a.play().catch(release)}catch(_){}
}
function play(scene,h,confirmedEvents=[]){
 if(running)throw Error("演出はすでに表示中");
 if($("qaFail").checked){$("qaFail").checked=false;throw Error("試験用演出失敗")}
 const c=E.compile(scene),plan=media?.compile(c),soundCursor=plan?media.soundCursor(plan):null,composition=media,overlay=$("qaOverlay"),prior=document.activeElement,game=$("test");
 let t=0,last=null,raf=0,live=true;
 const imageCache=new Map(),fxNodes=new Map(),portraitCanvas=PortraitFX?$("qaSpeechFaceFx"):null;
 function portraitLayers(character){
  const result={};for(const row of [...sharedLayers,...localLayers]){
   if(row.character!==character)continue;
   const url=row.localURL||S.base+row.path.split("/").map(encodeURIComponent).join("/"),image=obtain(url);
   if(image?.ready)result[row.expression]=image.img;
  }return result;
 }
 function drawPortrait(line){
  if(!portraitCanvas)return;
  const segment=c.segments.find(v=>t>=v.start&&t<v.end),event=segment&&confirmedEvents[segment.index];
  if(!line||!event){PortraitFX.paint(portraitCanvas,null,null,{},false);return}
  const unit=line.phase==="attack"?event.attacker:event.defender;
  try{PortraitFX.paint(portraitCanvas,$("qaSpeechPortrait"),PortraitFX.confirmed(event,line.phase,c.scene),portraitLayers(unit.characterId),false)}catch(e){portraitCanvas.hidden=true}
 }
 // Use the same procedural environment renderer as the battle editor.
 const envLayers=[],envRoot=$("qaWorld");let environmentRenderer=null,envLast=-1;
 if(root.ValdiaBattleEnvironment&&envRoot&&c.scene.environment){try{for(const z of [1,3,4]){const cv=document.createElement("canvas");cv.setAttribute("aria-hidden","true");cv.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:"+z;envRoot.append(cv);envLayers.push(cv)}environmentRenderer=root.ValdiaBattleEnvironment.create(...envLayers)}catch(e){for(const cv of envLayers)cv.remove();envLayers.length=0;console.warn("環境演出初期化失敗",e)}}
 const reduced=!!root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
 function obtain(url){if(!url)return null;if(imageCache.has(url))return imageCache.get(url);const a=new Image(),entry={img:a,ready:false};imageCache.set(url,entry);a.onload=()=>{entry.ready=true;if(live&&running===state)draw()};a.onerror=()=>{entry.ready=false};a.src=url;return entry}
 function drawMedia(f){if(!plan)return;const m=composition.frame(plan,f),l=f.layout;
  for(const side of ["ally","enemy","Common"]){const b=$("qaBg"+side);if(!b)continue;const item=side==="Common"?plan.backgrounds.common:l.chargeTransition?plan.backgrounds[side]:m.backgrounds[side],a=obtain(item?.url);
   b.style.backgroundImage=a?.ready?'url("'+item.url+'")':"";const moving=l.chargeTransition&&side===l.chargeActor&&l.chargeScroll>0,dir=side==="ally"?-1:1,flow=moving?l.chargeScrollTime*l.chargeScroll:0;
   b.style.backgroundSize=moving?"138% auto":"cover";b.style.backgroundPosition=moving?(50-dir*Math.min(48,flow*18))+"% center":"center";b.style.filter=scene.night&&item?.time==="night"?"none":"";
  }
 const seen=new Set();for(const e of m.effects){seen.add(e.id);let n=fxNodes.get(e.id);if(!n){n=document.createElement("img");n.alt="";$("qaMediaFx").append(n);fxNodes.set(e.id,n)}const a=obtain(e.url);n.hidden=!a?.ready;if(a?.ready&&n.src!==a.img.src)n.src=a.img.src;n.style.left=e.x*100+"%";n.style.top=e.y*100+"%";n.style.transform="translate(-50%,-50%) scaleX("+(e.mirror?-1:1)+")"}for(const [id,n] of fxNodes)if(!seen.has(id)){n.remove();fxNodes.delete(id)}
 }
 const previousInert=game.inert;const previousOverflow=document.body.style.overflow;
 function stop(){if(!live)return;live=false;cancelAnimationFrame(raf);for(const cv of envLayers)cv.remove();for(const a of state.sounds){try{a.pause()}catch(_){}root.ValdiaAudio?.unregisterAudio?.(a)}state.sounds.clear();running=null;assets.clear();for(const e of imageCache.values()){e.img.onload=null;e.img.onerror=null}imageCache.clear();for(const n of fxNodes.values())n.remove();fxNodes.clear();for(const side of ["ally","enemy","Common"]){const b=$("qaBg"+side);if(b){b.style.backgroundImage="";b.style.filter="";b.style.opacity="1";b.style.backgroundPosition="center";b.classList.remove("qaChargeFlow")}}$("qaSpeech").hidden=true;if(portraitCanvas)PortraitFX.paint(portraitCanvas,null,null,{},false);setImage($("qaSpeechPortrait"),"",$("qaSpeechDummy"));overlay.hidden=true;game.inert=previousInert;document.body.style.overflow=previousOverflow;for(const side of ["ally","enemy"])setImage($("qaArt"+side),"",$("qaDummy"+side));try{prior?.focus()}catch(_){}}
 function draw(){const f=E.evaluate(c,t);$("qaPhase").textContent=f.phase;const l=f.layout,split=l.split,commonBg=$("qaBgCommon");if(commonBg){commonBg.hidden=!l.chargeTransition;commonBg.dataset.terrain=scene.terrain}
  $("qaStage").classList.toggle("night",scene.night);$("qaWorld").style.transform="translateX("+f.camera.shake+"px) scale("+f.camera.zoom+")";
  for(const side of ["ally","enemy"]){const u=f.units[side],cfg=c.scene.units[side],b=$("qaBg"+side),node=$("qaActor"+side),img=$("qaArt"+side),dummy=$("qaDummy"+side),mf=u.motionFrame,src=assets.resolve(mf);
   b.hidden=l.chargeTransition?!(split||side===l.chargeActor):!split&&side==="enemy";b.dataset.terrain=split||l.chargeTransition?(scene.layout.sides[side].terrain==="inherit"?scene.terrain:scene.layout.sides[side].terrain):scene.terrain;b.style.clipPath=split||l.chargeTransition?l[side]:"none";b.style.opacity=l.chargeTransition?String(l.splitOpacity??1):"1";const moving=l.chargeTransition&&side===l.chargeActor&&l.chargeScroll>0,flow=moving?l.chargeScrollTime*l.chargeScroll:0,dir=side==="ally"?-1:1;b.classList.toggle("qaChargeFlow",moving);b.style.setProperty("--qaFlow",dir*flow*280+"px");$("qaName"+side).parentElement.style.opacity=l.chargeTransition&&side!==l.chargeActor?String(l.chargeTargetOpacity):"1";
   node.style.left=u.x*100+"%";node.style.top=u.y*100+"%";node.style.opacity=u.opacity;node.dataset.pose=u.pose;
   img.style.height=(cfg.heightCm/178*74)+"%";img.style.transform="translate("+(-(mf?.anchorX??.5)*100)+"%,"+(-(mf?.anchorY??.95)*100)+"%) scaleX("+(mf?.mirror?-1:1)+")";if(!src)img.style.transform="translate(-50%,-100%)";setImage(img,src||provisionalArt(c,side,"battle"),dummy);dummy.textContent=side==="ally"?"味方（仮）":"敵（仮）";
   $("qaPose"+side).textContent=u.pose;$("qaName"+side).textContent=cfg.name+"｜"+cfg.weapon;$("qaHp"+side).textContent="HP "+u.hp+"/"+cfg.maxHp;$("qaMeter"+side).style.width=u.hp/cfg.maxHp*100+"%";
  }
  const d=$("qaDivider");d.hidden=!split;d.style.opacity=String(l.splitOpacity??1);d.style.clipPath=f.layout.divider;d.style.background=c.scene.layout.color;
  const fx=$("qaFx");fx.hidden=!f.effect;if(f.effect){const p=f.effect;fx.style.left=p.x*100+"%";fx.style.top=p.y*100+"%";fx.style.opacity=p.opacity;fx.textContent=p.kind==="projectile"?"◆":p.kind==="miss"?"MISS":p.kind==="critical"?"必殺 "+p.damage:p.kind==="guard"?"GUARD "+p.damage:String(p.damage)}
  const line=E.dialogueAt(c,t);$("qaSpeech").hidden=!line;
  if(line){const segment=c.segments.find(v=>t>=v.start&&t<v.end),event=segment&&confirmedEvents[segment.index];$("qaSpeechName").textContent=line.name;$("qaSpeechText").textContent=line.text;setImage($("qaSpeechPortrait"),event?.transientPortraits?.[line.phase]||line.portrait||"",$("qaSpeechDummy"))}else setImage($("qaSpeechPortrait"),"",$("qaSpeechDummy"));
  drawPortrait(line);
  drawMedia(f);if(environmentRenderer&&Math.abs(t-envLast)>=1/30){try{environmentRenderer.draw(c.scene.environment,t,c.scene.night,reduced,t,false,null,c.scene.timeOfDay);envLast=t}catch(e){for(const cv of envLayers)cv.remove();environmentRenderer=null;console.warn("環境演出描画失敗",e)}}$("qaTime").textContent=t.toFixed(2)+" / "+c.duration.toFixed(2)+" 秒";
 }
 const state={stop,draw,handle:h,sounds:new Set()};running=state;
 if($("qaMediaSelection"))$("qaMediaSelection").textContent=plan?"背景 "+Object.values(plan.backgrounds).filter(Boolean).map(x=>x.id).filter((x,i,a)=>a.indexOf(x)===i).join(" / ")+" ｜ SE "+new Set(plan.events.filter(e=>e.sound).map(e=>e.sound)).size+"種 ｜ エフェクト "+new Set(plan.events.filter(e=>e.effectId).map(e=>e.effectId)).size+"種":"素材索引なし";
 try{game.inert=true;document.body.style.overflow="hidden";overlay.hidden=false;$("qaSkip").focus();for(const url of plan?.preload||[])obtain(url);draw();
 function tick(now){if(!live)return;try{const old=t;if(last!==null)t=Math.min(c.duration,t+Math.min(.25,Math.max(0,(now-last)/1000))*Number($("qaSpeed").value));last=now;if(soundCursor){for(const cue of soundCursor.advance(t))sound(cue)}else for(const cue of c.cues)if(cue.time>old&&cue.time<=t)sound(cue);draw();if(t>=c.duration){h.complete();return}raf=requestAnimationFrame(tick)}catch(e){note("描画失敗："+e.message);h.fail()}}
 raf=requestAnimationFrame(tick);return stop;
 }catch(e){stop();throw e}
}
$("qaSkip").onclick=()=>running?.handle.skip();$("qaShared").onclick=loadShared;$("qaLocal").onclick=()=>{if(!running)loadLocal()};
document.addEventListener("keydown",e=>{if(running&&e.key==="Escape"){e.preventDefault();e.stopPropagation();running.handle.skip()}},true);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&running)running.handle.skip()});
root.addEventListener("valdiaaudiochange",e=>{if(["se","master","policy"].includes(e.detail?.kind)&&!(root.ValdiaAudio?.canPlaySe?.()??root.ValdiaAudio?.getSeEnabled(true))&&running)for(const a of [...running.sounds]){a.pause();root.ValdiaAudio?.unregisterAudio?.(a);running.sounds.delete(a)}});
if(Composer&&$("qaMedia")){$("qaMedia").onclick=loadMedia;loadMedia()}
// Confirmed combat events are observational; never apply damage here.
function playConfirmed(event){
 if(!enabled()||document.hidden)return Promise.resolve("disabled");
 return new Promise(resolve=>{
  let stop=null,timer=null,finished=false;
  function finish(reason){if(finished)return;finished=true;clearTimeout(timer);try{stop?.()}finally{resolve(reason)}}
  try{
   const enriched=speechFor(event),scene=Array.isArray(enriched)?Speech.fromExchange(enriched):Speech.fromStrike(enriched);
   const duration=E.compile(scene).duration;
   stop=play(scene,{complete:()=>finish("complete"),skip:()=>finish("skip"),fail:()=>finish("failed")},Array.isArray(enriched)?enriched:[enriched]);
   if(finished)stop?.();else timer=setTimeout(()=>finish("timeout"),Math.ceil(duration*1000)+3000);
  }catch(e){note("演出失敗："+e.message);finish("failed")}
 });
}
root.ValdiaGamePresentation={play,playConfirmed,enabled,note,loadLocal,loadShared,loadMedia,loadSpeech};
})(window);
