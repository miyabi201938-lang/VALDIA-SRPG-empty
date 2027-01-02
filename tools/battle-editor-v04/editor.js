/* バトルエディタ v0.4。演出プレビューと詳細編集は同じシーンを共有する。 */
(function(){
"use strict";
const M=window.ValdiaMotionModel,S=window.ValdiaMotionStorage,A=window.ValdiaBattleMotionAssets,E=window.ValdiaBattleMotion?.create()||window.ValdiaBattlePresentation,$=id=>document.getElementById(id);
if(!E)throw Error("戦闘演出エンジンを読み込めません");
const Director=window.ValdiaDirectorData;
const FieldView=window.ValdiaFieldView;
const periodValue=view=>({day:"false",night:"true"})[FieldView.period(view)]??FieldView.period(view);
const Anime=window.ValdiaAnime,Cast=window.ValdiaOpponents,Track=window.ValdiaDialogueTrack;
let screening=null,liveScore=[],readings=[];
const sharedBase=location.protocol==="file:"?S.base:new URL("../../",document.baseURI).href;
const sharedURL=url=>url?.startsWith(S.base)?sharedBase+url.slice(S.base.length):url;
let cinema=null,tryout=null,loadingCatalog=false;
const Q=window.ValdiaQuickMotion,W=window.ValdiaWeaponMotion,R=window.ValdiaReactionFX,reactionAudio=R.createAudio();
const spriteSwap=window.ValdiaSpriteSwap.create(), P=window.ValdiaPreviewFramePack,previewPoses=[...new Set([...E.POSES,"move","critical","recover","sheathe"])];
const labels={move:"走行",recover:"構え直し",sheathe:"納刀",ally:"味方",enemy:"敵",hit:"命中",miss:"回避",guard:"防御",critical:"必殺",melee:"近接",ranged:"遠距離",magic:"魔法",idle:"待機",ready:"構え",attack:"攻撃",followup:"追撃",evade:"回避",defeat:"撃破"};
const timingLabels={windup:"構え",travel:"突撃／発射",impact:"命中・反応",recover:"復帰"};
const sideLabel=s=>labels[s]||s, poseLabel=p=>p==="hit"?"被弾":(labels[p]||p), $text=(id,t)=>{$(id).textContent=t};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const withHitStopDefaults=s=>({...s,hitStop:s.hitStop===undefined?{...E.hitStopDefaults}:s.hitStop,damageDisplayMs:s.damageDisplayMs===undefined?900:s.damageDisplayMs});
 let scene=Director.example(E),compiled=null,selected=0,t=0,playing=false,raf=0,lastStamp=0,poseMode=null;
let localBackground="",localSplit={ally:"",enemy:""},localPoses={ally:{},enemy:{}},localFrameMs={ally:{},enemy:{}},localMeta={ally:{},enemy:{}},audio=null;
const draftKey="valdia-battle-presentation-qa-draft-v04",autoDraftKey=draftKey+"-auto-v1";
const Draft=window.ValdiaDraftConsistency;const localBlobs=new Map();let draftReady=false,draftBusy=false,draftSerial=0,draftQueue=Promise.resolve(),draftDbPromise=null,draftBlocked=false,draftAssetVersion="none",committedAssetVersion=null,pendingDraftWrites=0;
const fittings=new WeakMap();
function localURL(blob){
 const url=URL.createObjectURL(blob);localBlobs.set(url,blob);
 if(!fittings.has(blob)&&window.ValdiaGear.possible(blob.size)){
   fittings.set(blob,null);
   blob.arrayBuffer().then(window.ValdiaGear.identify).then(mark=>{
     if(mark){fittings.set(blob,mark);refreshStill()}
   }).catch(()=>{ /* A local drawing can still play without the attachment. */ });
 }
 return url;
}
function releaseURL(url){if(!url)return;localBlobs.delete(url);URL.revokeObjectURL(url)}
function assetVersion(){draftAssetVersion=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)}
function draftImages(){return {background:localBlobs.get(localBackground)||null,split:Object.fromEntries(E.SIDES.map(side=>[side,localBlobs.get(localSplit[side])||null])),poses:Object.fromEntries(E.SIDES.map(side=>[side,Object.fromEntries(Object.entries(localPoses[side]).map(([pose,urls])=>[pose,urls.map(u=>localBlobs.get(u)).filter(Boolean)]))])),frameMs:JSON.parse(JSON.stringify(localFrameMs)),poseMeta:JSON.parse(JSON.stringify(localMeta))}}
function installDraftImages(images){
 if(!images)return;
 if(images.background instanceof Blob)localBackground=localURL(images.background);
 for(const side of E.SIDES){
  if(images.split?.[side] instanceof Blob)localSplit[side]=localURL(images.split[side]);
  for(const [pose,blobs] of Object.entries(images.poses?.[side]||{})){if(!previewPoses.includes(pose)||!Array.isArray(blobs))continue;const urls=blobs.filter(b=>b instanceof Blob).map(localURL);if(urls.length)localPoses[side][pose]=urls}
  for(const [pose,meta] of Object.entries(images.poseMeta?.[side]||{})){const clean=Q.metadata(meta);if(clean&&localPoses[side][pose])localMeta[side][pose]={...clean,...P.timing(meta,localPoses[side][pose].length)}}
  for(const [pose,ms] of Object.entries(images.frameMs?.[side]||{}))if(localPoses[side][pose]&&Number.isFinite(ms))localFrameMs[side][pose]=clamp(ms,40,3000);
 }
}
function draftDB(){
 if(!draftDbPromise)draftDbPromise=new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(Error("IndexedDBが利用できません"));return}
  const req=window.indexedDB.open("valdia-battle-editor-drafts",1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("drafts"))req.result.createObjectStore("drafts")};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error("保存庫を開けません"));req.onblocked=()=>reject(Error("保存庫が他の画面で使用中です"));
 }).catch(e=>{draftDbPromise=null;throw e});
 return draftDbPromise;
}
async function readDraft(){const db=await draftDB();return new Promise((resolve,reject)=>{const tx=db.transaction("drafts","readonly"),req=tx.objectStore("drafts").get("current");req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error||Error("復元失敗"))})}
async function writeDraft(record){const db=await draftDB();return new Promise((resolve,reject)=>{const tx=db.transaction("drafts","readwrite");tx.objectStore("drafts").put(record,"current");tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error||Error("一時保存失敗"))})}
function draftNotice(message){
 const note=tryout?"試写中 ・ 元の下書きを保持":message;
 $text("draftStatus",note);$text("filmSave",note);$("filmSave").title=note;
}
function persistDraft(manual=false){
 if(!draftReady||draftBusy||!compiled||loadingCatalog)return Promise.resolve(false);
 if(tryout){if(!manual){draftNotice("");return Promise.resolve(false)}
   if(!confirm("この試写シーンで元の下書きと仮画像を置き換えて保存しますか？"))return Promise.resolve(false);
   finishTake();
 }
 if(draftBlocked){if(manual)draftNotice("画像の復元が不完全なため上書きしません。復元を試すか、制作パックを読み込んでください。");return Promise.resolve(false)}
 const record={version:1,scene:JSON.parse(JSON.stringify(compiled.scene)),images:draftImages(),assetVersion:draftAssetVersion,savedAt:Date.now(),ui:{mediaEnabled:$("mediaEnabled").checked,speed:$("speed").value}};
 const serial=++draftSerial,count=Draft.imageCount(record.images),saved=()=>draftNotice("一時保存済み（画像"+count+"枚） "+new Date(record.savedAt).toLocaleTimeString("ja-JP"));
 // Scene-only edits can be saved synchronously after the matching image generation is committed.
 if(Draft.metadataOnly(record,committedAssetVersion,pendingDraftWrites)){try{localStorage.setItem(autoDraftKey,JSON.stringify(Draft.metadata(record)));saved();return Promise.resolve(true)}catch(_){}}
 draftNotice("一時保存中…（画像"+count+"枚。完了するまで再読み込みしないでください）");pendingDraftWrites++;
 const task=draftQueue.catch(()=>{}).then(async()=>{if(serial!==draftSerial)return false;await writeDraft(record);committedAssetVersion=record.assetVersion;
  // Never publish metadata for an image generation which has not committed.
  if(serial===draftSerial)try{localStorage.setItem(autoDraftKey,JSON.stringify(Draft.metadata(record)))}catch(_){}
  return true});
 draftQueue=task;
 return task.then(ok=>{pendingDraftWrites--;if(ok&&serial===draftSerial)saved();return ok},err=>{pendingDraftWrites--;if(serial===draftSerial)draftNotice("一時保存失敗（前回の保存を保持）："+err.message+"。制作パックで退避してください");return false});
}
async function restoreDraft(initial=false){
 if(tryout)finishTake();
 draftBusy=true;$("quickMotion").inert=true;const layout=$("editorLayout");if(layout)layout.inert=true;const main=document.querySelector("main"),aside=document.querySelector("aside");if(main)main.inert=true;if(aside)aside.inert=true;
 for(const id of ["reset","draftSave","draftLoad","chargeExample"])$(id).disabled=true;
 let meta=null,stored=null,problem="",orderRepaired=false;
 try{const raw=localStorage.getItem(autoDraftKey);if(raw)meta=JSON.parse(raw)}catch(e){problem="設定の読込失敗"}
 try{await draftQueue.catch(()=>{});stored=await readDraft()}catch(e){problem="仮画像の保存庫を読めません"}
 try{
  const choice=Draft.select(meta,stored);let record=choice.record;committedAssetVersion=Draft.complete(stored)?Draft.version(stored):null;
  if(!record){const legacy=localStorage.getItem(draftKey);if(legacy)record={scene:JSON.parse(legacy),assetVersion:"none"}}
  if(record){
   const valid=E.compile(withHitStopDefaults(record.scene));stop();revokeLocal();scene=valid.scene;const fixed=Q.normalizeOrder(scene.strikes);scene.strikes=fixed.strikes;orderRepaired=fixed.changed;selected=0;t=0;draftAssetVersion=record.assetVersion||"none";
   installDraftImages(record.images);
   if(record.ui){$("mediaEnabled").checked=record.ui.mediaEnabled!==false;if([".5","1","2","4"].includes(record.ui.speed))$("speed").value=record.ui.speed}
   const missing=choice.missing||record.assetVersion&&record.assetVersion!=="none"&&!record.images;
   draftBlocked=!!missing||!!problem;draftNotice(missing?"仮画像の復元に失敗・元の保存は上書きしません":problem?"設定を復元・"+problem:choice.recovered?"保存途中の変更を除き、前回の画像"+Draft.imageCount(record.images)+"枚を復元しました":"一時保存から画像"+Draft.imageCount(record.images)+"枚を復元しました");
  }else{draftBlocked=!!problem;draftNotice(problem||"新規シーン（編集時に自動保存）")}
 }catch(e){draftBlocked=true;draftNotice("復元失敗（保存データを保持）："+e.message)}
 finally{renderAll();draftBusy=false;draftReady=true;$("quickMotion").inert=false;renderQuick();if(layout)layout.inert=false;if(main)main.inert=false;if(aside)aside.inert=false;for(const id of ["reset","draftLoad","chargeExample"])$(id).disabled=false;$("draftSave").disabled=!compiled;if(orderRepaired){$text("quickStatus","復元した攻撃順の誤りを修正しました。初撃は通常攻撃、追撃は後の攻撃です。");if(compiled&&!draftBlocked)persistDraft();}}
}
const Composer=window.ValdiaBattleComposer;let media=Composer?.create(),mediaPlan=null,mediaCursor=null,mediaLoading=false,actionSoundPlan=[];
const mediaNodes=new Map(),mediaSounds=new Set();
let score=[],scheduledThrough=-1,playTicket=0,lastAudioTime=null;
function clearMediaNodes(){for(const n of mediaNodes.values())n.remove();mediaNodes.clear()}
function stopMediaSound(){for(const a of mediaSounds){try{a.pause()}catch(_){}}mediaSounds.clear()}
function rebuildMedia(){clearMediaNodes();actionSoundPlan=compiled?R.actionCues(compiled):[];mediaPlan=media&&$("mediaEnabled").checked&&compiled?media.compile(compiled):null;mediaCursor=mediaPlan?media.soundCursor(mediaPlan):null;
 score=compiled?R.soundPlan(compiled,actionChoice,reactionChoice,actionSoundPlan):[];
 if(mediaCursor)mediaCursor.seek(t);
 const lines=mediaPlan?["共通背景："+(mediaPlan.backgrounds.common?.id||"仮表示"),"左："+(mediaPlan.backgrounds.ally?.id||"仮表示")+" ／ 右："+(mediaPlan.backgrounds.enemy?.id||"仮表示"),...mediaPlan.events.map(e=>e.time.toFixed(2)+"s "+e.kind+"｜SE "+(e.seId||(e.sound?"手動":"—"))+"｜効果 "+(e.effectId||"—"))]:["自動選択OFF・手動演出"];
 $text("mediaDetails",[...lines,...score.map(c=>c.time.toFixed(2)+"s "+(c.label||R.actions[c.action]||labels[c.outcome])+"｜SE "+(c.label||R.sounds.find(([id])=>id===c.sound)?.[1]||"共有"))].join("\n"));
}
async function loadMedia(){if(!Composer||mediaLoading)return;mediaLoading=true;$("mediaRefresh").disabled=true;try{const next=await Composer.load(window.fetch.bind(window),"../../assets/battle-library/index.json");media=next;$text("mediaStatus","共有素材 "+media.count+"件");if(compiled&&!draftBusy){rebuildMedia();renderReactionFields();showTime()}}catch(e){$text("mediaStatus","索引取得失敗・既存/仮表示を継続")}finally{mediaLoading=false;$("mediaRefresh").disabled=false}}
const reactionKind={hit:"impact",guard:"guard",miss:"miss",critical:"critical"};
function selectedSound(choice,settings){
 const id=settings?.sound;if(!id?.startsWith("shared:"))return choice;
 const shared=media?.soundById?.(id.slice(7));return {...choice,sound:shared?"url":"none",url:shared?.sound||""};
}
 function actionChoice(c){const shared=mediaPlan?(media?.actionSound?.(c.action,c.context)||(c.sharedKind?mediaPlan.events.find(e=>e.id===c.index+":"+c.sharedKind):null)):null;return selectedSound(R.resolveAction(c.action,scene.reactionMedia?.[c.action],c.context,shared),scene.reactionMedia?.[c.action])}
function previewActionChoice(action){
 const side=$("quickSide").value,matching=actionSoundPlan.find(c=>c.action===action&&compiled?.segments[c.index]?.actor===side)||actionSoundPlan.find(c=>c.action===action);
 if(matching)return actionChoice(matching);
 const context={weapon:scene.motion?.sides?.[side]?.weapon,terrain:scene.terrain};return selectedSound(R.resolveAction(action,scene.reactionMedia?.[action],context,$("mediaEnabled").checked?media?.actionSound?.(action,context):null),scene.reactionMedia?.[action])
}
function reactionChoice(s){const shared=mediaPlan?.events.find(e=>e.id===s.index+":"+reactionKind[s.outcome]);return selectedSound(R.resolve(s.outcome,scene.reactionMedia?.[s.outcome],shared,s.sound),scene.reactionMedia?.[s.outcome]);}
function drawReaction(frame,override){
 const n=$("reactionFlash"),seg=compiled?.segments[frame.active];
 if(override||!seg||frame.time<seg.impact||frame.time>=seg.settle){n.hidden=true;return}
 const choice=reactionChoice(seg),g=R.geometry(frame,seg);
 if(choice.effect==="none"||choice.effect==="shared"||g.p>=1){n.hidden=true;return}
 n.hidden=false;n.className="reaction-flash "+choice.effect;n.style.left=g.x*100+"%";n.style.top=g.y*100+"%";
 n.style.setProperty("--rscale",String(.45+g.p*.95));n.style.setProperty("--ropacity",String(1-g.p));n.style.setProperty("--travel",g.p*12+"px");
}
function drawMedia(frame,override){if(!mediaPlan||override){clearMediaNodes();return}const m=media.frame(mediaPlan,frame),seen=new Set();for(const f of m.effects){seen.add(f.id);let n=mediaNodes.get(f.id);if(!n){n=el("img",{alt:""});$("mediaOverlay").append(n);mediaNodes.set(f.id,n)}setImage(n,f.url);n.style.left=f.x*100+"%";n.style.top=f.y*100+"%";n.style.transform="translate(-50%,-50%) scaleX("+(f.mirror?-1:1)+")"}for(const [id,n] of mediaNodes)if(!seen.has(id)){n.remove();mediaNodes.delete(id)}}

let localLibrary=M?.empty(),sharedLibrary=M?.empty(),catalog=null,loadToken=0;
const motionAssets=A?.create({read:id=>A.readLocal(window.indexedDB,id),makeURL:b=>URL.createObjectURL(b),revokeURL:u=>URL.revokeObjectURL(u),notify:()=>{if(compiled&&!poseMode)showTime()}});
function motionMessage(s){$text("motionStatus",s)}
function refreshMotionLibraries(){if(!M||!E.setLibraries)return;sharedLibrary=catalog?S.asLibrary(catalog.shared,catalog.images,$("motionDrafts").checked):M.empty();E.setLibraries(localLibrary,Director.presentationLibrary(sharedLibrary));renderMotionFields();rebuild();renderStrikes();motionMessage("端末・読込 "+localLibrary.motions.length+"件／共有 "+sharedLibrary.motions.length+"件。未登録は仮表示。")}
function loadLocalMotion(){try{const raw=localStorage.getItem("valdia-character-motion-library-v1");localLibrary=raw?M.normalize(JSON.parse(raw)):M.empty();motionAssets?.clear();refreshMotionLibraries()}catch(e){motionMessage("端末モーション読込失敗："+e.message)}}
async function loadSharedMotion(){const token=++loadToken;$("motionShared").disabled=true;try{const next=await S.fetchCatalog((url,options)=>fetch(sharedURL(url),options));if(token!==loadToken)return;catalog=next;motionAssets?.setIndex(next.images);refreshMotionLibraries()}catch(e){if(token===loadToken)motionMessage("共有読込失敗："+e.message+"（現在の定義は保持）")}finally{if(token===loadToken){$("motionShared").disabled=false;libraryStatus()}}}
async function importMotion(file){if(!file)return;try{if(file.size>5*1024*1024)throw Error("5MB以内のJSONを指定してください");const next=M.normalize(JSON.parse(await file.text()));const merge=M.merge(localLibrary,next);localLibrary=merge.data;refreshMotionLibraries();motionMessage("追加 "+merge.added+"件／既存ID "+merge.skipped+"件を保持。画像本体は含みません。")}catch(e){motionMessage("モーションJSON読込失敗："+e.message)}}
function motionSide(){return $("motionSide").value||"ally"}
function motionPose(){return $("motionPose").value||"attack"}
function renderMotionFields(){if(!scene.motion||!E.choices)return;const v=scene.motion,a=v.sides[motionSide()];
 $("motionEnabled").value=String(v.enabled);$("motionRange").value=v.range;$("motionCharacter").value=a.character;$("motionWeapon").value=a.weapon;$("motionSource").value=a.source;$("motionClassId").value=a.classId??"";$("motionBaseClassId").value=a.baseClassId??"";
 renderMotionPickers(a);
 const pose=motionPose(),choices=E.choices(a,pose),wanted=a.preferred[pose]||"",items=[["","自動選択"],...choices.map(m=>[m.id,(m.name||M.poses[m.pose])+"｜"+M.weapons[m.weapon]])];if(wanted&&!items.some(x=>x[0]===wanted))items.push([wanted,"未取得ID｜"+wanted]);options($("motionChoice"),items);$("motionChoice").value=wanted;
}
let motionPickerProfiles=null,motionPickerCatalog=null;
function renderMotionPickers(a){
 const picker=window.ValdiaMotionIdPicker;if(!picker)return;const rows=picker.build(motionPickerProfiles,motionPickerCatalog,localLibrary.motions,sharedLibrary.motions,a);
 for(const [pickerId,items,value] of [["motionCharacterPick",rows.people,a.character],["motionClassPick",rows.classes,a.classId??""],["motionBaseClassPick",rows.classes,a.baseClassId??""]]){options($(pickerId),items);$(pickerId).value=value;}
 options($("motionCharacters"),rows.people);
}
async function loadMotionPickers(){
 const results=await Promise.allSettled(["../character-encyclopedia/profiles.json","../class-equipment/catalog.json"].map(async path=>{const q=await fetch(path);if(!q.ok)throw Error("一覧未取得");return q.json()}));
 if(results[0].status==="fulfilled"&&results[0].value?.people)motionPickerProfiles=results[0].value;
 if(results[1].status==="fulfilled"&&Array.isArray(results[1].value?.classes))motionPickerCatalog=results[1].value;
 $text("motionPickerStatus",motionPickerProfiles&&motionPickerCatalog?"人物辞典・兵科カタログ取得済み。":"取得できない一覧は基本候補を表示。ID直接入力も可能。");
 if(scene.motion)renderMotionPickers(scene.motion.sides[motionSide()]);renderQuick();
}
function changeMotion(fn){if(!scene.motion)return;fn(scene.motion);rebuild();renderMotionFields();renderStrikes()}

function el(tag,props={},children=[]){const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==="class")n.className=v;else if(k==="text")n.textContent=v;else if(k==="htmlFor")n.htmlFor=v;else if(k==="style")Object.assign(n.style,v);else n[k]=v}for(const c of children)n.append(c);return n}
function options(select,items){select.replaceChildren(...items.map(([value,text])=>el("option",{value,text})));}
function field(parent,label,value,opts,onChange){
 const wrap=el("label",{class:"field",text:label});let input;
 if(opts.items){input=el("select");options(input,opts.items)}else{input=el("input",{type:opts.type||"text"});for(const k of ["min","max","step","maxLength","placeholder"])if(opts[k]!==undefined)input[k]=opts[k]}
 input.value=value;input.addEventListener("change",()=>onChange(opts.type==="number"?Number(input.value):input.value));wrap.append(input);parent.append(wrap);return input
}
function stopAudio(includeThunder=true){reactionAudio.stop();scheduledThrough=-1;lastAudioTime=null;if(audio){audio.pause();audio=null}stopMediaSound();if(includeThunder){stopAmbientAudio();thunderStartToken++;testThunderAudio.stop()}}
function stop(){playTicket++;screening?.stopMeter();cinema?.playing(false);stopAmbientPreview();playing=false;poseMode=null;cancelAnimationFrame(raf);raf=0;lastStamp=0;stopAudio(false);thunderStartToken++;testThunderAudio.stop()}
function status(message){$text("fileStatus",message)}
function setImage(img,src,fallback){
 if(!src){img.removeAttribute("src");img.hidden=true;img.style.display="none";if(fallback)fallback.hidden=false;img.dataset.requested="";return}
 if(img.dataset.requested===src)return;
 img.dataset.requested=src;img.hidden=true;img.style.display="none";if(fallback)fallback.hidden=false;
 img.onload=()=>{
   if(img.dataset.requested!==src)return;
   img.hidden=false;img.style.display="block";if(fallback)fallback.hidden=true;
   // Layout can finish between two load handlers. Redraw the cels only once
   // setImage has actually revealed the matching portrait.
   if(img.id==="battleLinePortrait"||img.id==="filmFace")queueMicrotask(refreshStill);
 };
 img.onerror=()=>{if(img.dataset.requested!==src)return;img.hidden=true;img.style.display="none";if(fallback)fallback.hidden=false};
 img.src=src;
}
function provisionalArt(side,kind){try{const u=scene.units[side];return window.ValdiaDialoguePlaceholders?.previewUrl(scene.motion?.sides?.[side]?.character||"",u.name,u.weapon,side,kind)||""}catch(_){return ""}}
function unitImage(side,u,v){
 const a=scene.assets[side],pose=v.pose,local=localPoses[side],ms=localFrameMs[side];
 const trialPose=window.ValdiaSpriteSwap.localPose(local,pose,!a.poses[pose]);
 if(trialPose)return P.at(local[trialPose],pose,v.poseTime,ms[trialPose]||120,localMeta[side][trialPose]);
 if(a.poses[pose]||(pose==="followup"||pose==="critical")&&a.poses.attack)return E.frameAt(a,!a.poses[pose]&&pose==="critical"?"attack":pose,v.poseTime);
 const standby=window.ValdiaSpriteSwap.standbyPose(local);if(standby)return P.at(local[standby],"idle",v.poseTime,ms[standby]||120,localMeta[side][standby]);
 return E.frameAt(a,pose,v.poseTime);
}
// Character speech library is independent of scene drafts and shared image data.
const Speech=window.ValdiaBattleMotion,Portraits=window.ValdiaSpeechPortraits,PortraitFX=window.ValdiaPortraitFX;
const portraitFxDefaults=E.normalizePortraitFx(),portraitFxFields={portraitFxMode:"mode",portraitFxSta:"sta",portraitFxMaxSta:"maxSta",portraitFxWound:"wound",portraitFxSweat:"sweat",portraitFxDirt:"dirt",portraitFxLight:"light",portraitFxLightStrength:"lightStrength",portraitFxOffsetX:"offsetX",portraitFxOffsetY:"offsetY",portraitFxScale:"scale",portraitFxMirror:"mirror"};
let battleFaceFx=null,battleFaceCharacter="";
const overlayStore=Portraits.createOverlayStore(window.indexedDB);let effectImages=[],sharedEffectImages=[],overlayReady=false,overlayBusy=false,overlayLoadError="";
function effectAssets(character){return Object.fromEntries([...sharedEffectImages,...effectImages].filter(r=>r.character===character).filter(r=>r.image).map(r=>[r.expression,r.image]))}
function storedPicker(node,rows,labels){
 const old=node.value;
 options(node,[["",rows.length?"解除する登録画像を選択":"登録画像なし"],...rows.map(r=>[r.expression,labels[r.expression]+"｜"+r.name+(r.unreadable?"（読込不可）":"")])]);
 node.value=rows.some(r=>r.expression===old)?old:rows.length===1?rows[0].expression:"";
 return node.value;
}
function updateOverlayControls(){
 if($("speechFaceShare"))$("speechFaceShare").disabled=!portraitReady||!overlayReady||portraitBusy||overlayBusy||!(localSpeechFaces.some(r=>r.character===speechPerson)||effectImages.some(r=>r.character===speechPerson));
 const own=effectImages.filter(r=>r.character===speechPerson);
 const type=storedPicker($("portraitOverlayStored"),own,Portraits.overlaySlotLabels);
 $("portraitOverlayFiles").disabled=!overlayReady||overlayBusy;
 $("portraitOverlayRemove").disabled=!overlayReady||overlayBusy||!type;
 const count=own.length,valid=own.filter(r=>!r.unreadable).length;
 $text("portraitOverlaySummary","（"+speechPerson+"："+(overlayReady?count+"/9枚 "+(count!==valid?"・読込不可"+(count-valid)+"枚":""):overlayLoadError?"確認失敗":"確認中")+"）");
 $text("portraitOverlayCounts",overlayReady?Portraits.overlayTypes.map(k=>Portraits.overlayLabels[k]+"："+[k,k+"-medium",k+"-heavy"].map((slot,i)=>["軽","中","重"][i]+(own.some(r=>r.expression===slot&&!r.unreadable)?"端末✓":sharedEffectImages.some(r=>r.character===speechPerson&&r.expression===slot)?"共有✓":"未登録")).join(" ")).join(" ／ "):overlayLoadError?"保存庫の確認に失敗":"保存庫を確認中");
}
async function decodeOverlay(file){
 const url=URL.createObjectURL(file),im=new Image();
 try{await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=()=>reject(Error("レイヤー画像を読めません"));im.src=url});
  if(im.naturalWidth!==im.naturalHeight)throw Error("顔グラと同じ正方形のレイヤーを指定してください");
  const canvas=document.createElement("canvas");canvas.width=canvas.height=256;const g=canvas.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0,256,256);
  Portraits.validateCoverage(g.getImageData(0,0,256,256).data,"overlay");
  return {width:im.naturalWidth,height:im.naturalHeight}
 }finally{URL.revokeObjectURL(url)}
}
async function decodeSpeechFace(file){
 const url=URL.createObjectURL(file),im=new Image();
 try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error("表情画像を読めません"));im.src=url});
  const c=document.createElement("canvas");c.width=c.height=128;const g=c.getContext("2d",{willReadFrequently:true});
  g.drawImage(im,0,0,128,128);Portraits.validateCoverage(g.getImageData(0,0,128,128).data,"face");
  return {width:im.naturalWidth,height:im.naturalHeight};
 }finally{URL.revokeObjectURL(url)}
}
async function loadOverlayImages(){
 const rows=await overlayStore.list(),next=[];
 try{for(const r of rows){if(!r||typeof r.character!=="string"||!Portraits.overlaySlots.includes(r.expression)||!(r.blob instanceof Blob))continue;
  const url=URL.createObjectURL(r.blob),im=new Image();try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error("保存レイヤーを読めません"));im.src=url});next.push({...r,url,image:im})}catch(e){URL.revokeObjectURL(url);next.push({...r,url:"",image:null,unreadable:true})}
 }}catch(e){for(const r of next)URL.revokeObjectURL(r.url);throw e}
 for(const r of effectImages)URL.revokeObjectURL(r.url);effectImages=next;overlayReady=true;overlayLoadError="";updateOverlayControls();$text("portraitOverlayStatus",speechPerson+"の保存済みレイヤーを確認しました。");paintSpeechPortraitFx();paintBattlePortraitFx();
}
function initOverlayArt(){
 $("portraitOverlayStored").onchange=()=>{$("portraitOverlayRemove").disabled=!overlayReady||overlayBusy||!$("portraitOverlayStored").value};
 $("portraitOverlayFiles").onchange=async()=>{
  const files=Array.from($("portraitOverlayFiles").files||[]);$("portraitOverlayFiles").value="";if(!files.length||overlayBusy||!overlayReady)return;
  const person=speechPerson,type=$("portraitOverlayType").value;overlayBusy=true;updateOverlayControls();
  try{const rows=await Portraits.validate(Portraits.overlayAssignments(files,person,type),decodeOverlay);if(person!==speechPerson)throw Error("人物が変わったので登録を中止しました");
   if(rows.some(r=>effectImages.some(v=>v.key===r.key))&&!confirm(person+" の同じレイヤーを置き換えますか？"))return;
   await overlayStore.put(rows);await loadOverlayImages();if(rows.length===1&&speechPerson===person)$("portraitOverlayType").value=rows[0].expression;
   overlayBusy=false;updateOverlayControls();$text("portraitOverlayStatus",person+"： "+rows.length+"枚を端末に保存しました。");
  }catch(e){overlayBusy=false;updateOverlayControls();$text("portraitOverlayStatus","登録できません："+e.message)}finally{overlayBusy=false;$("portraitOverlayFiles").disabled=!overlayReady;$("portraitOverlayRemove").disabled=!overlayReady||!effectImages.some(r=>r.character===speechPerson&&r.expression===$("portraitOverlayStored").value)}
 };
 $("portraitOverlayRemove").onclick=async()=>{
  const person=speechPerson,type=$("portraitOverlayStored").value;if(overlayBusy||!overlayReady||!effectImages.some(r=>r.character===person&&r.expression===type)||!confirm(person+"の"+Portraits.overlaySlotLabels[type]+"画像だけ解除しますか？"))return;
  overlayBusy=true;updateOverlayControls();try{await overlayStore.remove(person,type);await loadOverlayImages();overlayBusy=false;updateOverlayControls();$text("portraitOverlayStatus",person+"の選択レイヤーを解除しました。")}catch(e){overlayBusy=false;updateOverlayControls();$text("portraitOverlayStatus",e.message)}finally{overlayBusy=false;$("portraitOverlayFiles").disabled=!overlayReady;$("portraitOverlayRemove").disabled=!overlayReady||!effectImages.some(r=>r.character===speechPerson&&r.expression===$("portraitOverlayStored").value)}
 };
 loadOverlayImages().catch(e=>{overlayLoadError=e.message;updateOverlayControls();$text("portraitOverlayStatus","保存庫の確認に失敗："+e.message)})
}
function portraitFxConfig(side){return scene.portraitFx?.[side]??portraitFxDefaults[side]}
function liveConfig(side,time){
 const cfg=portraitFxConfig(side);return {...cfg,sta:Director.stamina(compiled,side,time,cfg.sta)}
}
function portraitFxValue(side,time){return PortraitFX.evaluate(liveConfig(side,time),scene,compiled?.segments??[],time,side)}
function renderPortraitFxFields(){
 const side=$("portraitFxSide").value||"ally",cfg=portraitFxConfig(side);
 for(const [id,key] of Object.entries(portraitFxFields)){if(key==="mirror")$(id).checked=cfg[key];else $(id).value=String(cfg[key])}
 $("portraitFxSta").max=String(cfg.maxSta);
}
function paintSpeechPortraitFx(){
 const side=$("portraitFxSide").value||"ally",v=portraitFxValue(side,t);
 const assets=effectAssets(speechPerson);PortraitFX.paint($("speechFaceFxPreview"),$("speechFacePreview"),v,assets,false);
 const message="試写（"+sideLabel(side)+"）："+Portraits.overlayTypes.map(k=>{const selected=PortraitFX.selectLayer(assets,k,v[k]/100);return Portraits.overlayLabels[k]+" "+v[k]+"%（"+(selected?Portraits.overlaySlotLabels[selected.slot].split("・")[1]:v[k]?"未登録・表示なし":"なし")+"）"}).join(" ／ ");
 if($("portraitFxStatus").textContent!==message)$text("portraitFxStatus",message);
}
function paintBattlePortraitFx(){PortraitFX.paint($("battleLineFaceFx"),$("battleLinePortrait"),battleFaceFx,effectAssets(battleFaceCharacter),Cast.generic(battleFaceCharacter))}
function initPortraitFx(){
 const redraw=()=>{paintSpeechPortraitFx();paintBattlePortraitFx()};
 for(const id of ["speechFacePreview","battleLinePortrait"]){$(id).addEventListener("load",()=>queueMicrotask(redraw));$(id).addEventListener("error",()=>queueMicrotask(redraw))}
 $("portraitFxSide").onchange=()=>{renderPortraitFxFields();refreshSpeechFacePreview()};
 for(const [id,key] of Object.entries(portraitFxFields))$(id).onchange=()=>{
  const side=$("portraitFxSide").value,all=E.normalizePortraitFx(scene.portraitFx),cfg=all[side],node=$(id);
  let value=key==="mirror"?node.checked:["mode","light"].includes(key)?node.value:Number(node.value);
  if(key==="maxSta")value=clamp(Math.round(value||1),1,999);
  else if(key==="sta")value=clamp(Math.round(value||0),0,cfg.maxSta);
  else if(typeof value==="number"){const lo=Number(node.min),hi=Number(node.max);value=clamp(Number.isFinite(value)?value:cfg[key],lo,hi);if(key!=="scale")value=Math.round(value)}
  cfg[key]=value;if(key==="maxSta")cfg.sta=Math.min(cfg.sta,cfg.maxSta);
  scene.portraitFx=E.normalizePortraitFx(all);renderPortraitFxFields();rebuild();refreshSpeechFacePreview();
 };
 $("portraitFxReset").onclick=()=>{const side=$("portraitFxSide").value,all=E.normalizePortraitFx(scene.portraitFx);all[side]=E.normalizePortraitFx()[side];scene.portraitFx=all;renderPortraitFxFields();rebuild();paintSpeechPortraitFx()};
 renderPortraitFxFields();
}
const portraitStore=Portraits.createStore(window.indexedDB);let localSpeechFaces=[],portraitReady=false,portraitBusy=false;
const combinedSpeechFaces=()=>[...localSpeechFaces,...speechFaces];
const speechFaceNotice=t=>$text("speechFaceStatus",t);
function speechFaceOptions(value=$("speechExpression").value){
 const own=combinedSpeechFaces().filter(f=>f.character===speechPerson);
 options($("speechExpression"),[["","自動（HP・STA・行動）"],...Portraits.expressions.map(e=>{const local=own.some(f=>f.expression===e&&f.localURL),shared=own.some(f=>f.expression===e&&f.path);return [e,Portraits.labels[e]+(local?"（端末）":shared?"（共有）":"（未登録）")]}),["manual","手動パス指定"]]);
 $("speechExpression").value=value==="manual"||Portraits.expressions.includes(value)?value:"";
 refreshSpeechFacePreview();
}
function refreshSpeechFacePreview(){
 const value=$("speechExpression").value,manual=value==="manual";
 $("speechPortraitManual").hidden=!manual;
 const cfg=portraitFxConfig($("portraitFxSide").value||"ally"),context={health:$("speechHealth").value,staBand:$("speechSta").value||Speech.staBand(cfg.sta,cfg.maxSta),criticalHit:false};
 const src=manual?$("speechPortrait").value.trim():Speech.faceURL(combinedSpeechFaces(),speechPerson,$("speechAction").value,sharedBase,value,context);
 setImage($("speechFacePreview"),src);paintSpeechPortraitFx();
 $text("speechFacePreviewNote",src?(manual?"手動指定":value?Portraits.labels[value]:"自動選択"):"顔画像未登録");
 const own=localSpeechFaces.filter(f=>f.character===speechPerson),e=storedPicker($("speechFaceStored"),own,Portraits.labels);
 $text("speechFaceSummary","（"+speechPerson+"："+(portraitReady?own.length+"/15枚":"確認中・未取得")+"）");
 $("speechFaceShare").disabled=!portraitReady||!overlayReady||portraitBusy||overlayBusy||!(own.length||effectImages.some(r=>r.character===speechPerson));
 $("speechFaceFiles").disabled=!portraitReady||portraitBusy;
 $("speechFaceRemove").disabled=!portraitReady||portraitBusy||!e;
}
async function refreshLocalSpeechFaces(){
 const rows=await portraitStore.list(),next=[];
 try{for(const r of rows){if(!r||typeof r.character!=="string"||!Portraits.expressions.includes(r.expression)||!(r.blob instanceof Blob))continue;next.push({character:r.character,expression:r.expression,name:r.name,localURL:URL.createObjectURL(r.blob)})}}catch(e){for(const f of next)URL.revokeObjectURL(f.localURL);throw e}
 for(const f of localSpeechFaces)URL.revokeObjectURL(f.localURL);
 localSpeechFaces=next;portraitReady=true;speechFaceOptions();showTime();
}
function initSpeechPortraits(){
 $("speechFaceShare").onclick=async()=>{
  const person=speechPerson;
  if(!portraitReady||!overlayReady||portraitBusy||overlayBusy)return;
  portraitBusy=overlayBusy=true;refreshSpeechFacePreview();updateOverlayControls();$("speechFaceShare").disabled=true;
  try{
   const [faces,layers]=await Promise.all([portraitStore.list(),overlayStore.list()]);
   const assets=[...faces.filter(r=>r.character===person&&Portraits.expressions.includes(r.expression)).map(r=>({...r,category:"face"})),...layers.filter(r=>r.character===person&&Portraits.overlaySlots.includes(r.expression)).map(r=>({...r,category:"face_overlay"}))];
   if(!assets.length)throw Error("この人物の端末画像がありません");
   if(!confirm(person+" の表情・レイヤー "+assets.length+"枚を登録依頼JSONとして出力しますか？"))return;
   const records=[];for(const r of assets){if(!(r.blob instanceof Blob))throw Error("画像データが不正です");const data=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=()=>no(f.error);f.readAsDataURL(r.blob)});records.push({character:person,category:r.category,expression:r.expression,name:r.name,data})}
   const url=URL.createObjectURL(new Blob([JSON.stringify({schema:"valdia-common-face-registration-request",version:1,character:person,assets:records})],{type:"application/json"})),link=el("a",{href:url,download:"valdia-face-registration-"+person+".json"});document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
   speechFaceNotice("登録依頼JSONを出力しました。ChatGPTに渡してGitHub登録を依頼してください。端末画像は変更していません。");
  }catch(e){speechFaceNotice(e.message)}finally{portraitBusy=overlayBusy=false;refreshSpeechFacePreview();updateOverlayControls()}
 };
 options($("speechFaceRegisterExpression"),[["","ファイル名から自動"],...Portraits.expressions.map(e=>[e,Portraits.labels[e]])]);
 $("speechExpression").onchange=()=>{const v=$("speechExpression").value;$("speechFaceRegisterExpression").value=Portraits.expressions.includes(v)?v:"";refreshSpeechFacePreview()};
 $("speechPortrait").onchange=refreshSpeechFacePreview;
 $("speechFaceRegisterExpression").onchange=refreshSpeechFacePreview;
 $("speechFaceStored").onchange=()=>{$("speechFaceRemove").disabled=!portraitReady||portraitBusy||!$("speechFaceStored").value};
 $("speechFaceFiles").onchange=async()=>{
  const files=Array.from($("speechFaceFiles").files||[]);$("speechFaceFiles").value="";if(!files.length||portraitBusy||!portraitReady)return;
  const person=speechPerson,expression=$("speechFaceRegisterExpression").value;
  portraitBusy=true;refreshSpeechFacePreview();
  try{
   const rows=await Portraits.validate(Portraits.assignments(files,person,expression),decodeSpeechFace);
   if(person!==speechPerson)throw Error("人物が変わったので登録を中止しました");
   if(rows.some(r=>localSpeechFaces.some(f=>f.character===person&&f.expression===r.expression))&&!confirm(person+" の同じ表情の端末画像を置き換えますか？")){speechFaceNotice("置き換えを中止しました");return}
   await portraitStore.put(rows);await refreshLocalSpeechFaces();
   if(person===speechPerson&&rows.length===1){$("speechFaceRegisterExpression").value=rows[0].expression;$("speechExpression").value=rows[0].expression}
   speechFaceNotice(person+"："+rows.length+"枚を端末に保存しました。"+(rows.length===1?"セリフに適用するには追加・更新を押してください。":"表情プルダウンから選択できます。"));
  }catch(e){speechFaceNotice("顔画像を登録できません："+e.message)}finally{portraitBusy=false;refreshSpeechFacePreview()}
 };
 $("speechFaceRemove").onclick=async()=>{
  if(portraitBusy||!portraitReady)return;const person=speechPerson,e=$("speechFaceStored").value;
  if(!localSpeechFaces.some(f=>f.character===person&&f.expression===e)||!confirm(person+"・"+Portraits.labels[e]+" の端末画像だけ解除しますか？"))return;
  portraitBusy=true;refreshSpeechFacePreview();try{await portraitStore.remove(person,e);await refreshLocalSpeechFaces();speechFaceNotice("端末画像を解除しました。セリフ・表情指定・共有画像は保持します。")}catch(err){speechFaceNotice(err.message)}finally{portraitBusy=false;refreshSpeechFacePreview()}
 };
 speechFaceOptions("");
 refreshLocalSpeechFaces().then(()=>speechFaceNotice("保存済み表情を確認しました。下の傷・汗・汚れは別保存です。")).catch(e=>{speechFaceNotice(e.message);refreshSpeechFacePreview()});
}
let sharedSpeech=Speech.emptySpeech(),speechFaces=[],speechLibrary=Speech.emptySpeech(),speechSeed=0,speechEditing=-1,speechPerson="mira",speechLoadFailed=false;
const speechLabels={attack:"通常攻撃",followup:"追撃",counter:"反撃",preemptive:"先制反撃",cover:"援護",area:"範囲攻撃",critical:"必殺攻撃",hit:"被弾",guard:"防御",evade:"回避",defeat:"撃破・撤退",victory:"勝利",brace:"迎撃前"};
const speechHealthLabels={healthy:"健康（HP75〜100%）",wounded:"軽傷（HP40%超〜75%未満）",heavy:"重傷（HP20%超〜40%以下）",critical:"瀕死（HP0%超〜20%以下）",defeated:"撃破（HP0%）"};
const speechStaLabels={fresh:"余力あり（STA60%超）",light:"軽度疲労（30%超〜60%）",medium:"中度疲労（10%超〜30%）",heavy:"重度疲労（0〜10%）"};
const speechRankLabels={stronger:"格上（相手のLvが5以上高い）",equal:"互角（Lv差4以内）",weaker:"格下（相手のLvが5以上低い）"};
const speechNotice=t=>$text("speechStatus",t);
function speechRows(){return speechLibrary.profiles[speechPerson]??[]}
function speechFields(row={}){
 $("speechAction").value=row.action??"attack";
 speechHealthOptions(row.health??"");$("speechSta").value=row.staBand??"";
 $("speechRank").value=row.rank??"";$("speechOpponent").value=row.opponentId??"";$("speechText").value=row.text??"";$("speechPortrait").value=row.portrait??"";
 const expression=row.portrait?"manual":row.portraitExpression??"";speechFaceOptions(expression);$("speechFaceRegisterExpression").value=Portraits.expressions.includes(expression)?expression:"";refreshSpeechFacePreview();
}
function speechHealthOptions(value){
 const defeat=$("speechAction").value==="defeat";
 options($("speechHealth"),[["","指定なし"],...(defeat?["defeated"]:Speech.speechHp.filter(x=>x!=="defeated")).map(x=>[x,speechHealthLabels[x]])]);
 $("speechHealth").value=defeat?"defeated":Speech.speechHp.includes(value)&&value!=="defeated"?value:"";
}
function renderSpeechList(){
 options($("speechList"),[["","新規入力"],...speechRows().map((v,i)=>[String(i),[speechLabels[v.action],v.health?speechHealthLabels[v.health]:"",v.staBand?speechStaLabels[v.staBand]:"",v.rank?speechRankLabels[v.rank]:"",v.opponentId||"",v.portrait?"顔：手動":v.portraitExpression?"顔："+Portraits.labels[v.portraitExpression]:"",v.text.slice(0,36)].filter(Boolean).join("｜")])]);
 $("speechList").value=speechEditing<0?"":String(speechEditing);$("speechDelete").disabled=speechEditing<0;
}
function switchSpeechPerson(person){
 speechPerson=person.trim();renderSharedLines();$("speechCharacter").value=speechPerson;speechEditing=-1;renderSpeechList();speechFields();updateOverlayControls();if(overlayReady)$text("portraitOverlayStatus",speechPerson+"の保存済みレイヤーを表示中");
}
function persistSpeech(next){
 const normalized=Speech.normalizeSpeech(next);
 localStorage.setItem(Speech.speechStorageKey,JSON.stringify(normalized));speechLibrary=normalized;speechLoadFailed=false;
}
function refreshSharedFaces(){
 const read=async path=>{const res=await fetch(sharedBase+path,{cache:"no-store"});if(!res.ok)throw Error("HTTP "+res.status);return res.json()};
 const scripts=read("tools/battle-presentation-editor/speech-library.json").then(v=>{
   sharedSpeech=Speech.normalizeSpeech(v);
   sharedSpeech.profiles=Director.duelProfiles(sharedSpeech.profiles);
   renderSharedLines();screening?.updateLines();libraryStatus();refreshDialogue()
 });
 const pictures=read(S.imagePath).then(async v=>{speechFaces=Portraits.sharedIndex(v);speechFaceOptions();refreshSpeechFacePreview();showTime();
  sharedEffectImages=Portraits.sharedIndex(v,"face_overlay").map(r=>{const image=new Image();image.onload=()=>{paintSpeechPortraitFx();paintBattlePortraitFx();refreshStill()};image.src=sharedBase+r.path.split("/").map(encodeURIComponent).join("/");return {...r,image}});updateOverlayControls();
 });
 return Promise.allSettled([scripts,pictures]).then(rows=>{
   libraryStatus(rows.some(x=>x.status==="rejected")?"顔・セリフの取得を再試行してください":"");
   refreshStill();
 });
}
function initSpeech(){
 options($("speechAction"),Speech.speechActions.map(x=>[x,speechLabels[x]]));
 options($("speechSta"),[["","指定なし"],...Speech.speechSta.map(x=>[x,speechStaLabels[x]])]);
 options($("speechRank"),[["","指定なし"],...Speech.speechRank.map(x=>[x,speechRankLabels[x]])]);
 try{const raw=localStorage.getItem(Speech.speechStorageKey);if(raw)speechLibrary=Speech.normalizeSpeech(JSON.parse(raw))}catch(e){speechLoadFailed=true;speechNotice("保存データを読めません。バックアップJSONの読込で復元してください："+e.message)}
 initSpeechPortraits();switchSpeechPerson("mira");
 $("speechCharacter").onchange=()=>switchSpeechPerson($("speechCharacter").value);
 for(const side of E.SIDES)$("speechUse"+(side==="ally"?"Ally":"Enemy")).onclick=()=>switchSpeechPerson(scene.motion.sides[side].character);
 $("speechAction").onchange=()=>{speechHealthOptions($("speechHealth").value);refreshSpeechFacePreview()};
 for(const id of ["speechSta","speechHealth"])$(id).onchange=refreshSpeechFacePreview;
 $("speechList").onchange=()=>{speechEditing=$("speechList").value===""?-1:Number($("speechList").value);speechFields(speechRows()[speechEditing]);renderSpeechList()};
 $("speechNew").onclick=()=>{speechEditing=-1;speechFields();renderSpeechList()};
 $("speechSave").onclick=()=>{try{
 if(speechLoadFailed)throw Error("保存データの復元が必要です");
 const next=Speech.normalizeSpeech(speechLibrary),rows=next.profiles[speechPerson]??[];
 const expression=$("speechExpression").value;
 const row={action:$("speechAction").value,health:$("speechHealth").value,staBand:$("speechSta").value,rank:$("speechRank").value,opponentId:$("speechOpponent").value.trim(),text:$("speechText").value,portrait:expression==="manual"?$("speechPortrait").value.trim():"",...(Portraits.expressions.includes(expression)?{portraitExpression:expression}:{})};
 const index=speechEditing<0?rows.length:speechEditing;rows[index]=row;next.profiles[speechPerson]=rows;
 persistSpeech(next);speechEditing=index;renderSpeechList();speechNotice("端末保存済み："+speechPerson+" "+rows.length+"件");refreshDialogue();
 }catch(e){speechNotice(e.message)}};
 $("speechDelete").onclick=()=>{if(speechEditing<0||speechLoadFailed||!confirm("選択中のセリフを削除しますか？"))return;try{const next=Speech.normalizeSpeech(speechLibrary);next.profiles[speechPerson].splice(speechEditing,1);persistSpeech(next);switchSpeechPerson(speechPerson);speechNotice("削除・端末保存済み");refreshDialogue()}catch(e){speechNotice(e.message)}};
 $("speechExport").onclick=()=>{if(speechLoadFailed)return;const url=URL.createObjectURL(new Blob([JSON.stringify(speechLibrary,null,2)+"\n"],{type:"application/json"})),link=el("a",{href:url,download:"valdia-character-battle-speech.json"});document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 $("speechImport").onclick=()=>$("speechFile").click();
 $("speechFile").onchange=async()=>{const file=$("speechFile").files[0];if(!file)return;try{if(file.size>5*1024*1024)throw Error("5MB以内のJSONを指定してください");const next=Speech.normalizeSpeech(JSON.parse(await file.text()));if(confirm("現在の端末セリフをこのJSONで置き換えますか？")){persistSpeech(next);switchSpeechPerson(speechPerson);speechNotice("読込・端末保存済み");refreshDialogue()}}catch(e){speechNotice(e.message)}finally{$("speechFile").value=""}};
 for(const id of ["speechAuto","speechAllyLv","speechEnemyLv"])$(id).onchange=refreshDialogue;
 $("speechVariation").onclick=()=>{speechSeed++;refreshDialogue()};
 fetch("../character-encyclopedia/profiles.json").then(r=>{if(!r.ok)throw Error("人物辞典未取得");return r.json()}).then(v=>{for(const [id,p] of Object.entries(v.people??{}))$("speechCharacters").append(el("option",{value:id,text:p.name}))}).catch(()=>{});
}
function automaticSpeech(frame){
 if(!$("speechAuto").checked||!compiled)return null;
 return Director.cue(compiled,frame.time,{
   opponents:true,portrait:Anime.portrait,
   profiles:{local:speechLibrary.profiles,shared:sharedSpeech.profiles},faces:combinedSpeechFaces(),base:sharedBase,seed:speechSeed,
   levels:{ally:Number($("speechAllyLv").value),enemy:Number($("speechEnemyLv").value)},
   configs:{ally:portraitFxConfig("ally"),enemy:portraitFxConfig("enemy")}
 });
}
function lineAt(time){
 const line=Track.scripted(E,compiled,time)||automaticSpeech({time});
 if(!line||line.portrait)return line;
 const id=scene.motion.sides[line.side].character;
 const role=line.side==="enemy"&&Cast.cast(scene);
 if(role)return {...line,portrait:Anime.portrait(role,line.portraitExpression||"normal")};
 const registered=Speech.faceURL(combinedSpeechFaces(),id,line.action,sharedBase,line.portraitExpression);
 if(registered)return {...line,portrait:registered};
 if(Object.hasOwn(M.heights,id))return {...line,portrait:Anime.active()&&Anime.get().faces.get(id)||Anime.drawn(null,line.portraitExpression||"normal",id)};
 return line;
}
function refreshDialogue(){
 if(!compiled)return;
 rebuild();
}
function battleScore(speed){
 return Track.horse(Track.mix(score,readings,1,speed),compiled,Anime.get().calls,speed);
}

const envFields={envWeather:["weather"],envSky:["sky"],envCloudCover:["cloudCover",0,100],envSkyHeight:["skyHeight",0,60],envIntensity:["intensity",0,100],envWindDirection:["windDirection"],envWindSpeed:["windSpeed",0,200],envVisibility:["visibility",0,100],envFogSpeed:["fogSpeed",0,200],envFogOverlay:["fogOverlay",0,100],envRainVolume:["rainVolume",0,100],envWindVolume:["windVolume",0,100],envParticleAmount:["particleAmount",0,300],envParticleSize:["particleSize",25,150],envParticleSpeed:["particleSpeed",25,250],envLightning:["lightning"],envLightningInterval:["lightningInterval",6,60],envLightningStrength:["lightningStrength",0,100],envLightningDuration:["lightningDuration",.4,1.5],envThunderDelay:["thunderDelay",.2,4],envThunderVolume:["thunderVolume",0,100],envRumbleVolume:["rumbleVolume",0,100],envFire:["fire.intensity",0,100],envFireSmoke:["fire.smoke",0,100],envFireWidth:["fire.width",5,100],envFireX:["fire.x",0,100],envFireY:["fire.y",15,90],envFireHeight:["fire.height",25,200],envFireSpread:["fire.spread",0,100],envFireCount:["fire.count",1,8],envFireFront:["fireFront.intensity",0,100],envFireFrontSmoke:["fireFront.smoke",0,100],envFireFrontWidth:["fireFront.width",5,100],envFireFrontX:["fireFront.x",0,100],envFireFrontY:["fireFront.y",15,100],envFireFrontHeight:["fireFront.height",25,200],envFireFrontSpread:["fireFront.spread",0,100],envFireFrontCount:["fireFront.count",1,8],envFireAtmosphereStrength:["fireAtmosphereStrength",0,100],envFireTint:["fireTint",0,100],envAmbientEmbers:["ambientEmbers",0,300],envEmberDirection:["emberDirection"],envEmberWindSpeed:["emberWindSpeed",0,200],envEmberRise:["emberRise",0,200],envEmberSize:["emberSize",25,200],envEmberWaver:["emberWaver",0,200],envGradeSaturation:["gradeSaturation",0,160],envGradeExposure:["gradeExposure",40,150],envGradeWarmth:["gradeWarmth",0,100],envLightMode:["lightMode"],envLightColor:["lightColor"],envLightColor2:["lightColor2"],envLightDirection:["lightDirection"],envLightStrength:["lightStrength",0,100],envBrightness:["brightness",30,150]};
function envRead(key){return key.split(".").reduce((a,k)=>a[k],scene.environment)}
function renderEnvironmentFields(){for(const [id,[key]] of Object.entries(envFields)){const el=$(id);if(el.type==="checkbox")el.checked=envRead(key);else el.value=envRead(key)??""} $("envWindSpeed").placeholder="自動 "+window.ValdiaBattleEnvironment.weatherState({...scene.environment,windSpeed:null}).windSpeed+"%"; $("envVisibility").placeholder="自動 "+Math.round(window.ValdiaBattleEnvironment.visibilityState({...scene.environment,visibility:null}).visibility)+"%";}
for(const [id,[key,min,max]] of Object.entries(envFields))$(id).addEventListener("change",()=>{const el=$(id),parts=key.split("."),target=parts.length===2?scene.environment[parts[0]]:scene.environment;let v=el.type==="checkbox"?el.checked:el.value;if(min!==undefined){if(v===""&&["windSpeed","visibility","emberWindSpeed","fire.smoke","fireFront.smoke","fireAtmosphereStrength"].includes(key)){v=null}else{if(v===""||!Number.isFinite(Number(v))){renderEnvironmentFields();return}v=clamp(Number(v),min,max)}}if(key.endsWith(".count"))v=Math.round(v);target[parts.at(-1)]=v;renderEnvironmentFields();rebuild()});
$("envReset").onclick=()=>{scene.environment=E.normalize(E.example()).environment;renderEnvironmentFields();rebuild()};
$("envFireSmokeOnly").onclick=()=>{const e=scene.environment;Object.assign(e.fire,{intensity:0,smoke:80});Object.assign(e.fireFront,{intensity:0,smoke:0});Object.assign(e,{fireAtmosphereStrength:85,fireTint:65,ambientEmbers:150});renderEnvironmentFields();rebuild()};
$("envSunset").onclick=()=>{Object.assign(scene.environment,{lightMode:"gradient",lightColor:"#806080",lightColor2:"#ff974c",lightDirection:"top",lightStrength:58,gradeSaturation:76,gradeExposure:78,gradeWarmth:72});renderEnvironmentFields();rebuild()};
$("envLightClear").onclick=()=>{Object.assign(scene.environment,{lightStrength:0,gradeSaturation:100,gradeExposure:100,gradeWarmth:0});renderEnvironmentFields();rebuild()};
const Env=window.ValdiaBattleEnvironment;
const environmentRenderer=Env.create($("environmentRear"),$("environmentLight"),$("environmentFront"));
const thunderAudio=Env.createThunderAudio(),testThunderAudio=Env.createThunderAudio();
let thunderStartToken=0,ambientAudioReady=false,ambientAudioToken=0,ambientAudioKey="",ambientLastCue=null,ambientAudioTimer=0;
const reducedFlashes=()=>!!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
let ambientTimer=0,ambientOrigin=performance.now(),ambientVisible=true;
const ambientNow=()=>Math.max(0,(performance.now()-ambientOrigin)/1000);
function stopAmbientAudio(){ambientAudioToken++;ambientAudioKey="";ambientLastCue=null;clearInterval(ambientAudioTimer);ambientAudioTimer=0;thunderAudio.stop()}
function audioAllowed(){return !!compiled&&$("soundOn").checked&&!document.hidden&&($("ambientPreview").checked||playing||poseMode)}
function tickAmbientAudio(seconds){
 if(!audioAllowed()){if(ambientAudioKey||ambientLastCue!==null)stopAmbientAudio();return}
 if(!ambientAudioReady||!thunderAudio.isRunning()){ambientAudioReady=false;ambientAudioKey="";$text("ambientAudioStatus","音声が停止中。音を有効にするを押してください。");return}
 const e=scene.environment,rain=["rain","heavyRain"].includes(e.weather)?Math.min(1,(e.weather==="heavyRain"?.76:.46)*(.55+(e.intensity??50)/100)*(e.rainVolume??85)/100):0,rumble=e.lightning?e.rumbleVolume/100:0;
 const wind=Env.windAudioState(e),key=[rain,rumble,wind.volume,wind.rate,!!e.lightning,e.lightningInterval,e.thunderDelay].join(":");
 if(key!==ambientAudioKey){const rainOK=thunderAudio.setRain(rain),windOK=thunderAudio.setWind(wind.volume,wind.rate);if(rumble>0)thunderAudio.startRumble(rumble);else thunderAudio.stopRumble();if((rain>0&&!rainOK)||(wind.volume>0&&!windOK)){$text("ambientAudioStatus","環境音の再生に失敗。音を有効にするを押して再試行してください。");return}ambientAudioKey=key;ambientLastCue=seconds;$text("ambientAudioStatus",[rain>0?"雨音":null,wind.volume>0?"風音":null,e.lightning?"雷鳴":null].filter(Boolean).join("＋") ? [rain>0?"雨音":null,wind.volume>0?"風音":null,e.lightning?"雷鳴":null].filter(Boolean).join("＋")+" 有効":"音声有効（無風・環境音なし）")}
 if(ambientLastCue!==null&&seconds-ambientLastCue<1.5)for(const event of Env.thunderCues(e,ambientLastCue,seconds))thunderAudio.play(e.thunderVolume/100);
 ambientLastCue=seconds;
}
function startAmbientAudioTimer(){if(!ambientAudioTimer)ambientAudioTimer=setInterval(()=>tickAmbientAudio(ambientNow()),200)}
function syncRumble(){
 const token=++ambientAudioToken;if(!$("soundOn").checked||document.hidden)return;
 // Resume from the user's click even if the preview is offscreen or compilation is pending.
 reactionAudio.unlock();const result=thunderAudio.unlock();$text("ambientAudioStatus","音声を有効化中…");
 result.then(ok=>{if(token!==ambientAudioToken)return;ambientAudioReady=ok;ambientAudioKey="";if(!ok){$text("ambientAudioStatus","ブラウザが音声を許可していません。音を有効にするを押してください。");return}if(audioAllowed()){tickAmbientAudio(ambientNow());startAmbientAudioTimer()}else $text("ambientAudioStatus","音声有効。環境プレビューまたは戦闘再生をONにしてください。")})
}
$("ambientAudioEnable").onclick=()=>{$("soundOn").checked=true;syncRumble()};
function stopAmbientPreview(){clearTimeout(ambientTimer);ambientTimer=0}
function canAmbientPreview(){
 if(!compiled||playing||poseMode||document.hidden||!ambientVisible||!$("ambientPreview").checked)return false;
 const e=scene.environment;return Env.weatherState(e).amount>0||(Env.visibilityState(e).obscurity>0&&(e.fogSpeed??100)>0)||Env.ambientWeatherShade(e)>0||e.lightning||Env.fireLayerState(e.fire).siteStrength>0||Env.fireLayerState(e.fireFront).siteStrength>0||Env.fireAtmosphere(e,scene.night).embers>0;
}
function scheduleAmbientPreview(){
 stopAmbientPreview();if(!canAmbientPreview())return;
 ambientTimer=setTimeout(()=>{ambientTimer=0;if(!canAmbientPreview())return;
  const seconds=ambientNow();environmentRenderer.draw(scene.environment,t,scene.night,reducedFlashes(),seconds,true,null,FieldView.period(scene));tickAmbientAudio(seconds);scheduleAmbientPreview();
 },window.matchMedia("(pointer:coarse), (max-width:760px)").matches?125:65);
}
$("ambientPreview").addEventListener("change",()=>{if(!playing&&!poseMode)showTime();if(audioAllowed())syncRumble();else stopAmbientAudio();scheduleAmbientPreview()});
if(typeof IntersectionObserver==="function"){const observer=new IntersectionObserver(entries=>{ambientVisible=entries[0]?.isIntersecting===true;if(ambientAudioReady&&audioAllowed()){tickAmbientAudio(ambientNow());startAmbientAudioTimer()}scheduleAmbientPreview()});observer.observe($("preview"))}
window.addEventListener("pageshow",()=>{if(ambientAudioReady&&audioAllowed()){tickAmbientAudio(ambientNow());startAmbientAudioTimer()}scheduleAmbientPreview()});
$("envThunderTest").onclick=async()=>{
 stop();const token=++thunderStartToken,ok=await testThunderAudio.unlock();
 if(token!==thunderStartToken||document.hidden)return;
 if(!ok){$text("envThunderStatus","音声を再生できません。端末の音量・ブラウザ設定を確認してください。");return}
 const rumble=testThunderAudio.startRumble(scene.environment.rumbleVolume/100,5.4);
 const strike=testThunderAudio.play(scene.environment.thunderVolume/100,1);
 $text("envThunderStatus",rumble||strike?"試聴（約5秒）：ゴロゴロ…ドシャーン！…ゴロゴロ":"音量が0、または再生不可");
};

// Resolve the art without reading or moving the DOM. The impact sample and
// the frame on the playhead must use the same facing, pose and local overrides.
function shotActor(frame,side,override=null){
  const u=scene.units[side],units=frame.units,a=scene.assets[side];
  const v=override?.side===side?{...units[side],pose:override.pose,poseTime:override.seconds,motionFrame:override.motionFrame}:{...units[side]};
  const cut=compiled.segments.find(s=>frame.time<s.end)??compiled.segments.at(-1);
  // In the selected cut keep the same drawing throughout the approach
  // and the return. Manual and imported poses still have first refusal.
  const config=scene.motion.sides[side];
  // In a counter sequence, use the same model while receiving as
  // while attacking. Keep a dedicated defeat drawing and hand-picked poses.
  const series=side==='ally'&&config.source==='auto'&&v.pose!=='defeat'&&
    compiled.segments.some(s=>s.actor===side&&s.technique&&!s.weaponMotion?.customAttack);
  const gesture=!override&&(series||cut?.actor===side&&cut.technique)&&!config.preferred[v.pose];
  if(gesture)v.motionFrame=null;
  const dedicatedSource=["followup","critical"].includes(v.pose)&&!localPoses[side][v.pose]?.length&&v.motionFrame?.sourcePose===v.pose?sharedURL(motionAssets?.resolve(v.motionFrame))||"":"";
  const trialPose=window.ValdiaSpriteSwap.localPose(localPoses[side],v.pose,!dedicatedSource&&!a.poses[v.pose]),localTrial=!!trialPose;
   if(localTrial&&!override&&scene.motion?.enabled){const seg=compiled.segments.find(s=>frame.time>=s.start&&frame.time<s.end),w=seg?.weaponMotion;if(w&&seg.actor===side){let offset=v.pose==="move"?w.ready:v.pose==="attack"||v.pose==="followup"||v.pose==="critical"?w.attackStart:v.pose==="recover"?w.recoverStart:null;if(offset!==null)v.poseTime=Math.max(0,E.motionTime(seg,frame.time)-seg.start-offset/1000)*(v.pose==="move"?(w.moveRate??1):["attack","followup","critical"].includes(v.pose)?(w.attackRate??1):1)}}
   const keepManual=a.poses[v.pose]||(["followup","critical"].includes(v.pose)&&a.poses.attack);
   const resolved=gesture||override||keepManual||window.ValdiaSpriteSwap.standbyPose(localPoses[side])?v.motionFrame:Director.frameOrStandby(compiled,frame,side,v);
   const mf=localTrial||a.poses[v.pose]||(["followup","critical"].includes(v.pose)&&a.poses.attack&&v.motionFrame?.sourcePose!==v.pose)?null:resolved;
   const source=dedicatedSource||sharedURL(motionAssets?.resolve(mf?{...mf,character:scene.motion.sides[side].character}:null))||"",registered=!!source;
  const localTransform=localMeta[side][trialPose]||(!registered&&!trialPose&&!a.poses[v.pose]&&!(["followup","critical"].includes(v.pose)&&a.poses.attack)?localMeta[side][window.ValdiaSpriteSwap.standbyPose(localPoses[side])]:null)||a;
  const mirror=registered?mf.mirror:localTransform.facing!==(side==="ally"?"right":"left"),anchor=registered?mf.anchorX:mirror?1-localTransform.anchorX:localTransform.anchorX,anchorY=registered?mf.anchorY:localTransform.anchorY;
  const scale=clamp(u.heightCm/178,.28,2.81)*a.scale*(localTransform.figureScale??1);
  const art=source||unitImage(side,u,v);
  const trialIndex=trialPose?localPoses[side][trialPose].indexOf(art):-1;
  const weaponAxis=trialPose?localTransform.weaponAxes?.[trialIndex]:
    registered?Director.registeredAxis(mf):null;
  const shieldEdge=trialPose==="guard"?localTransform.shieldEdges?.[trialIndex]:null;
  const arrowRelease=["attack","critical","followup"].includes(trialPose)?localTransform.arrowRelease:null;
  const collapse=v.pose==="defeat"&&!trialPose&&!a.poses.defeat&&(!registered||mf?.standby);
  const falling=collapse&&v.hp===0&&(!art||v.poseTime>=.135);
  const sheath=registered?window.ValdiaGear.registered(mf):fittings.get(localBlobs.get(art));
  return {unit:{...v,motionFrame:mf},url:art,registered,mirror,anchorX:anchor,anchorY,scale,local:!!trialPose,weaponAxis,shieldEdge,arrowRelease,collapse,falling,trialPose,trialIndex,sheath,gesture};
}
function impactSample(segment,at=segment.impact){
  const frame=Director.present(compiled,E.evaluate(compiled,at));
  return {frame,layout:frame.layout||E.layoutAt(compiled,frame.time),
    actors:{ally:shotActor(frame,"ally"),enemy:shotActor(frame,"enemy")}};
}
function renderFrame(frame,override=null){
 scheduleAmbientPreview();const seconds=frameExport?frame.time:ambientNow();if(ambientAudioReady&&audioAllowed())startAmbientAudioTimer();
 const layers=!cinema?.active()||Env.hasLayers(scene.environment,FieldView.period(scene));
 if(layers)environmentRenderer.draw(scene.environment,override?.seconds??frame.time,scene.night,reducedFlashes(),$("ambientPreview").checked||playing||poseMode?seconds:frame.time,false,cinema?.active()?{width:960,height:540}:null,FieldView.period(scene));
 tickAmbientAudio(seconds);
 const units=frame.units,shotActors={};
 $("preview").classList.toggle("night",scene.night);
 $("background").dataset.terrain=scene.terrain;
 const common=mediaPlan?.backgrounds.common;
 setImage($("bgImg"),localBackground||scene.assets.background||common?.url||"");$("background").style.filter=!localBackground&&!scene.assets.background&&scene.night&&common?.time==="night"?"none":"";
 const layout=frame.layout||E.layoutAt(compiled,frame.time);
 const cut=layout.chargeTransition&&compiled?.segments[frame.active];
 const streak=cut?Director.travel(compiled,cut,E.motionTime(cut,frame.time),reducedFlashes()).blur:0;
 $("chargeStreakWidth").setAttribute("stdDeviation",(streak*4).toFixed(1)+" 0");
 $("background").hidden=layout.split&&!layout.chargeTransition;
 for(const side of E.SIDES){const b=$(side+"Background"),im=$(side+"BgImg"),a=scene.layout.sides[side];b.hidden=!(layout.split||layout.chargeTransition&&side===layout.chargeActor);b.style.opacity=String(layout.splitOpacity??1);b.style.clipPath=layout[side];b.dataset.terrain=a.terrain==="inherit"?scene.terrain:a.terrain;
  const manual=localSplit[side]||a.background||(a.terrain==="inherit"?(localBackground||scene.assets.background):"");const item=mediaPlan?.backgrounds[side];const source=manual||item?.url||"";b.style.filter=!manual&&scene.night&&item?.time==="night"?"none":"";
  setImage(im,source);im.style.objectPosition=a.x+"% "+a.y+"%";im.style.transformOrigin=a.x+"% "+a.y+"%";const moving=layout.chargeTransition&&side===layout.chargeActor&&layout.chargeScroll>0&&!reducedFlashes(),dir=side==="ally"?-1:1,flow=moving?layout.chargeScrollTime*layout.chargeScroll:0,pan=dir*Math.min(17,flow*5.2);
  im.style.filter=moving&&streak?"url(#chargeStreak)":"";
  b.classList.toggle("charge-flow",moving);b.style.setProperty("--flow-near",dir*flow*280+"px");b.style.setProperty("--flow-far",dir*flow*85+"px");b.style.setProperty("--flow-opacity",moving?String(Math.min(.55,layout.chargeScroll*.28)):"0");
  im.style.transformOrigin=moving?"center center":a.x+"% "+a.y+"%";im.style.transform=moving?"translateX("+pan+"%) scale("+Math.max(1.38,a.zoom)+")":"scale("+a.zoom+")";
 }
 const sky=window.ValdiaBattleEnvironment.skyState(scene.environment);if(sky.cover>0){for(const id of ["background","allyBackground","enemyBackground"]){const node=$(id);const base=node.style.filter|| (scene.night?"brightness(.48) saturate(.75) hue-rotate(12deg)":"");const strength=sky.cover*(sky.mode==="storm"?1:.75);node.style.filter=(base==="none"?"":base+" ")+"saturate("+(1-strength*.82)+") brightness("+(1-strength*.28)+")";}}
 const grade=window.ValdiaBattleEnvironment.backgroundGrade(scene.environment);
 if(grade){for(const id of ["background","allyBackground","enemyBackground"]){const node=$(id),base=node.style.filter||(scene.night?"brightness(.48) saturate(.75) hue-rotate(12deg)":"");node.style.filter=(base==="none"?"":base+" ")+grade;}}

 const divider=$("splitDivider");divider.hidden=!layout.split;divider.style.opacity=String(layout.splitOpacity??1);divider.style.clipPath=layout.divider;divider.style.background=scene.layout.color;
 const terrainFor=side=>E.terrainNames[scene.layout.sides[side].terrain==="inherit"?scene.terrain:scene.layout.sides[side].terrain];
 $text("backgroundLabel",layout.chargeStage==="solo"?"騎兵疾走（全画面）":(layout.split?"左："+terrainFor("ally")+" ／ 右："+terrainFor("enemy"):E.terrainNames[scene.terrain])+"／"+(scene.night?"夜":"昼"));
 $("world").style.transform="translateX("+frame.camera.shake+"px) scale("+frame.camera.zoom+")";
 let attackTrace="";
 for(const side of E.SIDES){
  const shot=shotActors[side]=shotActor(frame,side,override);
  const {unit:v,registered:source,url:art,mirror,anchorX:anchor,anchorY,scale,trialPose}=shot;
  const u=scene.units[side],actor=$(side+"Actor"),hud=$(side+"Hud"),img=actor.querySelector("img"),dummy=actor.querySelector(".dummy");
  actor.style.left=(v.x*100)+"%";actor.style.top=(v.y*100)+"%";actor.style.opacity=String(v.opacity);actor.dataset.pose=v.pose;hud.style.opacity=layout.chargeTransition&&side!==layout.chargeActor?String(layout.chargeTargetOpacity):"1";
  Object.assign(img.style,{left:"50%",top:"100%",bottom:"auto",height:(78*scale)+"%",width:"auto",maxWidth:"none",objectFit:"contain",transformOrigin:"center center",transform:"translate("+(-anchor*100)+"%,"+(-anchorY*100)+"%) scaleX("+(mirror?-1:1)+")"});
  dummy.style.height=(78*clamp(scale,.3,2))+"%";dummy.textContent=sideLabel(side);
  if(["hit","evade","guard"].includes(v.pose)&&(override?.side===side||compiled?.segments[frame.active]?.target===side)){const name=localBlobs.get(art)?.name;attackTrace=(override?"単体確認":(frame.active+1)+"件目")+"｜"+sideLabel(side)+"・"+poseLabel(v.pose)+"｜"+(name||(source?"モーション定義画像":art?"参照画像":"仮表示"));}
  if(!attackTrace&&["attack","followup","critical"].includes(v.pose)&&(override?.side===side||compiled?.segments[frame.active]?.actor===side)){const event=compiled?.segments[frame.active],name=localBlobs.get(art)?.name;attackTrace=(override?"単体確認":(frame.active+1)+"件目・"+Q.eventLabel(compiled.scene.strikes,frame.active))+"｜"+sideLabel(side)+"・"+poseLabel(v.pose)+"｜"+(name|| (source?"モーション定義画像":art?"参照画像":"仮表示"));}
  if(!art){img.style.transform="translate(-50%,-100%) scaleX("+(side==="enemy"?-1:1)+")";dummy.textContent=sideLabel(side)+"（仮）"}spriteSwap.set(img,art||provisionalArt(side,"battle"),dummy);if(trialPose)spriteSwap.warm(actor.querySelector("img"),localPoses[side][trialPose]);
  actor.querySelector(".pose").textContent=poseLabel(v.pose);
  hud.querySelector("strong").textContent=u.name+" ｜ "+(scene.motion?.enabled?E.templates[scene.motion.sides[side].weapon].label:u.weapon);
  const bars=hud.querySelectorAll(".meter i");bars[0].style.width=(v.hp/u.maxHp*100)+"%";bars[1].style.width=(u.maxSp?v.sp/u.maxSp*100:0)+"%";
  hud.querySelector("small").textContent="HP "+v.hp+"/"+u.maxHp+"　SP "+v.sp+"/"+u.maxSp;
 }
 $text("attackTrace",attackTrace);
 const fx=$("effect"),f=override||frame.effect?.kind!=="projectile"?null:frame.effect;fx.hidden=!f;fx.style.display=f?"block":"none";
 if(f){fx.className="effect "+f.kind;fx.style.left=(f.x*100)+"%";fx.style.top=(f.y*100)+"%";fx.style.opacity=String(f.opacity);fx.textContent=f.kind==="projectile"?"":f.kind==="miss"?"MISS":f.kind==="guard"?"防御 "+f.damage:f.kind==="critical"?"必殺 "+f.damage:String(f.damage);if(f.kind==="projectile")fx.style.background=f.style==="magic"?"#b8c6ff":"#fff1a9";else fx.style.background=""}
 const damage=override?{}:E.damageAt(compiled,frame.time);
  for(const side of E.SIDES){const d=damage[side],n=$(side+"Damage"),u=units[side];n.hidden=!d;if(d){n.className="effect damage-label "+d.kind;n.style.left=u.x*100+"%";n.style.top=(u.y-.31)*100+"%";n.style.opacity=String(d.opacity);n.textContent=d.kind==="miss"?"MISS":d.kind==="guard"?"防御 "+d.damage:d.kind==="critical"?"必殺 "+d.damage:String(d.damage)}}
  const line=override?null:lineAt(frame.time);
 $("battleLine").hidden=!line;
 if(line){$text("battleLineName",line.name);$text("battleLineText",line.text);battleFaceFx=portraitFxValue(line.side,frame.time);battleFaceCharacter=scene.motion.sides[line.side].character;setImage($("battleLinePortrait"),line.portrait||"",$("battleLinePlaceholder"))}else{battleFaceFx=null;battleFaceCharacter="";setImage($("battleLinePortrait"),"",$("battleLinePlaceholder"))}
 const face=window.ValdiaDialogueFace;
 const performanceRate=Number($("speed").value)||1;
 const speaking=Track.portraitCue(readings,line,frame.time,performanceRate);
 const bodyVoice=override||reducedFlashes()?null:Track.bodyCue(readings,'ally',frame.time,performanceRate);
 const pose=face.frame(battleFaceCharacter,line,frame.time,speaking,reducedFlashes());
 face.layer($("battleLineFacePose"),$("battleLinePortrait"),pose);
 paintBattlePortraitFx();if($("portraitFxPanel").open)paintSpeechPortraitFx();
 drawMedia(frame,override);drawReaction(frame,override);
 if(cinema?.active())renderCinema(frame,shotActors,line,damage,layout,layers,speaking,pose,bodyVoice);
 else cinema?.stage?.figures({E,scene,compiled,frame,layout,actors:shotActors,impactSample,preview:override?.side,
   line,speaking,bodyVoice,reduced:reducedFlashes(),stats:{ally:liveConfig("ally",frame.time),enemy:liveConfig("enemy",frame.time)}});
 $text("phase",override?"ポーズ確認： "+sideLabel(override.side)+" "+poseLabel(override.pose):frame.phase+(frame.hitStopping?"（ヒットストップ）":"")+(frame.active>=0?" ／ "+(frame.active+1)+"件目":""));
}
function showTime(){
 if(!compiled)return;
 t=clamp(t,0,compiled.duration);
 const frame=Director.present(compiled,E.evaluate(compiled,t));t=frame.time;renderFrame(frame);
 $("seek").value=String(t);$text("clock",t.toFixed(2)+" / "+compiled.duration.toFixed(2)+" 秒");
 $("timeline").querySelectorAll(".playhead").forEach(p=>p.style.left=(t/compiled.duration*100)+"%");
}
function seekTo(seconds){stop();if(!compiled)return;t=clamp(Number(seconds)||0,0,compiled.duration);if(mediaCursor){mediaCursor.reset();mediaCursor.seek(t)}showTime()}
function playReactionSound(choice,delay=0,anchor){
 if(choice.sound==="url"&&choice.url){try{const a=new Audio(choice.url);a.volume=Number($("filmVolume").value)/200;a.playbackRate=clamp(Number($("speed").value)||1,.5,4);mediaSounds.add(a);a.onended=()=>mediaSounds.delete(a);a.play().catch(()=>mediaSounds.delete(a))}catch(_){}}
 else if(choice.sound!=="none")reactionAudio.play(choice.sound,Number($("speed").value)||1,choice,delay,anchor)
}
function cueSound(from,to,anchor){
 if(!compiled)return;
 mediaCursor?.advance(to);if(!$("soundOn").checked||document.hidden)return;
 const speed=Number($("speed").value)||1;
 // An AudioContext keeps playing even when a paint or image decode is slow.
 // Queue a short stretch on that same clock and cancel it on any seek.
 const horizon=anchor==null?to:to+.22*speed;
 for(const c of liveScore){
   if(c.time>horizon)break;
   if(c.clip&&scheduledThrough<0&&c.time<=from){
     const offset=(from-c.time)/(c.sound==="horseCall"?Math.min(1,speed):speed);
     if(offset<c.clip.duration)playReactionSound({...c,offset},0,anchor);
   }else if(c.sound==="url"){
     if(c.time>from&&c.time<=to)playReactionSound(c);
   }else if(anchor!=null&&c.time>Math.max(scheduledThrough,from))playReactionSound(c,(c.time-to)/speed,anchor);
 }
 scheduledThrough=horizon;
}
function loop(stamp){
 if(!playing||!compiled)return;
 if(!lastStamp)lastStamp=stamp;
 const prev=t,clock=$("soundOn").checked?reactionAudio.now():null;
 const dt=clock!=null&&lastAudioTime!=null?Math.max(0,clock-lastAudioTime):clamp((stamp-lastStamp)/1000,0,.25);
 lastStamp=stamp;lastAudioTime=clock;
 t=Math.min(compiled.duration,t+dt*Number($("speed").value));cueSound(prev,t,clock);showTime();
 if(t>=compiled.duration){playing=false;lastStamp=0;raf=0;stopAudio(false);cinema?.playing(false);if(cinema?.loop()){play();return}scheduleAmbientPreview();return}raf=requestAnimationFrame(loop);
}
async function soundReady(){
 if(["idle","loading"].includes(reactionAudio.status()))$text("filmAudioStatus","戦闘音を読み込んでいます…");
 const ok=await reactionAudio.unlock();
 const mode=ok?reactionAudio.status():"blocked";
 $("filmSound").dataset.bank=mode;
 $("filmAudioRetry").hidden=mode==="ready";
 $text("filmAudioStatus",!ok?"この端末で音声を有効にできませんでした。":mode==="ready"?"戦闘音を読み込みました。":"戦闘音を読み込めないため、簡易音で再生します。");
 return ok;
}
$("filmAudioRetry").onclick=()=>{reactionAudio.retry();$("filmAudioRetry").hidden=true;soundReady()};
function play(){
 if(!compiled||draftBusy||loadingCatalog)return;
 stop();const ticket=playTicket;
 if(t>=compiled.duration){t=0;mediaCursor?.reset()}
 liveScore=battleScore(Number($("speed").value)||1);
 mediaCursor?.seek(t);playing=true;syncRumble();showTime();
 const begin=()=>{if(ticket===playTicket&&playing)raf=requestAnimationFrame(loop)};
 if($("soundOn").checked)soundReady().then(begin);else begin();
}
function renderTimeline(){
 const root=$("timeline");root.replaceChildren();$("ruler").replaceChildren();
 if(!compiled)return;
 const [left,right]=window.ValdiaPanorama.terrains(scene);
 $("filmLeft").value=left;$("filmRight").value=right;$("filmCamera").value=scene.layout.mode;
 $("filmWeather").value=scene.environment.weather;
 $("filmPeriod").value=FieldView.period(scene);$("night").value=periodValue(scene);
 $("filmMatch").disabled=left===right&&scene.terrain===left&&E.SIDES.every(id=>scene.layout.sides[id].terrain==="inherit");
 for(let i=0;i<=5;i++)$("ruler").append(el("span",{text:(compiled.duration*i/5).toFixed(1)+"s"}));
 const tracks=[["ally","味方"],["enemy","敵"],["fx","効果"],["stop","停止"],["camera","カメラ"],["sound","効果音"],["hp","HP/SP"]];
 const lanes={};
 for(const [id,name] of tracks){const lane=el("div",{class:"lane"});lanes[id]=lane;const row=el("div",{class:"track"},[el("span",{class:"track-name",text:name}),lane]);root.append(row);lane.addEventListener("click",e=>{if(e.target.closest(".clip"))return;const rect=lane.getBoundingClientRect();seekTo((e.clientX-rect.left)/rect.width*compiled.duration)})}
 function clip(track,start,end,name,s,extra=""){
  const lane=lanes[track],w=Math.max(.25,(end-start)/compiled.duration*100),b=el("button",{type:"button",class:"clip "+extra+(selected===s.index?" chosen":""),text:name,title:(s.index+1)+". "+name+" "+start.toFixed(2)+"–"+end.toFixed(2)+"秒",style:{left:(start/compiled.duration*100)+"%",width:w+"%"}});
  b.addEventListener("click",e=>{e.stopPropagation();selected=s.index;renderStrikes();renderTimeline();seekTo(start)});lane.append(b)
 }
 for(const s of compiled.segments){const eventName=Q.eventLabel(compiled.scene.strikes,s.index),style=s.actor==="enemy"?"enemyclip":"";if(s.weaponMotion){const w=s.weaponMotion,readyEnd=s.start+w.ready/1000;clip(s.actor,s.start,readyEnd,"構え",s,style);if(s.launch>readyEnd)clip(s.actor,readyEnd,s.launch,"踏込",s,style);if(s.release>s.launch)clip(s.actor,s.launch,s.release,eventName,s,style);clip(s.actor,s.release,s.settle,eventName+"・反応",s,style)}else{clip(s.actor,s.start,s.launch,"構え",s,style);clip(s.actor,s.launch,s.impact,s.style==="melee"?"突撃":"発射",s,style);clip(s.actor,s.impact,s.settle,eventName,s,style)}clip(s.actor,s.settle,Director.returnAt(s)+s.hitStopSeconds,"復帰",s,style);
  const targetStyle=s.target==="enemy"?"enemyclip":"";
  if(s.fall){
   clip(s.target,s.impact,s.fall.knee,"崩れ",s,targetStyle);
   clip(s.target,s.fall.knee,s.fall.weapon,"膝",s,targetStyle);
   clip(s.target,s.fall.weapon,s.fall.body,"倒れ込み",s,targetStyle);
   clip(s.target,s.fall.body,s.fall.end,"着地",s,targetStyle);
  }else clip(s.target,s.impact-(s.weaponMotion?.lead||0)/1000,s.settle,s.outcome==="miss"?"回避":s.outcome==="guard"?"防御":"被弾",s,targetStyle);
  if(s.style!=="melee")clip("fx",s.release??s.launch,s.impact,"飛翔",s,"fx");
  clip("fx",s.impact,s.settle,labels[s.outcome],s,"fx");if(s.hitStopSeconds>0)clip("stop",s.impact,s.impact+s.hitStopSeconds,Math.round(s.hitStopSeconds*1000)+"ms",s,"fx");if(s.camera>0&&s.outcome!=="guard")clip("camera",s.impact,s.settle,s.outcome==="miss"?"ズーム":"ズーム・振動",s,"sfx");
  for(const c of score.filter(c=>c.index===s.index))clip("sound",c.time,Math.min(compiled.duration,c.time+(c.kind==="impact"?.3:.12)),c.label||(R.actions[c.action]||labels[s.outcome])+"音",s,"sfx");
  if(s.spCost)clip("hp",s.start,Math.min(s.launch,s.start+.3),"SP -"+s.spCost,s,"hp");
  clip("hp",s.impact,s.settle,"HP -"+(s.before.hp[s.target]-s.after.hp[s.target]),s,"hp");
 }
 for(const lane of Object.values(lanes))lane.append(el("div",{class:"playhead",style:{left:(t/compiled.duration*100)+"%"}}));
}
function previewTrack(side,pose,urls){
 const meta=localMeta[side][pose],ms=localFrameMs[side][pose]||120;
 const track=P.track(urls,ms,meta);
 if(track&&meta?.dismount)track.dismount=true;
 if(track&&pose==="defeat"&&urls.length===window.ValdiaModel.fall.last+1){
   const times=meta?.durations||urls.map(()=>ms);
   track.contacts=times.map((_,i)=>times.slice(0,i).reduce((a,b)=>a+b,0));
 }
 return track;
}
function localTracks(){
 return Object.fromEntries(E.SIDES.map(side=>{
   const tracks=Object.fromEntries(Object.entries(localPoses[side]).map(([pose,urls])=>[pose,previewTrack(side,pose,urls)]));
   // Manually assigned defence drawings don't inherit the shared cel's lead.
   for(const pose of ["guard","evade"]){
     const a=scene.assets[side].poses[pose];
     if(a&&!tracks[pose])tracks[pose]=P.track(a.frames,a.frameMs);
   }
   return [side,tracks];
 }));
}
function rebuild(){
 stop();const corrected=Q.normalizeOrder(scene.strikes);if(corrected.changed){scene.strikes=corrected.strikes;$text("quickStatus","攻撃順を修正しました。追撃は最初の攻撃には設定できません。");}
 try{const tracks=localTracks();compiled=E.compile(scene,Object.fromEntries(E.SIDES.map(side=>[side,localPoses[side].followup?.length*(localFrameMs[side].followup||120)])),Object.fromEntries(E.SIDES.map(side=>[side,localPoses[side].attack?.length*(localFrameMs[side].attack||120)])),Object.fromEntries(E.SIDES.map(side=>[side,Object.fromEntries(["hit","evade","guard"].map(p=>[p,localPoses[side][p]?.length*(localFrameMs[side][p]||120)]))])),tracks);
 if(screening)Track.fit(compiled,lineAt,screening.voices(),!!Cast.cast(scene)?.ai);
 Director.extend(compiled,tracks);
 if(screening)Track.finish(compiled,lineAt,screening.voices());
 readings=Track.plan(compiled,lineAt,screening?.voices()||new Map());
 scene=compiled.scene;rebuildMedia();cinema?.issue("");$text("error","");$("seek").max=String(compiled.duration);t=clamp(t,0,compiled.duration);const f=compiled.final;$text("result","確定結果（仮データ）：味方 HP "+f.hp.ally+" / SP "+f.sp.ally+"　敵 HP "+f.hp.enemy+" / SP "+f.sp.enemy);renderTimeline();showTime();}
 catch(err){cinema?.issue(err.message||String(err));compiled=null;stopAmbientAudio();mediaPlan=null;mediaCursor=null;actionSoundPlan=[];clearMediaNodes();$("reactionFlash").hidden=true;$text("error",err.message||String(err));$text("result","入力を修正すると再生できます。");$("timeline").replaceChildren();$("ruler").replaceChildren();}
 for(const id of ["play","pause","rewind","skip","seek","download","draftSave","posePreview"])$(id).disabled=!compiled;updateChargePreview();renderQuick();if(corrected.changed)renderStrikes();if(compiled)persistDraft();
}
function editUnit(side){
 const root=$(side+"Fields"),u=scene.units[side];root.replaceChildren();const g=el("div",{class:"grid2"});root.append(g);
 function f(label,key,opts={}){field(g,label,u[key],opts,v=>{scene.units[side][key]=v;rebuild()})}
 f("名前","name",{maxLength:120});f("武器","weapon",{maxLength:120});f("開始HP","hp",{type:"number",min:1,max:9999});f("最大HP","maxHp",{type:"number",min:1,max:9999});f("開始SP","sp",{type:"number",min:0,max:9999});f("最大SP","maxSp",{type:"number",min:0,max:9999});f("身長(cm)","heightCm",{type:"number",min:50,max:500,step:.1});
}
function setTechnique(i,action){
 const s=scene.strikes[i];
 if(!s||!scene.motion.enabled)return;
 const allowed=Speech.techniqueFor(scene.motion.sides[s.actor],s);
 if(allowed&&action===allowed)s.technique=allowed;else delete s.technique;
 selected=i;rebuild();renderStrikes();renderTimeline();
 const seg=compiled?.segments[i];
 if(seg)seekTo(seg.technique?Director.techniqueWindow(seg).wind:seg.impact);
}
function setShooting(i,stance){
 const s=scene.strikes[i];
 if(!s||s.attackKind==="followup"||!scene.motion.enabled||scene.motion.sides[s.actor].weapon!=="bow"||
    Director.mounted(scene,s.actor,s))return;
 if(stance==="snipe")s.shooting="snipe";else delete s.shooting;
 selected=i;rebuild();renderStrikes();renderTimeline();
 const segment=compiled?.segments[i];
 if(segment)seekTo(Director.shotWindow(segment,scene.motionSpeed.attack).aim);
}
function renderStrikes(){
 const root=$("strikeList");root.replaceChildren();selected=clamp(selected,0,Math.max(0,scene.strikes.length-1));
 scene.strikes.forEach((s,i)=>{const b=el("button",{type:"button",class:i===selected?"selected":"",text:(i+1)+". "+sideLabel(s.actor)+"・"+Q.eventLabel(scene.strikes,i)+" ／ "+(scene.motion?.enabled?E.templates[scene.motion.sides[s.actor].weapon].label:labels[s.style])+"・"+labels[s.outcome]+(s.approach==="charge"?"・突撃":"")+" ／ "+s.damage+"ダメージ"});b.addEventListener("click",()=>{selected=i;renderStrikes();renderTimeline();if(compiled)seekTo(compiled.segments[i].start)});root.append(b)});
 if(!scene.strikes.length)root.append(el("div",{class:"muted",text:"攻撃がありません。＋攻撃追加で作成できます。"}));
 $("removeStrike").disabled=!scene.strikes.length;$("upStrike").disabled=selected===0||!scene.strikes.length;$("downStrike").disabled=selected>=scene.strikes.length-1;$("addStrike").disabled=scene.strikes.length>=32;
 const form=$("strikeFields");form.replaceChildren();if(!scene.strikes.length)return;
 const s=scene.strikes[selected],g=el("div",{class:"grid2",style:{marginTop:"8px"}});form.append(g);
 const move=scene.motion?.enabled&&Speech.techniqueFor(scene.motion.sides[s.actor],s);
 if(move){
   field(g,"攻撃動作",s.technique??"normal",{items:[["normal","標準"],[move,M.techniques[move].label]]},v=>setTechnique(selected,v));
 }
 if(scene.motion?.enabled&&s.attackKind!=="followup"&&scene.motion.sides[s.actor].weapon==="bow"&&!Director.mounted(scene,s.actor,s)){
  field(g,"射撃の構え",s.shooting??"standing",{items:[["standing","立ち撃ち"],["snipe","狙撃・しゃがみ撃ち"]]},v=>setShooting(selected,v));
 }
 function f(label,key,opts={}){field(g,label,s[key],opts,v=>{const a=scene.strikes[selected];a[key]=v;if(key==="outcome"&&v==="miss")a.damage=0;rebuild();renderStrikes();const seg=compiled?.segments[selected];if(seg&&key==="outcome")seekTo(seg.impact+Math.min(.18,(seg.settle-seg.impact)*.5))})}
 f("攻撃側","actor",{items:E.SIDES.map(v=>[v,sideLabel(v)])});field(g,"攻撃種別",s.attackKind??"normal",{items:Q.canFollowup(scene.strikes,selected)?[["normal","通常・反撃"],["followup","追撃"]]:[["normal",selected===0?"初撃（通常攻撃）":"反撃（通常攻撃）"]]},v=>{if(v==="followup"&&Q.canFollowup(scene.strikes,selected)){scene.strikes[selected].attackKind=v;delete scene.strikes[selected].approach;}else delete scene.strikes[selected].attackKind;rebuild();renderStrikes()});f("攻撃方式","style",{items:E.STYLES.map(v=>[v,labels[v]])});f("判定結果","outcome",{items:E.OUTCOMES.map(v=>[v,labels[v]])});f("確定ダメージ","damage",{type:"number",min:0,max:9999});f("消費SP","spCost",{type:"number",min:0,max:9999});f("カメラ強度","camera",{type:"number",min:0,max:2,step:.1});
 field(g,"接近演出（共通方式・近接）",s.approach??"normal",{items:[["normal","通常"],["charge","騎兵突撃（走り込み）"]]},v=>{if(v==="charge"&&scene.strikes[selected].attackKind!=="followup")scene.strikes[selected].approach=v;else delete scene.strikes[selected].approach;rebuild();renderStrikes()});
 form.append(el("h3",{text:scene.motion?.enabled?"手動方式用の動作時間（共通方式では未使用）":"動作の時間（秒）"}));const times=el("div",{class:"grid2"});form.append(times);
 for(const [k,label] of Object.entries(timingLabels))field(times,label,s.timing[k],{type:"number",min:.05,max:10,step:.05},v=>{scene.strikes[selected].timing[k]=v;rebuild();renderStrikes()});
 form.append(el("h3",{text:"戦闘セリフ・顔画像（任意）"}));
 for(const [phase,label] of [["attack","攻撃開始・反撃側"],["reaction","被弾・防御・回避側"]]){
  const line=s.dialogue?.[phase]??{};
  for(const [key,title,maxLength] of [["text",label+"のセリフ",240],["portrait",label+"の顔画像参照",1024]]){
   field(form,title,line[key]??"",{maxLength,placeholder:key==="portrait"?"相対パスまたはHTTPS":""},v=>{const a=scene.strikes[selected];a.dialogue??={};a.dialogue[phase]??={};a.dialogue[phase][key]=v;rebuild();renderStrikes()});
  }
 }
 field(form,"効果音の参照パス",s.sound||"",{placeholder:"assets/sword-hit.ogg"},v=>{scene.strikes[selected].sound=v.trim();rebuild();renderStrikes()});
}
function renderAssetFields(){
 const a=scene.assets[$("assetSide").value],p=a.poses[$("assetPose").value],meta=localMeta[$("assetSide").value][$("assetPose").value]||a;
 $("bgRef").value=scene.assets.background;$("assetFacing").value=meta.facing;$("assetScale").value=a.scale;$("anchorX").value=meta.anchorX;$("anchorY").value=meta.anchorY;$("poseRefs").value=p?.frames?.join("\n")||"";$("frameMs").value=localFrameMs[$("assetSide").value][$("assetPose").value]||p?.frameMs||120;$("poseRefs").disabled=!E.POSES.includes($("assetPose").value);
 const side=$("assetSide").value,pose=$("assetPose").value,local=localPoses[side][pose],sharedPose=window.ValdiaSpriteSwap.localPose(localPoses[side],pose,!a.poses[pose]);$text("localAssetStatus",(local?.length?local.length+"枚の端末PNGを仮登録済み（"+local.map(u=>localBlobs.get(u)?.name||"PNG").join(" → ")+"）。":sharedPose?"端末PNGは"+poseLabel(sharedPose)+"と共用中。":"このポーズの端末PNGは未登録。")+(localBackground?" 仮背景あり。":""));
}
function renderSplitFields(){
 const l=scene.layout,side=$("splitSide").value||"ally",a=l.sides[side];
 $("layoutMode").value=l.mode;$("splitAngle").value=l.angle;$("splitWidth").value=l.width;$("splitColor").value=l.color;$("splitTerrain").value=a.terrain;$("splitRef").value=a.background;$("splitZoom").value=a.zoom;$("splitX").value=a.x;$("splitY").value=a.y;
 $text("splitStatus",localSplit[side]?"選択側の仮背景あり（JSON保存対象外）":"選択側の仮背景なし");
}
function renderAll(){
 renderSplitFields();renderMotionFields();renderEnvironmentFields();renderPortraitFxFields();
 $("title").value=scene.title;$("terrain").value=scene.terrain;$("night").value=periodValue(scene);
 for(const side of E.SIDES)editUnit(side);
 renderStrikes();renderAssetFields();rebuild()
}
function revokeLocal(){cinema?.stage.trim();for(const side of E.SIDES){releaseURL(localSplit[side]);localSplit[side]=""}releaseURL(localBackground);localBackground="";for(const side of E.SIDES)for(const arr of Object.values(localPoses[side]))for(const url of arr)releaseURL(url);localPoses={ally:{},enemy:{}};localFrameMs={ally:{},enemy:{}};localMeta={ally:{},enemy:{}}}
function acceptScene(raw){const valid=E.compile(withHitStopDefaults(raw));stop();revokeLocal();draftAssetVersion="none";draftBlocked=false;motionAssets?.clear();scene=valid.scene;selected=0;t=0;renderAll()}
function download(){if(!compiled)return;const blob=new Blob([JSON.stringify(compiled.scene,null,2)+"\n"],{type:"application/json"}),url=URL.createObjectURL(blob),a=el("a",{href:url,download:"valdia-battle-presentation.json"});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status("シーンJSONを書き出しました。端末の仮画像は含みません。")}
async function importFile(file){if(!file)return;try{if(file.size>1024*1024)throw Error("JSONは1MB以内にしてください");const raw=JSON.parse(await file.text());E.compile(raw);if(Draft.imageCount(draftImages())&&!confirm("通常のシーンJSONには端末仮画像が含まれません。現在の仮画像を解除しますか？ 制作パックなら画像も復元できます。"))return;acceptScene(raw);status("JSONを読み込みました。")}catch(e){status("読込失敗： "+e.message)}}
const Bundle=window.ValdiaProductionBundle;
function bundleStatus(t){$text("bundleStatus",t)}
let bundleBusy=false;
function bundleButtons(busy){bundleBusy=busy;$("bundleSave").disabled=busy;$("bundleLoad").disabled=busy}
$("bundleSave").onclick=async()=>{
 if(bundleBusy||draftBusy||!draftReady||!compiled)return;
 if(draftBlocked||speechLoadFailed){bundleStatus("保存データの復元を先に行ってください。欠けた画像・セリフは書き出しません。");return}
 const snapshot=E.normalize(compiled.scene),images=draftImages(),speech=Speech.normalizeSpeech(speechLibrary);
 bundleButtons(true);bundleStatus("制作パックを作成中…");
 try{
  const pack=await Bundle.write(snapshot,images,speech,E.normalize,Speech.normalizeSpeech,P);
  const blob=new Blob([JSON.stringify(pack)],{type:"application/json"});if(blob.size>Bundle.MAX_JSON)throw Error("制作パックが大きすぎます");
  const name=(snapshot.title||"戦闘").replace(/[\\/:*?"<>|]/g,"-").slice(0,80);
  const url=URL.createObjectURL(blob),link=el("a",{href:url,download:"valdia-battle-"+name+".json"});document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  bundleStatus("画像・設定・セリフ入り制作パックを書き出しました。正式登録はしていません。");
 }catch(e){bundleStatus("出力失敗："+e.message)}finally{bundleButtons(false)}
};
$("bundleLoad").onclick=()=>{if(!bundleBusy&&!draftBusy&&draftReady)$("bundleFile").click()};
$("bundleFile").onchange=async e=>{
 const file=e.target.files[0];e.target.value="";if(!file||bundleBusy||draftBusy||!draftReady)return;
 const previous=scene,version=draftAssetVersion,previousSpeech=speechLibrary;
 bundleButtons(true);bundleStatus("画像と設定を検証中…");
 try{
  if(file.size>Bundle.MAX_JSON)throw Error("制作パックは66MB以内");
  const next=await Bundle.read(JSON.parse(await file.text()),s=>E.normalize(withHitStopDefaults(s)),Speech.normalizeSpeech,P,decodePreviewPNG);
  E.compile(next.scene);
  if(scene!==previous||draftAssetVersion!==version||speechLibrary!==previousSpeech||draftBusy)throw Error("編集中の内容が変わったため中止しました");
  const ids=Object.keys(next.speech.profiles);
  if(ids.length&&speechLoadFailed)throw Error("端末セリフの復元が必要です");
  if(!confirm("「"+next.scene.title+"」の制作パック（画像"+next.count+"枚）を読み込みます。現在のシーン・端末仮画像を置換し、パック内の人物セリフ"+ids.length+"人分を更新します。他人物のセリフ・正式素材は保持します。続けますか？")){bundleStatus("読込を中止しました。");return}
  if(ids.length)persistSpeech(Speech.normalizeSpeech({...speechLibrary,profiles:{...speechLibrary.profiles,...next.speech.profiles}}));
  stop();revokeLocal();motionAssets?.clear();scene=next.scene;installDraftImages(next.images);assetVersion();draftBlocked=false;selected=0;t=0;renderAll();switchSpeechPerson(speechPerson);bundleStatus("制作パックを復元しました。正式素材・本編は変更していません。");
 }catch(err){bundleStatus("読込失敗："+err.message)}finally{bundleButtons(false)}
};
function addStrike(){
 const i=scene.strikes.length?selected+1:0;let pos=i;
 if(compiled){const lethal=compiled.segments.findIndex(s=>!s.after.hp[s.target]);if(lethal>=0)pos=Math.min(pos,lethal)}
 const actor=scene.strikes[pos-1]?.actor==="ally"?"enemy":"ally";
 scene.strikes.splice(pos,0,{actor,style:"melee",outcome:"hit",damage:0,spCost:0,timing:{...E.defaults},sound:"",camera:1});selected=pos;rebuild();renderStrikes();renderTimeline()
}
function moveStrike(delta){const next=selected+delta;if(next<0||next>=scene.strikes.length)return;const [s]=scene.strikes.splice(selected,1);scene.strikes.splice(next,0,s);selected=next;rebuild();renderStrikes();renderTimeline()}
function applyAsset(){
 const side=$("assetSide").value,pose=$("assetPose").value,a=scene.assets[side];
 const meta={facing:$("assetFacing").value,anchorX:Number($("anchorX").value),anchorY:Number($("anchorY").value)};
 if(!Q.metadata(meta)){status("足元と向きを確認してください。");return false}a.scale=Number($("assetScale").value);if(localPoses[side][pose]?.length)localMeta[side][pose]={...localMeta[side][pose],...meta};else Object.assign(a,meta);
 const refs=$("poseRefs").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),ms=Number($("frameMs").value);
 if(!Number.isInteger(ms)||ms<40||ms>3000){status("フレーム間隔は40〜3000msにしてください。");return false}
 if(localPoses[side][pose]){if(ms!==localFrameMs[side][pose])delete localMeta[side][pose].durations;localFrameMs[side][pose]=ms;assetVersion()}
 if(E.POSES.includes(pose)){if(refs.length)a.poses[pose]={frames:refs,frameMs:Number($("frameMs").value)};else delete a.poses[pose]}
 rebuild();if(compiled)status("素材設定を反映しました。");return !!compiled;
}
function clearLocalPose(side,pose){for(const u of localPoses[side][pose]||[])releaseURL(u);delete localPoses[side][pose];delete localFrameMs[side][pose];delete localMeta[side][pose]}
function startPosePreview(side,pose){
 if(!compiled)return;
 if(pose==="sheathe"&&(side!=="ally"||!localPoses.ally.sheathe?.length||
   localMeta.ally.sheathe?.stowActor!==scene.motion.sides.ally.character)){
   const msg="納刀はこの人物用の連番を登録後に再生できます。標準の動きは演出プレビューの「動作比較」で確認できます。";
   $text("quickStatus",msg);$text("localAssetStatus",msg);return;
 }
 stop();const base=E.evaluate(compiled,0),choice=quickChoice(side,pose);
 poseMode={side,pose,start:performance.now()};
 function draw(stamp){if(!poseMode)return;const seconds=Math.max(0,(stamp-poseMode.start)/1000),motionFrame=choice&&W?W.sample(choice,pose,seconds*1000,side,!["idle","ready","move"].includes(pose),pose==="move"):null;renderFrame(base,{side,pose,seconds,motionFrame});raf=requestAnimationFrame(draw)}raf=requestAnimationFrame(draw)
}
function previewPose(){
 if(!compiled||!applyAsset())return;
 startPosePreview($("assetSide").value,$("assetPose").value)
}
options($("splitTerrain"),[["inherit","共通地形と同じ"],...Object.entries(E.terrainNames)]);
for(const [id,side] of [["filmLeft","ally"],["filmRight","enemy"]]){
 options($(id),Object.entries(E.terrainNames));
 $(id).onchange=()=>{scene.layout.sides[side].terrain=$(id).value===scene.terrain?"inherit":$(id).value;changeLandscape()};
}
function changeLandscape(){
 $("terrain").value=scene.terrain;
 renderSplitFields();rebuild();warmShot();
}
$("filmCamera").onchange=()=>{scene.layout.mode=$("filmCamera").value;changeLandscape()};
options($("filmWeather"),Array.from($("envWeather").options,o=>[o.value,o.text]));
options($("filmPeriod"),Object.entries(FieldView.times));
$("filmPeriod").onchange=()=>{FieldView.setTime(scene,$("filmPeriod").value);rebuild()};
function mapLighting(target,view){
 FieldView.setTime(target,view.timeOfDay);
 if(view.weather)Object.assign(target.environment,window.ValdiaBattleMotion.environmentFromMap(view.weather));
}
$("filmMapLoad").onclick=()=>$("filmMapFile").click();
$("filmMapFile").onchange=async()=>{
 const input=$("filmMapFile"),file=input.files?.[0];input.value="";
 if(!file)return;
 const before=scene;
 try{
   if(file.size>12*1024*1024)throw Error("マップ・ステージJSONは12MBまでです。");
   const view=FieldView.read(JSON.parse(await file.text()));
   if(before!==scene)return;
   mapLighting(scene,view);renderEnvironmentFields();rebuild();
   cinema.hint("マップの時間帯と天候を反映しました。左右の地形はそのままです。");
 }catch(e){cinema.hint(e instanceof SyntaxError?"マップ・ステージJSONの内容を確認してください。":e.message)}
};
$("filmWeather").onchange=()=>{
 $("envWeather").value=$("filmWeather").value;
 $("envWeather").dispatchEvent(new Event("change"));
};
$("filmMatch").onclick=()=>{
 scene.terrain=$("filmLeft").value;
 for(const side of E.SIDES)scene.layout.sides[side].terrain="inherit";
 changeLandscape();
};
for(const [id,key,num] of [["layoutMode","mode",false],["splitAngle","angle",true],["splitWidth","width",true],["splitColor","color",false]])$(id).addEventListener("change",()=>{scene.layout[key]=num?Number($(id).value):$(id).value;rebuild()});
$("splitSide").addEventListener("change",renderSplitFields);
for(const [id,key,num] of [["splitTerrain","terrain",false],["splitRef","background",false],["splitZoom","zoom",true],["splitX","x",true],["splitY","y",true]])$(id).addEventListener("change",()=>{scene.layout.sides[$("splitSide").value||"ally"][key]=num?Number($(id).value):$(id).value.trim();rebuild()});
$("splitFile").addEventListener("change",e=>{const f=e.target.files[0],side=$("splitSide").value||"ally";if(!f)return;stop();releaseURL(localSplit[side]);localSplit[side]=localURL(f);assetVersion();renderSplitFields();showTime();persistDraft();e.target.value=""});
$("clearSplitFile").onclick=()=>{const side=$("splitSide").value||"ally";releaseURL(localSplit[side]);localSplit[side]="";assetVersion();renderSplitFields();showTime();persistDraft()};
// Guided view rearranges existing panel nodes, not copies: controls, listeners and
// unsaved values remain intact when switching back to the familiar column view.
const guideOrder=["scenePanel","motionPanel","strikePanel","environmentPanel","previewPanel","timelinePanel","mediaPanel","speechPanel","assetPanel","savePanel"];
const guideLayout=$("editorLayout"),guideHomes=new Map();
for(const id of guideOrder){const node=$(id),marker=document.createComment("guide-home:"+id);node.before(marker);guideHomes.set(id,marker)}
function setGuideMode(value,{remember=true}={}){
 const guided=value!=="columns";guideLayout.classList.toggle("guided",guided);
 for(const id of guideOrder){const node=$(id),marker=guideHomes.get(id);if(guided)guideLayout.append(node);else marker.after(node)}
 $("guideMode").value=guided?"guided":"columns";
 if(remember)try{localStorage.setItem("valdia-battle-editor-guide-mode",guided?"guided":"columns")}catch(_){}
}
let guidePreference="guided";try{guidePreference=localStorage.getItem("valdia-battle-editor-guide-mode")||"guided"}catch(_){}
const environmentFocus=new URLSearchParams(location.search).get("view")==="environment";
setGuideMode(environmentFocus?"guided":guidePreference,{remember:!environmentFocus});
if(environmentFocus){
 document.body.classList.add("environment-focus");$("environmentFocusBar").hidden=false;$("setupGuide").hidden=true;
 for(const id of guideOrder)if(!["previewPanel","environmentPanel"].includes(id))$(id).hidden=true;
 const fields=$("environmentFocusScene");fields.hidden=false;for(const id of ["terrain","night"])fields.append($(id).closest("label"));
 $("environmentPanel").open=true;
}else if(location.hash==="#environmentPanel")$("environmentPanel").open=true;
function revealTarget(){const id=location.hash.slice(1);if(!guideOrder.includes(id))return;const node=$(id);if(node.tagName==="DETAILS")node.open=true;if(!node.hidden)requestAnimationFrame(()=>node.scrollIntoView({block:"start",behavior:"auto"}))}
window.addEventListener("hashchange",revealTarget);
$("guideMode").addEventListener("change",()=>setGuideMode($("guideMode").value));
document.addEventListener("click",e=>{const a=e.target.closest?.('a[href="#environmentPanel"]');if(a)$("environmentPanel").open=true});
function chargeSegment(){return compiled?.segments.find(s=>s.weaponMotion?.charge)}
function updateChargePreview(){
 const charge=chargeSegment();$("chargeCheck").hidden=!charge;
 $text("previewSceneName",scene.title||"戦闘シーン");
 if(charge)$text("chargeCheckStatus","突撃の走行 "+(charge.launch-charge.start).toFixed(2)+"秒（等速）：全画面疾走 → 分割で敵出現 → 同一画面。正式騎乗モーション未登録時は仮画像。");
 const cfg=scene.layout.charge;$("chargeScroll").checked=cfg.scroll;$("chargeSpeed").value=cfg.speed;$text("chargeSpeedValue",cfg.speed+"%");$("chargeDuration").value=cfg.duration;
}
$("chargeStart").onclick=()=>{const s=chargeSegment();if(s)seekTo(s.start)};
$("chargeSplit").onclick=()=>{const s=chargeSegment();if(s)seekTo(s.start+(s.launch-s.start)*.65)};
for(const [id,key] of [["chargeScroll","scroll"],["chargeSpeed","speed"],["chargeDuration","duration"]])$(id).addEventListener("change",()=>{const n=$(id);scene.layout.charge[key]=key==="scroll"?n.checked:Number(n.value);rebuild();const s=chargeSegment();if(s)seekTo(s.start)});
$("chargeSpeed").addEventListener("input",()=>{$text("chargeSpeedValue",$("chargeSpeed").value+"%")});
$("chargeContact").onclick=()=>{const s=chargeSegment();if(s)seekTo(s.launch)};
$("chargeReplay").onclick=()=>{const s=chargeSegment();if(s){$("speed").value=".5";seekTo(s.start);play()}};
$("chargeExample").onclick=()=>{
 if(draftBusy||!draftReady){$text("chargeExampleStatus","一時保存の復元が終わってから試してください。");return}
 if(!E.templates?.cavalry){status("武器別共通モーションの読込が必要です。");return}
 if(!confirm("現在のシーンを騎兵突撃の例に置き換えます。自動保存も更新され、端末の仮画像は解除されます。続けますか？"))return;
 const x=E.example();x.title="騎兵突撃の例（平地 → 森林・仮）";x.terrain="forest";x.units.ally.name="味方騎兵（仮）";x.units.ally.weapon="騎兵槍";x.units.enemy.name="敵歩兵（仮）";x.units.enemy.weapon="剣";
 x.layout={mode:"auto",angle:15,sides:{ally:{terrain:"plain"},enemy:{terrain:"forest"}}};
 x.motion={enabled:true,range:1,sides:{ally:{character:"lucas",weapon:"cavalry",source:"auto"},enemy:{character:"enemy-infantry",weapon:"sword",source:"auto"}}};
 x.strikes=[{actor:"ally",outcome:"hit",style:"melee",damage:12,spCost:0,approach:"charge"},{actor:"enemy",outcome:"guard",style:"melee",damage:4,spCost:0},{actor:"ally",outcome:"hit",style:"melee",damage:8,spCost:0}];
 try{acceptScene(x);$("speed").value=".5";seekTo(0);persistDraft();const msg="騎兵突撃の例を読み込みました。開始画面で停止中。";status(msg);$text("chargeExampleStatus",msg);$("previewPanel").scrollIntoView({block:"start",behavior:"instant"})}catch(e){$text("chargeExampleStatus","読込失敗："+e.message)}
};
$("rangedExample").onclick=()=>{if(!confirm("編集中のシーンを遠距離の例に置き換えますか？"))return;const x=E.example();x.title="弓による遠距離戦闘（仮）";x.units.ally.name="味方弓兵";x.units.ally.weapon="弓";x.strikes=[{actor:"ally",outcome:"hit",style:"ranged",damage:12,spCost:0,timing:{...E.defaults,travel:.7}}];x.layout={mode:"auto",angle:15,sides:{ally:{terrain:"forest"},enemy:{terrain:"plain"}}};acceptScene(x);status("遠距離戦闘の例を読み込みました。")};
options($("terrain"),Object.entries(E.terrainNames));options($("assetPose"),previewPoses.map(p=>[p,poseLabel(p)]));
$("title").addEventListener("change",()=>{scene.title=$("title").value;rebuild()});$("terrain").addEventListener("change",()=>{scene.terrain=$("terrain").value;rebuild()});$("night").addEventListener("change",()=>{const n=$("night").value;FieldView.setTime(scene,n==="true"?"night":n==="false"?"day":n);rebuild()});
$("play").onclick=play;$("pause").onclick=()=>{stop();showTime()};$("rewind").onclick=()=>seekTo(0);$("skip").onclick=()=>{if(compiled)seekTo(compiled.duration)};
$("seek").addEventListener("input",e=>seekTo(e.target.value));$("soundOn").addEventListener("change",()=>{if(!$("soundOn").checked){stopAudio();$text("ambientAudioStatus","消音中")}else syncRumble()});
$("download").onclick=download;$("importButton").onclick=()=>$("importFile").click();$("importFile").addEventListener("change",async e=>{await importFile(e.target.files[0]);e.target.value=""});
$("draftSave").onclick=()=>persistDraft(true);
$("draftLoad").onclick=()=>{if(confirm("現在の編集内容を最後の一時保存から復元しますか？"))restoreDraft()};
$("reset").onclick=()=>{if(confirm("編集中のシーンと仮画像を初期化しますか？共有素材や他のエディタは削除されません。")){acceptScene(Director.example(E));status("初期例に戻しました。")}};
$("addStrike").onclick=addStrike;$("removeStrike").onclick=()=>{if(!scene.strikes.length)return;scene.strikes.splice(selected,1);selected=Math.max(0,selected-1);rebuild();renderStrikes();renderTimeline()};$("upStrike").onclick=()=>moveStrike(-1);$("downStrike").onclick=()=>moveStrike(1);
$("bgRef").addEventListener("change",()=>{scene.assets.background=$("bgRef").value.trim();rebuild()});
$("bgFile").addEventListener("change",e=>{const file=e.target.files[0];if(!file)return;stop();releaseURL(localBackground);localBackground=localURL(file);assetVersion();renderAssetFields();showTime();persistDraft();e.target.value=""});
$("clearBg").onclick=()=>{releaseURL(localBackground);localBackground="";assetVersion();renderAssetFields();showTime();persistDraft()};
$("assetSide").addEventListener("change",renderAssetFields);$("assetPose").addEventListener("change",renderAssetFields);$("applyPose").onclick=applyAsset;
let previewImportSerial=0;
function decodePreviewPNG(file){return new Promise((resolve,reject)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const size={width:im.naturalWidth,height:im.naturalHeight};URL.revokeObjectURL(u);resolve(size)};im.onerror=()=>{URL.revokeObjectURL(u);reject(Error("PNGの読込失敗："+file.name))};im.src=u})}
async function importPreviewFrames(input,isPack,quick=false){
 const files=Array.from(input.files||[]);input.value="";if(!files.length)return;
 const token=++previewImportSerial,side=$("assetSide").value,pose=$("assetPose").value,original=scene,draftVersion=draftAssetVersion;
 if(!draftReady||draftBusy){$text("localAssetStatus","一時保存の復元完了後に読み込んでください");return}
 try{$text("localAssetStatus","画像を検査中…");if(quick)$text("quickStatus","画像を検査中…");let data;
 if(isPack){const f=files[0];if(f.size>24*1024*1024)throw Error("JSONは24MB以内");data=await P.readPack(JSON.parse(await f.text()),decodePreviewPNG)}
 else{const sorted=P.ordered(files);data={files:sorted,pose,frameMs:clamp(Math.round(Number($("frameMs").value)||120),40,3000),...await P.validate(sorted,decodePreviewPNG)}}
 if(token!==previewImportSerial||scene!==original||draftAssetVersion!==draftVersion||draftBusy||$("assetSide").value!==side||$("assetPose").value!==pose){if(quick&&token===previewImportSerial)$text("quickStatus","設定が変わったため読み込みを中止しました。もう一度試してください。");return;}
 if(data.pose==="sheathe"){
   const owner=scene.motion?.sides[side]?.character;
   if(side!=="ally"||!["mira","felix"].includes(owner)||data.stowActor&&data.stowActor!==owner)
     throw Error("納刀は作画に合うミラまたはフェリックスの味方側で読み込んでください。");
   if(data.files.length<2)throw Error("納刀には2枚以上の連番が必要です。");
   data.stowActor=owner;
 }
 const known=Q.knownFramePose(data.files.map(f=>f.name));if(known&&data.pose!==known)throw Error("この画像は"+poseLabel(known)+"用です。正しい動作の欄で読み込んでください。");
 if(quick&&isPack&&data.pose!==pose)throw Error("選んだ動作は"+poseLabel(pose)+"ですが、JSONは"+poseLabel(data.pose)+"用です。正しい行から読み込んでください。");
 if(localPoses[side][data.pose]?.length&&!confirm(sideLabel(side)+"・"+poseLabel(data.pose)+"の端末仮フレームを置き換えますか？")){renderAssetFields();if(quick)$text("quickStatus","置き換えを中止しました。");return}
 const previousMeta=localMeta[side][data.pose]||Q.metadata(scene.assets[side]);const urls=[];try{for(const f of data.files)urls.push(localURL(f))}catch(e){for(const u of urls)releaseURL(u);throw e}
 stop();clearLocalPose(side,data.pose);localPoses[side][data.pose]=urls;localFrameMs[side][data.pose]=data.frameMs;
 localMeta[side][data.pose]=isPack?{...Q.metadata(data),...P.timing(data,data.files.length)}:Q.metadata(previousMeta);
 if(data.pose==="sheathe")localMeta[side][data.pose].stowActor=data.stowActor;
 if(quick&&scene.motion)scene.motion.enabled=true;assetVersion();$("assetPose").value=data.pose;renderAssetFields();renderMotionFields();rebuild();
 if(quick)$text("quickStatus",sideLabel(side)+"・"+poseLabel(data.pose)+"に"+data.files.length+"枚を登録しました。");
 $text("localAssetStatus",data.files.length+"枚／"+data.width+"×"+data.height+"／"+data.frameMs+"ms。単体再生、または戦闘再生で確認できます。")
 return data;
 }catch(e){if(token===previewImportSerial){$text("localAssetStatus","読込失敗（既存画像は保持）："+e.message);if(quick)$text("quickStatus","読込失敗（既存画像は保持）："+e.message)}}
}
$("poseFiles").addEventListener("change",e=>importPreviewFrames(e.target,false));
$("framePackFile").addEventListener("change",e=>importPreviewFrames(e.target,true));
$("clearPose").onclick=()=>{clearLocalPose($("assetSide").value,$("assetPose").value);assetVersion();renderAssetFields();rebuild()};$("posePreview").onclick=previewPose;
document.addEventListener("visibilitychange",()=>{if(document.hidden){stop();stopAmbientAudio();showTime()}else{if(ambientAudioReady)tickAmbientAudio(ambientNow());scheduleAmbientPreview()}});
window.addEventListener("pagehide",e=>{stop();stopAmbientAudio();if(!e.persisted){motionAssets?.clear();clearMediaNodes()}});
$("filmVolume").oninput=()=>{
 const v=Number($("filmVolume").value);
 reactionAudio.setVolume(v/100);for(const a of mediaSounds)a.volume=v/200;
 $text("filmVolumeN",v+"%");
};
$("soundOn").addEventListener("change",()=>{
 if($("soundOn").checked)soundReady();
 else screening?.stopMeter();
 refreshStill();
});
$("speed").addEventListener("change",()=>{
 if(playing){stopAudio(false);liveScore=battleScore(Number($("speed").value)||1)}
 else refreshStill();
 persistDraft();
});
$("mediaEnabled").addEventListener("change",rebuild);$("mediaRefresh").onclick=loadMedia;
if(E.setLibraries&&M&&S){
 options($("motionWeapon"),Object.entries(E.templates).map(([k,v])=>[k,v.label]));options($("motionPose"),Object.entries(M.poses));$("motionPose").value="attack";
 $("motionEnabled").addEventListener("change",()=>changeMotion(v=>v.enabled=$("motionEnabled").value==="true"));$("motionRange").addEventListener("change",()=>changeMotion(v=>v.range=Number($("motionRange").value)));
 $("motionSide").addEventListener("change",renderMotionFields);$("motionPose").addEventListener("change",renderMotionFields);
 for(const [id,key] of [["motionCharacter","character"],["motionWeapon","weapon"],["motionSource","source"],["motionClassId","classId"],["motionBaseClassId","baseClassId"]])$(id).addEventListener("change",()=>changeMotion(v=>{
   const value=$(id).value.trim(),side=motionSide(),config=v.sides[side];
   if(key==="character"&&value!==config.character&&Object.hasOwn(window.ValdiaModel.heights,value)){
     scene.units[side].heightCm=window.ValdiaModel.heights[value];
     editUnit(side);
   }
   if((key==="classId"||key==="baseClassId")&&!value)delete config[key];else config[key]=value;
   if(key!=="source")config.preferred={};
 }));
 for(const [pickerId,inputId] of [["motionCharacterPick","motionCharacter"],["motionClassPick","motionClassId"],["motionBaseClassPick","motionBaseClassId"]])$(pickerId).addEventListener("change",()=>{const input=$(inputId);input.value=$(pickerId).value;input.dispatchEvent(new Event("change"));});
 $("motionChoice").addEventListener("change",()=>changeMotion(v=>v.sides[motionSide()].preferred[motionPose()]=$("motionChoice").value));
 $("motionLocal").onclick=loadLocalMotion;$("motionShared").onclick=loadSharedMotion;$("motionDrafts").addEventListener("change",refreshMotionLibraries);
 $("motionImportBtn").onclick=()=>$("motionImportFile").click();$("motionImportFile").addEventListener("change",async e=>{await importMotion(e.target.files[0]);e.target.value=""});
 try{const saved=localStorage.getItem("valdia-character-motion-library-v1");if(saved)localLibrary=M.normalize(JSON.parse(saved));E.setLibraries(localLibrary,Director.presentationLibrary(sharedLibrary));motionMessage("端末定義 "+localLibrary.motions.length+"件／共有未取得")}catch(e){motionMessage("端末モーション読込失敗："+e.message)}
}else if($("motionPanel"))$("motionPanel").hidden=true;
// Simple controls operate on the same scene, draft and frame importer as the advanced editor.
let quickTarget=null;
function quickChoice(side,pose){
 if(!W||!M||!scene.motion||pose==="sheathe")return null;
 const a=scene.motion.sides[side],lib=a.source==="local"?localLibrary:a.source==="shared"?sharedLibrary:M.merge(localLibrary,sharedLibrary).data;
 return W.pick(lib,a.character,a.weapon,pose,a.preferred?.[pose],a.classId,a.baseClassId,a.preferred?.attack);
}
function quickPeople(side){
 const a=scene.motion.sides[side],picker=window.ValdiaMotionIdPicker;
 return picker?picker.build(motionPickerProfiles,motionPickerCatalog,localLibrary.motions,sharedLibrary.motions,a).people:[["mira","ミラ・ローゼン"],[a.character,a.character]].filter((x,i,arr)=>arr.findIndex(v=>v[0]===x[0])===i);
}
const hitStopFields={hit:"hitStopHit",guard:"hitStopGuard",followup:"hitStopFollowup",critical:"hitStopCritical"};
 for(const [key,id] of Object.entries(hitStopFields))$(id).onchange=()=>{
  const value=$(id).valueAsNumber;
  if(!Number.isFinite(value)){renderReactionFields();return}
  scene.hitStop[key]=clamp(Math.round(value/10)*10,0,300);rebuild();
 };
 $("hitStopReset").onclick=()=>{scene.hitStop={...E.hitStopDefaults};rebuild()};
 $("damageDisplayMs").onchange=()=>{const value=$("damageDisplayMs").valueAsNumber;if(!Number.isFinite(value)){renderReactionFields();return}scene.damageDisplayMs=clamp(Math.round(value/100)*100,0,3000);rebuild()};
 for(const [key,id] of [["move","moveSpeed"],["attack","attackSpeed"]])$(id).onchange=()=>{scene.motionSpeed[key]=Number($(id).value);rebuild()};
 function renderReactionFields(){
  $("damageDisplayMs").value=scene.damageDisplayMs??900;
  $("moveSpeed").value=String(scene.motionSpeed?.move??1);
  $("attackSpeed").value=String(scene.motionSpeed?.attack??1);
  for(const [key,id] of Object.entries(hitStopFields))$(id).value=scene.hitStop?.[key]??0;
 const key=$("reactionOutcome").value,v=scene.reactionMedia?.[key]||{effect:"auto",sound:"auto"};
 const soundOptions=[...R.sounds,...(media?.soundOptions||[])];if(!soundOptions.some(([id])=>id===v.sound))soundOptions.push([v.sound,"未取得の共有SE："+v.sound.slice(7)]);options($("reactionSound"),soundOptions);$("reactionEffect").value=v.effect;$("reactionSound").value=v.sound;const isAction=Object.hasOwn(R.actions,key);$("reactionEffectField").hidden=isAction;$("reactionEffect").disabled=isAction;
}
options($("reactionEffect"),R.effects);options($("reactionSound"),R.sounds);
for(let i=0;i<9;i++){const ray=el("i");ray.style.setProperty("--angle",i*40+13+"deg");$("reactionFlash").append(ray)}
$("reactionOutcome").onchange=()=>{renderReactionFields();$text("reactionStatus","")};
for(const [id,key] of [["reactionEffect","effect"],["reactionSound","sound"]])$(id).onchange=()=>{scene.reactionMedia[$("reactionOutcome").value][key]=$(id).value;rebuild();$text("reactionStatus","設定を更新しました。")};
$("reactionSoundTest").onclick=async()=>{
 const outcome=$("reactionOutcome").value,matching=compiled?.segments.find(s=>s.outcome===outcome),choice=Object.hasOwn(R.actions,outcome)?previewActionChoice(outcome):matching?reactionChoice(matching):selectedSound(R.resolve(outcome,scene.reactionMedia?.[outcome]),scene.reactionMedia?.[outcome]);
 if(choice.sound==="none"){$text("reactionStatus",scene.reactionMedia?.[outcome]?.sound?.startsWith("shared:")?"共有音が未取得です。共通保管庫を再取得してください。":"効果音なし");return}
 const ok=await reactionAudio.unlock();if(choice.sound==="url"){playReactionSound(choice);$text("reactionStatus","共有／指定効果音を試聴中。");return}
 if(ok){reactionAudio.stop();reactionAudio.play(choice.sound,1);$text("reactionStatus","試聴："+(R.sounds.find(([id])=>id===choice.sound)?.[1]||choice.sound))}else $text("reactionStatus","音声を再生できません。端末の設定をご確認ください。")
};
function renderQuick(){
 if(!Q||!scene.motion||!$("quickSlots"))return;renderReactionFields();
 const side=$("quickSide").value,a=scene.motion.sides[side],people=quickPeople(side);
 options($("quickPerson"),people);$("quickPerson").value=a.character;
 options($("quickWeapon"),Object.entries(E.templates).map(([k,v])=>[k,v.label]));$("quickWeapon").value=a.weapon;
 $text("quickOrder",scene.strikes.length?scene.strikes.map((s,i)=>(i+1)+". "+sideLabel(s.actor)+"・"+Q.eventLabel(scene.strikes,i)).join(" → "):"攻撃イベント未設定");
 $text("quickMode",scene.motion.enabled?"武器別共通モーションで再生":"現在は手動演出。「ミラ・剣で試す」で共通モーションに切り替えます。");
 const root=$("quickSlots");root.replaceChildren();
 for(const pose of Q.slots){
  const choice=quickChoice(side,pose)?.motion, info=Q.describe(pose,localPoses[side],scene.assets[side].poses,choice);
  const line=el("div",{class:"quick-slot"});line.dataset.kind=info.kind;
  const firstName=localBlobs.get(localPoses[side][pose]?.[0])?.name;const known=Q.knownFramePose(poseNames(side,pose));if(known&&pose!==known){info.kind="missing";info.text="割当違い："+poseLabel(known)+"用の画像"}line.dataset.kind=info.kind;
  const label=el("div",{},[el("strong",{text:pose==="ready"?"構え（待機と共用可）":pose==="recover"?"復帰（任意）":poseLabel(pose)}),el("small",{text:info.text}),...(firstName?[el("small",{class:"muted",text:firstName})]:[])]);
  const load=el("button",{type:"button",text:"画像を読込",disabled:!draftReady||draftBusy}),preview=el("button",{type:"button",text:"単体再生",disabled:!compiled});
  load.onclick=()=>{quickTarget={side,pose,character:a.character,scene};$("assetSide").value=side;$("assetPose").value=pose;renderAssetFields();$("quickFiles").click()};
  preview.onclick=()=>{startPosePreview(side,pose);$("previewPanel").scrollIntoView({block:"start",behavior:"auto"})};
  const buttons=[load,preview];if(Object.hasOwn(Q.reactionOutcomes,pose)){const trial=el("button",{type:"button",text:"戦闘で試す",disabled:!compiled||draftBusy});trial.onclick=()=>{if(!confirm(sideLabel(side)+"が"+poseLabel(pose)+"する確認用の攻撃イベントに置き換えますか？ 画像・背景・人物・HP/SPは残します。"))return;scene.motion.enabled=true;scene.strikes=Q.reactionTrial(scene.units,side,pose);selected=0;t=0;renderAll();$text("quickStatus",sideLabel(side)+"の"+poseLabel(pose)+"テストを設定しました。");if(compiled){seekTo(0);$("previewPanel").scrollIntoView({block:"start",behavior:"auto"});play()}};buttons.push(trial)}
  line.append(label,el("div",{class:"row"},buttons));root.append(line)
 }
 $("quickPlay").disabled=!compiled;$("quickSequence").disabled=!compiled;$("quickMira").disabled=!compiled;
}
$("quickSide").onchange=()=>{quickTarget=null;renderQuick()};
$("quickPerson").onchange=()=>{
 const side=$("quickSide").value,a=scene.motion.sides[side],value=$("quickPerson").value;
 if(value===a.character)return;
 if(Object.keys(localPoses[side]).length&&!confirm(sideLabel(side)+"の試作画像は残ります。人物を変更しますか？")){renderQuick();return}
 const label=$("quickPerson").selectedOptions[0]?.textContent||value;
 a.character=value;a.preferred={};delete a.classId;delete a.baseClassId;scene.motion.enabled=true;
 scene.units[side].name=label.replace(/\s*[（(][^）)]*[）)]\s*$/,"");editUnit(side);rebuild();renderMotionFields();renderStrikes();
};
$("quickWeapon").onchange=()=>{const side=$("quickSide").value;changeMotion(v=>{const a=v.sides[side];a.weapon=$("quickWeapon").value;a.preferred={};v.enabled=true});};
$("quickFiles").onchange=e=>{
 const target=quickTarget;quickTarget=null;const files=[...e.target.files];if(!files.length)return;
 if(!target||target.scene!==scene||target.side!==$("quickSide").value||target.character!==scene.motion.sides[target.side].character){e.target.value="";$text("quickStatus","人物またはシーンが変わったため、読み込みを中止しました。");return}
 const isPack=/\.json$/i.test(files[0].name);
 if(isPack&&files.length!==1||!isPack&&files.some(f=>!/\.png$/i.test(f.name))){e.target.value="";$text("quickStatus","画像入りJSONを1個、またはPNGだけを選んでください。");return}
 $("assetSide").value=target.side;$("assetPose").value=target.pose;renderAssetFields();importPreviewFrames(e.target,isPack,true)
};
$("quickMira").onclick=()=>{
 const side=$("quickSide").value;
 if(!confirm("選択側をミラ（剣・機動歩兵）にし、攻撃の順番を初撃→反撃→追撃のテストに変更しますか？ 画像・背景・HP/SPは残します。"))return;
 Object.assign(scene.motion.sides[side],{character:"mira",weapon:"sword",source:"auto",classId:"mobile-infantry",baseClassId:"mobile-infantry",preferred:{}});
 Object.assign(scene.units[side],{name:"ミラ・ローゼン",weapon:"長剣",heightCm:178});
 scene.motion.enabled=true;scene.motion.range=1;scene.strikes=Q.sequence(scene.units,side);selected=0;t=0;renderAll();$text("quickStatus","ミラ・剣の確認用設定にしました。画像は現在の枠を保持しています。");
};
function poseNames(side,pose){return (localPoses[side][pose]||[]).map(url=>localBlobs.get(url)?.name||"")}
$("quickFixAttack").onclick=()=>{
 if(!compiled||draftBusy||!draftReady)return;
 const side=$("quickSide").value,plan=Q.repairPlan(poseNames(side,"attack"),poseNames(side,"followup")),fixed=Q.repairSequence(scene.strikes,side);
 if(plan==="conflict"){$text("quickStatus","割当違いが見つかりましたが、別の画像が登録されています。上書きせず中止しました。正しいJSONを各行から読み込んでください。");return}
 if(!fixed&&plan==="none"){$text("quickStatus","画像名から入れ違いは確認できません。まず「初撃 → 反撃 → 追撃を設定」を押してください。");return}
 if(!confirm("検出できた攻撃・追撃の入れ違いと、3件の攻防の攻撃種別を修正します。画像は削除せず、ダメージや順番は保持します。よろしいですか？"))return;
 stop();
 const move=(map,from,to)=>{if(Object.hasOwn(map,from)){map[to]=map[from];delete map[from]}};
 for(const map of [localPoses[side],localFrameMs[side],localMeta[side]]){
  if(plan==="swap"){const a=map.attack,b=map.followup;if(b!==undefined)map.attack=b;else delete map.attack;if(a!==undefined)map.followup=a;else delete map.followup;}
  if(plan==="attack-to-followup")move(map,"attack","followup");
  if(plan==="followup-to-attack")move(map,"followup","attack");
 }
 if(plan!=="none")assetVersion();
 if(fixed){scene.strikes=fixed;scene.motion.enabled=true}
 t=0;renderAll();$text("quickStatus",(plan!=="none"?"画像の割当を修正しました。":"画像名に入れ違いはありません。")+(fixed?"初撃・反撃・追撃の種別を確認しました。":"攻撃の順番は変更していません。"));
};
$("quickSequence").onclick=()=>{if(!confirm("攻撃の順番だけを初撃→反撃→追撃の確認用に置き換えますか？"))return;scene.motion.enabled=true;scene.strikes=Q.sequence(scene.units,$("quickSide").value);selected=0;t=0;renderAll();$text("quickStatus","3件の攻防を設定しました（試験用の少量ダメージ）。")};
$("quickLibrary").onclick=async()=>{loadLocalMotion();await loadSharedMotion();$text("quickStatus",$("motionStatus").textContent)};
$("quickPlay").onclick=()=>{if(!compiled)return;seekTo(0);$("previewPanel").scrollIntoView({block:"start",behavior:"auto"});play()};
// The same frame feeds both views. The preview never calls a combat resolver.
let frameExport=false;
function refreshStill(){if(compiled&&!playing&&!poseMode)showTime()}
function renderSharedLines(){
 const rows=Director.library(speechPerson,sharedSpeech.profiles);
 options($("filmLines"),[["",rows.length?"試写用 "+rows.length+"件から選ぶ":"試写用の台詞なし"],
  ...rows.map((v,i)=>[String(i),[Director.newReading(speechPerson,v.text)?'対決':'標準',speechLabels[v.action],speechHealthLabels[v.health],speechStaLabels[v.staBand],v.text].filter(Boolean).join(" ｜ ")])]);
 $("filmLines").disabled=!rows.length;
}
function libraryStatus(message=""){
 const count=Object.values(sharedSpeech.profiles).reduce((sum,x)=>sum+x.length,0);
 $text("filmLibrary",message||(!catalog?"共有モーション未取得　再読込できます":
   "保管庫　動作 "+sharedLibrary.motions.length+" ・ 顔 "+speechFaces.length+" ・ セリフ "+count));
}
function warmShot(){
 if(!compiled||!cinema?.active())return;
 const urls=new Set();
 for(const seg of compiled.segments){
   const w=seg.weaponMotion;if(!w)continue;
   const add=(side,choice)=>{
     const m=choice?.motion;
     if(!m)return;
     for(const f of m.frames)if(f.source==="github"){
       const url=sharedURL(motionAssets.resolve({...f,character:m.character,width:m.width,height:m.height}));
       if(url)urls.add(url);
     }
   };
   for(const [side,set,poses] of [[seg.actor,w.actorSet,["idle","ready","move",w.attackPose,"recover"]],[seg.target,w.targetSet,["idle",w.reactionPose,"hit"]]]){
     for(const pose of poses)add(side,set[pose]);
   }
 }
 // Request only the referenced expressions plus the normal portraits.
 for(const s of compiled.segments){
   for(const time of [s.start,s.impact,Director.victoryAt(s)+.01]) {
     const line=lineAt(time);
     if(line?.portrait)urls.add(line.portrait);
   }
 }
 for(const url of [...urls].slice(0,58))cinema.stage.preload(url);
}
async function loadForFilm(initial=false){
 if(loadingCatalog)return;
 loadingCatalog=true;
 $("filmRefresh").disabled=true;
 $("film").inert=true;$("filmTrial").inert=true;
 $("filmLoading").hidden=false;
 try{
   if(initial)loadLocalMotion();
   await Promise.all([loadSharedMotion(),refreshSharedFaces()]);
   if(initial)await screening?.restore();
   warmShot();refreshStill();
 }finally{
   loadingCatalog=false;$("filmRefresh").disabled=false;$("film").inert=false;$("filmTrial").inert=false;
   $("filmLoading").hidden=true;
   $("film").dataset.ready="true";
 }
}
function renderCinema(frame,actors,line,damage,layout,layers,speaking,pose,bodyVoice){
 const configs={ally:portraitFxConfig("ally"),enemy:portraitFxConfig("enemy")};
 const stats={ally:liveConfig("ally",frame.time),enemy:liveConfig("enemy",frame.time)};
 const side=cinema.side(),a=scene.motion.sides[side],actor=actors[side];
 const role=side==="enemy"&&Cast.cast(scene);
 const portrait=line?.side===side&&line.portrait||Speech.faceURL(combinedSpeechFaces(),a.character,"attack",sharedBase,"normal")||
   (role?Anime.portrait(role,"normal"):Object.hasOwn(M.heights,a.character)?Anime.active()&&Anime.get().faces.get(a.character)||Anime.drawn(null,"normal",a.character):"");
 setImage($("filmFace"),portrait||"");
 window.ValdiaDialogueFace.layer($("filmFacePose"),$("filmFace"),line?.side===side?pose:null);
 $("filmUseArt").hidden=a.character!=="mira"||(scene.motion.enabled&&a.weapon==="sword"&&a.classId==="mobile-infantry"&&a.source!=="local");
 PortraitFX.paint($("filmFaceFx"),$("filmFace"),portraitFxValue(side,frame.time),effectAssets(a.character),!!role);
 screening?.paint(compiled,frame,stats,line,speechSeed);
 const sourceLabel=actor.falling?"工房の倒れ込み":actor.registered?"保管庫の原画":actor.local?"端末の作画":actor.url?"指定画像":actor.gesture?"工房の動作":"試作作画";
 const media=[];
 for(const n of mediaNodes.values())if(!n.hidden&&n.naturalWidth){
   const width=Math.min(.36,n.naturalWidth/1280);
   media.push({image:n,x:parseFloat(n.style.left)/100,y:parseFloat(n.style.top)/100,width,height:width*n.naturalHeight/n.naturalWidth*16/9,opacity:1});
 }
 const src=id=>$(id).dataset.requested||"";
 cinema.render({E,scene,compiled,frame,layout,actors,line,damage,configs,stats,media,sourceLabel,impactSample,
   speaking,bodyVoice,
   actionLabel:sideLabel(side)+" ・ "+poseLabel(actor.unit.pose),
   speechLabel:speechLabels[line?.action]||"個別指定",
   grade:Env.backgroundGrade(scene.environment),reaction:compiled.segments[frame.active]?reactionChoice(compiled.segments[frame.active]):null,
   reduced:reducedFlashes(),backgrounds:{common:src("bgImg"),ally:src("allyBgImg"),enemy:src("enemyBgImg")},
   rear:layers?$("environmentRear"):null,light:layers?$("environmentLight"):null,front:layers?$("environmentFront"):null,
   overlay:$("battleLineFaceFx").hidden?null:$("battleLineFaceFx")});
}
function setCondition(side,params){
 if(!compiled)return "詳細編集でシーンの入力を確認してください。";
 stop();
 const unit=scene.units[side],all=E.normalizePortraitFx(scene.portraitFx),cfg=all[side];
 if(params.mood){
   const [hp,sta]={full:[1,1],wound:[.34,.9],fatigue:[1,.3],last:[.20,.1]}[params.mood];
   params={hp:Math.max(1,Math.floor(unit.maxHp*hp)),sta:Math.floor(cfg.maxSta*sta),mode:"auto"};
 }
 let note="";
 if("hp" in params){
   const floor=1+scene.strikes.slice(0,-1).filter(s=>s.actor!==side).reduce((sum,s)=>sum+s.damage,0);
   unit.hp=clamp(params.hp,floor,unit.maxHp);
   if(unit.hp!==params.hp)note="この攻撃順で最後まで試写するには、開始HPが"+floor+"以上必要です。";
 }
 if("sta" in params)cfg.sta=clamp(params.sta,0,cfg.maxSta);
 if("mode" in params)cfg.mode=params.mode;
 for(const key of ["attackSta","defenseSta","openingMs","closingMs"])if(key in params)scene.direction={...(scene.direction??Director.empty()),[key]:params[key]};
 scene.portraitFx=all;editUnit(side);renderPortraitFxFields();rebuild();warmShot();
 return note;
}
// Trial takes have no access to the committed draft until the user explicitly adopts a take.
function openTake(key,params=null,selection=null,source=null){
 if(!draftReady||draftBusy||draftBlocked||!compiled){
   cinema.hint("下書きの復元または入力の確認を先に行ってください。");return false;
 }
 let next;
 if(key==="reading"){
   const r=selection??Director.readingFrom(params,sharedSpeech.profiles);
   if(!r){cinema.hint("台詞を読み込めませんでした。台本を選び直してください。");return false}
   next=Director.rehearsal(E,r.actor,r.row,params);
 }else next=Director.example(E,key,params);
 // Only new sample takes get the two-window camera. Preserve existing drafts.
 if(next.layout.mode==="auto")next.layout.mode="split";
 if(source){
   next.environment=structuredClone(source.environment);
   FieldView.setTime(next,FieldView.period(source));
 }
 const mapWeather=FieldView.fromQuery(params);
 mapLighting(next,{timeOfDay:params?.get("time"),weather:mapWeather});
 window.ValdiaPanorama.fromQuery(next,params);
 if(!tryout)tryout={scene:structuredClone(scene),images:draftImages(),version:draftAssetVersion,t,selected,side:$("filmSide").value};
 $("filmTrial").hidden=false;cinema.stage.trim();
 if(key==="reading")$("filmSide").value="ally";
 cinema.hint("");acceptScene(next);warmShot();
 if(key==="reading")screening?.focusReading();
 return !!compiled;
}
function finishTake(){
 tryout=null;$("filmTrial").hidden=true;
 // A deep link opens the sample once. Reload after adopting or returning restores the draft.
 const url=new URL(location.href);
 if(url.searchParams.has("take")){
   for(const key of ["take","nation","ai","ally","book","pair","angle","move","lines","condition","row","cue","ground","left","right","camera","voice","weather","time","mapWeather"])url.searchParams.delete(key);
   if(["grip","face","sheath","kit","feet","cape"].includes(url.searchParams.get("detail")))url.searchParams.delete("detail");
   try{history.replaceState(history.state,"",url)}catch{/* Retain the draft on restricted browser origins. */}
 }
}
function returnTake(){
 if(!tryout)return;
 const saved=tryout;
 stop();revokeLocal();finishTake();scene=saved.scene;installDraftImages(saved.images);draftAssetVersion=saved.version;
 t=saved.t;selected=saved.selected;$("filmSide").value=saved.side;cinema.hint("");renderAll();warmShot();
}
let studioWindow=null;
function openStudio(side){
 const config=scene.motion.sides[side],who=config.character;
 if(!/^[a-z][a-z0-9_-]{0,46}$/.test(who)||Object.hasOwn(Object.prototype,who)){
   cinema.hint("この人物IDは工房の形式と異なります。詳細編集の仮登録から作画を指定できます。");return;
 }
 const address=new URL("motion-studio/?v=20261230-6",location.href);
 address.searchParams.set("from","battle");address.searchParams.set("side",side);address.searchParams.set("actor",who);
 const shot=Director.studioShot(E,compiled,side,t);
 address.searchParams.set("role",shot.role);
 address.searchParams.set("action",shot.action);
 if(shot.shooting)address.searchParams.set("shooting",shot.shooting);
 if(shot.technique)address.searchParams.set("technique",shot.technique);
 if(shot.action==="sheathe")address.searchParams.set("stow",String(shot.stow));
 if(shot.action==="defeat"){
   const f=compiled.segments.at(-1)?.fall;
   if(f)address.searchParams.set("fall",String(Director.fallIndex(f,t)));
 }
 address.searchParams.set("weapon",config.weapon);
 const role=side==="enemy"&&Cast.cast(scene);
 if(role){
   address.searchParams.set("class",role.id);
   address.searchParams.set("nation",role.country.id);
   address.searchParams.set("rank",role.regular?"regular":"elite");
 }
 // A locally edited name stays in the fragment and is never sent to the host.
 address.hash=new URLSearchParams({name:scene.units[side].name}).toString();
 stop();
 studioWindow=window.open(address.href,"_blank");
 if(!studioWindow)cinema.hint("作画工房を開けません。ブラウザの別タブの設定を確認してください。");
}
// Only the child tab we opened can send a pack. Revalidate its blob with
// the existing import path and reject stale character or side assignments.
let receivingStudio=false;
window.addEventListener("message",async event=>{
 if(!studioWindow||event.origin!==location.origin||event.source!==studioWindow||event.data?.type!=="valdia-studio-preview-v1")return;
 const {ticket,side,actor,blob}=event.data,child=event.source;
 function reply(ok,message){child.postMessage({type:"valdia-studio-preview-v1-result",ticket,ok,message},event.origin)}
 if(receivingStudio)return reply(false,"直前の作画を確認中です。");
 receivingStudio=true;
 try{
   const original=scene;
   if(!draftReady||draftBlocked||draftBusy||!compiled)throw Error("元のバトル画面で下書きを確認してください。");
   if(!E.SIDES.includes(side)||scene.motion.sides[side].character!==actor)throw Error("バトル画面の人物が変わっています。");
   if(!(blob instanceof Blob)||blob.size>24*1024*1024)throw Error("作画データが上限を超えています。");
   const raw=JSON.parse(await blob.text()),meta=P.metadata(raw);
   if(scene!==original||raw.source!=="valdia-motion-studio"||raw.character!==actor)throw Error("人物またはシーンが変わりました。");
   if(!previewPoses.includes(meta.pose))throw Error("試写で使用できない動作です。");
   $("assetSide").value=side;$("assetPose").value=meta.pose;
   renderAssetFields();
   const data=await importPreviewFrames({files:[blob],value:""},true,true);
   if(!data)throw Error($("quickStatus").textContent||"反映が取り消されました。");
   const msg=sideLabel(side)+"の"+poseLabel(data.pose)+"に"+data.files.length+"枚を反映しました。";
   if(cinema){
     $("filmSide").value=side;cinema.mode(true);
     const seg=compiled?.segments.find(s=>
       s.actor===side&&data.pose==="sheathe"&&s.stow?.local||
       s.actor===side&&(["ready","idle","move","recover"].includes(data.pose)||s.weaponMotion?.attackPose===data.pose)||
       s.target===side&&s.weaponMotion?.reactionPose===data.pose);
     for(const url of localPoses[side][data.pose])cinema.stage.preload(url);
     if(seg){
       const selected=event.data.fall;
       const fallTime=Number.isInteger(selected)?seg.fall?.frames[selected]:null;
       const time=({ready:seg.start,idle:0,move:seg.start+(seg.weaponMotion?.ready||0)/1000+.03,recover:seg.settle+.02,
         sheathe:seg.stow?.frames[event.data.stow]??seg.stow?.mouth,
         defeat:fallTime??seg.fall?.knee})[data.pose]??(data.arrowRelease?Director.shotWindow(seg,scene.motionSpeed.attack).aim:seg.impact);
       seekTo(time);
     }else seekTo(0);
     cinema.hint(msg+(seg?"":"この攻防に該当する動作はありません。詳細編集の単体再生で確認できます。"));
   }
   reply(true,msg+" 元のタブで試写できます。");
 }catch(e){reply(false,e.message)}finally{receivingStudio=false}
});
function attachCinema(){
 // No autoplay. Unlock the audio context on the first Play or Audition tap.
 if(!environmentFocus)$("soundOn").checked=true;
 $("filmLines").onchange=()=>{
   const row=Director.library(speechPerson,sharedSpeech.profiles)[$("filmLines").value];
   if(!row)return;
   speechEditing=-1;renderSpeechList();speechFields(row);speechNotice("試写用の台詞を入力欄にコピーしました。");
 };
 $("filmUseArt").onclick=()=>{
   const side=cinema.side(),config=scene.motion.sides[side];
   if(config.character!=="mira")return;
   Object.assign(config,{classId:"mobile-infantry",baseClassId:"mobile-infantry",weapon:"sword",source:"auto",preferred:{}});
   scene.motion.enabled=true;scene.motion.range=1;
   const profile=E.normalizePortraitFx(scene.portraitFx);profile[side].mode="auto";scene.portraitFx=profile;
   renderAll();warmShot();
   cinema.hint(Object.keys(localPoses[side]).length?"端末に仮登録した動作を優先します。":"共通の剣モーションと顔演出を有効にしました。");
 };
 if(!environmentFocus)window.ValdiaCinemaOutput.mount({
   pause:()=>{stop();showTime()},seek:seekTo,play,playing:()=>playing,warm:warmShot,
   attach:reactionAudio.attach,detach:reactionAudio.detach,
   frameExport:on=>{frameExport=on},
   renderAt:seconds=>{t=seconds;showTime()},
   track:(seconds,speed)=>reactionAudio.renderTrack(battleScore(speed),seconds,speed)
 });
 $("filmReturn").onclick=returnTake;$("filmAdopt").onclick=()=>persistDraft(true);
 cinema=window.ValdiaCinemaControls.mount({
   async audition(kind){
     stop();showTime();
     const ticket=playTicket;
     if(!await soundReady()||ticket!==playTicket||document.hidden)return;
     if(kind==="fall"){
       const f=window.ValdiaModel.fall;
       for(const [key,i] of [["knee",f.knee],["drop",f.weapon],["fall",f.body]])
         reactionAudio.play(key,1,{},(i-f.knee)*f.ms/1000);
     }else if(kind==="sheathe"||kind==="sheatheShort"){
       const variant=kind==="sheatheShort"?1:0,f=window.ValdiaModel.stow;
       reactionAudio.play("slide",1,{variant});
       reactionAudio.play("latch",1,{variant},(f.seat-f.mouth)*(variant?f.shortMs:f.ms)/1000);
     }else reactionAudio.play(kind,1);
   },
   environmentFocus,redraw:refreshStill,stop,playing:()=>playing,play,pause:()=>{stop();showTime()},seek:seekTo,
   jump(i,seconds){selected=i;renderStrikes();renderTimeline();seekTo(seconds)},
   resetStow(){
     const before=compiled?.segments.at(-1)?.stow;
     if(!before?.local||!confirm("端末の納刀の作画を外しますか？　工房のデータと他の動作は残ります。"))return;
     const fraction=t<before.start?null:Director.fallIndex(before,t)/(before.frames.length-1);
     stop();clearLocalPose("ally","sheathe");assetVersion();renderAssetFields();rebuild();
     const stow=compiled?.segments.at(-1)?.stow;
     if(stow&&fraction!=null)seekTo(stow.frames[Math.round(fraction*(stow.frames.length-1))]);
     cinema.hint(stow?"納刀を標準の動きに戻しました。":"納刀の作画を外しました。登録済みの構えを優先します。");
   },
   shooting:setShooting,technique:setTechnique,
   save:download,take:openTake,set:setCondition,refresh:()=>loadForFilm(),studio:openStudio,
   speech(side){$("portraitFxSide").value=side;renderPortraitFxFields();switchSpeechPerson(scene.motion.sides[side].character)}
 });
 if(cinema)screening=window.ValdiaScreening.mount({
   scene:()=>scene,compiled:()=>compiled,rows:id=>Director.library(id,sharedSpeech.profiles),actions:speechLabels,lineAt,
   stop,redraw:refreshStill,local:(side="enemy")=>Object.keys(localPoses[side]).length>0,hint:cinema.hint,
   showcase:id=>openTake('showcase',new URLSearchParams({ally:id})),
   rehearse(actor,row){
     const d=scene.direction,params=new URLSearchParams();
     if(d?.enemyNation)params.set('nation',d.enemyNation);
     if(d?.enemyAI)params.set('ai',d.enemyAI);
     return openTake('reading',params,{actor,row});
   },
   at:seekTo,play,
   jump:at=>{seekTo(at);$("filmView").scrollIntoView({block:"center"})},
   change(){cinema.stage.trim();renderAll();warmShot()},
   setLines(key){
     const before=compiled?.segments.find(s=>t<s.end)??compiled?.segments.at(-1);
     // Dialogue playback can move the opening, impact and closing independently.
     const marks=c=>[0,...(c?.segments??[]).flatMap(s=>[s.start,s.impact,s.end]),
       c?.segments.at(-1)?.fall?.victory??c?.duration,
       c?.segments.at(-1)?.stow?.start??c?.duration,c?.duration];
     const from=marks(compiled);
     const index=from.findLastIndex(mark=>mark<=t);
     const offset=t-from[index];
     if(key!==undefined){
       scene.direction={...(scene.direction??Director.empty()),lineSet:key};
       delete scene.direction.reading;
     }
     stop();rebuild();
     if(before&&compiled){
       const to=marks(compiled);
       seekTo(Math.max(to[index],Math.min(to[index]+offset,(to[index+1]??compiled.duration)-.001)));
     }
     warmShot();
   },
   changed(){stop();cinema.stage.trim();rebuild();warmShot()},
   async audition(clips,prepare){
     stop();showTime();const ticket=playTicket;
     if(!Number($("filmVolume").value))return {error:"戦闘音・音量で音量を上げてください。"};
     if(!await soundReady())return {error:"このブラウザで音声を再生できません。"};
     if(ticket!==playTicket||document.hidden)return;
     if(prepare){
       try{await prepare()}catch{
         if(ticket===playTicket)return {error:"初回版を読み込めませんでした。演技版は「試聴」で聴けます。"};
         return;
       }
       if(ticket!==playTicket||document.hidden)return;
     }
     const start=reactionAudio.now(),starts=[];
     let duration=0;
     for(const clip of clips){
       starts.push(duration);
       reactionAudio.play("dialogue",1,{clip},duration,start);
       duration+=clip.duration+.39;
     }
     return {starts,duration:duration-.39,clock:()=>ticket===playTicket?reactionAudio.now()-start:null};
   }
 });
}

initPortraitFx();initSpeech();initOverlayArt();
attachCinema();
restoreDraft(true).finally(()=>{
 loadMedia();if(E.setLibraries&&window.ValdiaMotionIdPicker)loadMotionPickers();if(location.hash)revealTarget();
 if(!environmentFocus){
   const params=new URLSearchParams(location.search),take=params.get("take");
   if(take!=="reading"&&Object.hasOwn(Director.takes,take))openTake(take,params);
   loadForFilm(true).then(()=>{
     // A standard row needs the shared script, and its frame needs final
     // (decoded) line durations. Wait for both before choosing a marker.
     if(take==="reading")openTake(take,params);
     const view=params.get("book");
     if(["line","faces","sheet","one","moves"].includes(view)&&cinema?.active())screening?.openBook(view);
   });
 }else refreshSharedFaces();
});
})();
