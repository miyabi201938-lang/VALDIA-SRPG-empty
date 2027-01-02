"use strict";
(async function(){
const {createPassiveTree}=await import("../../tools/character-build-v2/passive-tree.js?v=20261218-starter-passives");
const renderPassiveTree=createPassiveTree();
const {createDeploymentInspection}=await import("./deployment-inspection.js?v=20261214-faction-qa");
let goalDisplayOwner=null,goalDisplayRevision=0;
let deployInspection=null,deployInspectOwner=null,deployInspectCell=null,deployInspectId=null,deployBuildOpen=false,deploySystemOpen=false,deploySlotMode=null,deployBoardOwner=null,deployRosterSignature="";
const $=id=>document.getElementById(id),ctx=$("canvas").getContext("2d"),I=window.ValdiaStageTrial;let rules,project,game,chosen=null,selected=null,miss=false,resolveLine=null,lineIndex=0,partner="partner",shared=null,loader=null,loading=false,pendingTarget=null,common=true,skillCatalog=[],pendingArea=null,campaign=null,campaignTicket=null,campaignResult=null,campaignNotice="",authored=null,deployment=null,dialogues=null,movies=null,trialProject=null,inspectedEnemy=null;

const draftTestToken=new URLSearchParams(location.search).get("draftTest");
const developmentTest=draftTestToken!==null||window.ValdiaDevelopmentTest.enabled(location.search);
const campaignStorage=draftTestToken!==null?window.ValdiaDevelopmentTest.memoryStorage():window.ValdiaDevelopmentTest.storageFor(location.search,window.localStorage);
let draftTestStageId=null;const draftLocalTiles=new Map(),draftTracks=new Map();
if(draftTestToken!==null){$("draftPlaytestPanel").hidden=false;document.body.classList.add("draft-test-loading");document.querySelector("main").inert=true}
window.addEventListener("pagehide",event=>{if(!event.persisted)for(const t of draftTracks.values())URL.revokeObjectURL(t.url)});
let devFast=false,devSkipBattleDialogue=false,devWorking=false;
if(developmentTest){$("devTestPanel").hidden=false}
// Reuse the existing full presentation runtime. No legacy game logic.
const presentation=window.ValdiaGamePresentation;
presentation.loadLocal();
presentation.loadShared().catch(e=>console.warn(e));
// Keep presentation context per game, outside campaign and combat state.
const dialogueTargets=new WeakMap();
function rememberDialogueTarget(event){
 const row=(Array.isArray(event)?event:[event]).find(e=>e?.attacker?.side==="ally"&&e.defender?.side==="enemy");
 if(game&&row)dialogueTargets.set(game,{id:row.defender.id,cell:row.defender.cell});
}
async function playConfirmedStrike(event){rememberDialogueTarget(event);if(game?.stage.factionConfig){const rows=Array.isArray(event)?event:[event],first=rows[0];if(first?.attacker?.side===first?.defender?.side){const left=first.attacker.id;const mapped=rows.map(row=>{const a=row.attacker.id===left;const source=row.terrains??{};return {...row,attacker:{...row.attacker,side:a?"ally":"enemy"},defender:{...row.defender,side:a?"enemy":"ally"},terrains:a?source:{ally:source.enemy,enemy:source.ally}}});event=Array.isArray(event)?mapped:mapped[0]}}terrainAnimator.toggle(false);$("mapTerrain").pauseAnimations?.();try{return await presentation.playConfirmed(event)}finally{terrainAnimator.toggle($("mapAnimation").checked);if($("mapAnimation").checked&&!document.hidden)$("mapTerrain").unpauseAnimations?.()}}

const status=s=>$("status").textContent=s;
let storyConfig=null,storySession=null,storyScreen="trial",chapterScenes=null,chapterSceneOwner=null,storyMenuMode="choose";
const playClock=window.ValdiaPlayTime.create({onError:m=>{ $("playTimeNotice").textContent=m;console.warn(m)}});
let clockPageHidden=document.hidden,chapterScenePlaying=false;
function syncPlayClock(){playClock.setActive(!!storySession&&!clockPageHidden&&!document.hidden)}
function checkpointPlayClock(required=false){if(!playClock.isBound())return true;const ok=playClock.flush();if(required&&!ok)throw Error("プレイ時間を保存できません。保存状態を確認してください");return ok}
function refreshPlayRecord(){if(!storySession||!campaign||!playClock.isBound())return;try{const p=playClock.view(campaign.playRecord());$("campaignPlayRecord").textContent=formatPlayRecord(p)}catch(e){$("playTimeNotice").textContent="プレイ記録取得不可："+e.message}}
function formatPlayRecord(p){return "全滅回数："+p.defeatCount+"回"+(p.defeatCountExact?"":"以上（旧保存の記録不足）")+" ／ プレイ時間："+window.ValdiaPlayTime.format(p)}
setInterval(()=>{if(storySession){syncPlayClock();if((!loading||chapterScenePlaying)&&!committing)checkpointPlayClock();if($("playerOptions").open)refreshPlayRecord()}},10000);
document.addEventListener("visibilitychange",()=>{clockPageHidden=document.hidden;syncPlayClock();if(!loading||chapterScenePlaying)checkpointPlayClock()});
window.addEventListener("pagehide",()=>{clockPageHidden=true;syncPlayClock();if(!loading||chapterScenePlaying)checkpointPlayClock()});
window.addEventListener("pageshow",()=>{clockPageHidden=document.hidden;syncPlayClock()});

async function runChapterScene(kind){if(!storySession||!chapterScenes)return;loading=true;chapterScenePlaying=true;const panel=$("dialogue"),prior=document.activeElement;panel.classList.add("chapter-scene");panel.setAttribute("aria-modal","true");try{await chapterScenes.run(kind)}finally{panel.classList.remove("chapter-scene");panel.removeAttribute("aria-modal");chapterScenePlaying=false;loading=false;prior?.focus?.()}}
const audio=window.ValdiaAudio,sceneTracks={title:["帝国の黄昏.mp3",.55],story:["興亡のレクイエム.mp3",.5],intermission:["インターミッション.mp3",.5],battle:["Iron & Dust - Instrumental Take 2.mp3",.5],opening:["music/鉄と灰 - Chant Take 2.mp3",.82,false],openingStory:["music/Storm Before the Battle.mp3",.62]};
// Register alternate stage scene IDs lazily, using only validated catalog paths.
for(const t of window.ValdiaStage.battleBgmOptions())if(t.path)sceneTracks[t.scene]=[t.path,t.volume,true];
let audioScene=null,audioUnlocked=false,audioOverride=null,audioBackground=document.hidden;
let musicOwner=null,musicFaction=null;
function currentBattleBgm(){
 const stage=game?.stage,faction=game&&musicOwner===game?musicFaction:null;
 if(draftTestStageId&&stage?.id===draftTestStageId){const factions=window.ValdiaStage.turnFactions(stage),f=factions.find(v=>v.id===faction)??factions[0],t=draftTracks.get(f?.id);if(t)return {scene:t.scene,name:t.name+"（端末曲）"}}
 return window.ValdiaStage.turnBattleBgm(stage,faction)
}
function phaseSound(ally){
 if(!audio.canPlaySe())return;
 const ctx=audio.getAudioContext();if(!ctx||ctx.state!=="running")return;
 const dest=audio.getSeDestination(ctx);
 const notes=ally?[392,523.25,783.99]:[293.66,220,146.83];
 notes.forEach((hz,i)=>{
  const osc=ctx.createOscillator(),amp=ctx.createGain(),at=ctx.currentTime+i*.105;
  osc.type="triangle";osc.frequency.value=hz;
  amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(.19,at+.012);
  amp.gain.exponentialRampToValueAtTime(.0001,at+.36);
  osc.connect(amp);amp.connect(dest);osc.onended=()=>{osc.disconnect();amp.disconnect()};
  osc.start(at);osc.stop(at+.37)
 })
}
async function showTurn(side){
 if(devFast||!game||document.hidden)return;
 const ally=side==="ally",s=game.snapshot(),banner=$("turnBanner");
 keepMapFrameVisible();
 if(ally){
  const cell=s.units.find(u=>u.side==="ally"&&u.characterId==="mira"&&u.hp>0)?.cell??captainCell();
  if(cell){resetOverview();if(mapZoom<1){mapZoom=1;resizeMap()}centerCamera(cell);scheduleMapViewport()}
 }
 const cfg=game.stage.factionConfig,faction=cfg?.factions.find(f=>f.id===s.activeFaction);
 const player=cfg?.factions.find(f=>f.control==="player")?.id;
 const relation=s.factionRelations?.relations?.find(r=>r.a===player&&r.b===s.activeFaction||r.b===player&&r.a===s.activeFaction)?.relation;
 banner.dataset.side=ally?"ally":relation==="friendly"?"friendly":relation==="neutral"?"neutral":"enemy";
 banner.textContent=(faction?faction.name+"ターン":ally?"味方ターン":"敵ターン")+"　｜　"+s.round;
 banner.hidden=false;
 try{
  try{phaseSound(ally)}catch(e){console.warn("Turn SE",e)}
  await new Promise(resolve=>setTimeout(resolve,880))
 }finally{banner.hidden=true}
}
function updateBattleBgmInfo(){
 const trial=storyScreen==="trial",battle=storyScreen==="battle"||trial,t=currentBattleBgm(),label=$("stageBgmInfo"),text="戦場BGM："+t.name;
 label.hidden=!battle;if(label.textContent!==text)label.textContent=text;
 $("trialBgmPreviewLabel").hidden=!trial;
}
const mobileAudio=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);audio.configureSession({mobile:mobileAudio});
function desiredAudio(){if(audioOverride!=null)return audioOverride;if(storyScreen==="trial")return game&&$("trialBgmPreview").checked?currentBattleBgm().scene:"silent";if(storyScreen==="intro")return "silent";if(storyScreen==="title")return "title";if(storyScreen==="intermission")return "intermission";return currentBattleBgm().scene}
function syncAudio(force=false){
 updateBattleBgmInfo();const scene=desiredAudio();if(!force&&scene===audioScene)return;audioScene=scene;
 if(scene==="silent"){audio.stopBgm();return}
 if(!audio.getBgm(scene)){const local=[...draftTracks.values()].find(t=>t.scene===scene);if(local){const track=new Audio(local.url);track.addEventListener("error",()=>{const found=[...draftTracks.entries()].find(([,t])=>t===local);if(!found)return;draftTracks.delete(found[0]);URL.revokeObjectURL(local.url);$("draftPlaytestStatus").textContent+=" ／ "+local.name+"：再生失敗・既定曲へ復帰";syncAudio(true)},{once:true});audio.registerBgm(scene,track,{volume:.55,loop:true,managedVolume:true,preload:"none"})}else{const [path,volume,loop=true]=sceneTracks[scene],track=new Audio(new URL("../../"+path.split("/").map(encodeURIComponent).join("/"),document.baseURI).href);audio.registerBgm(scene,track,{volume,loop,managedVolume:true,preload:"none"})}}
 if(audioUnlocked&&!audioBackground)audio.setBgmScene(scene).catch(e=>console.warn("BGM",e));else if(audioBackground)audio.stopBgm();
}
function resumeAudio(){audioUnlocked=true;audio.resumeFromGesture().catch(()=>{});if(audioBackground)return;const scene=desiredAudio();syncAudio();if(scene!=="silent"&&audio.canPlayBgm()&&audio.getBgm(scene)?.paused&&!audio.getBgm(scene)?.ended){audio.setBgmScene(scene,{restart:false}).then(()=>{if(desiredAudio()===scene&&audio.canPlayBgm()&&audio.getBgm(scene)?.paused&&!audio.getBgm(scene)?.ended)return audio.playBgm(scene)}).catch(e=>console.warn("BGM",e))}}
function syncAudioOptions(){for(const [kind,name] of [["Bgm","Bgm"],["Se","Se"]]){const v=Math.round(audio["get"+kind+"Volume"]()*100);$("option"+name).checked=audio["get"+kind+"Enabled"](true);$("option"+name+"Volume").value=v;$("option"+name+"Value").textContent=v+"%"}}
for(const kind of ["Bgm","Se"]){$("option"+kind).onchange=()=>{audio["set"+kind+"Enabled"]($("option"+kind).checked);if(kind==="Bgm"&&$("optionBgm").checked&&!audioUnlocked)resumeAudio()};$("option"+kind+"Volume").oninput=()=>audio["set"+kind+"Volume"](Number($("option"+kind+"Volume").value)/100)}
function syncAudioPolicy(){const p=audio.sessionState(),mute=audio.getMasterMute();$("optionRespectSilent").checked=p.respect;$("optionMasterMute").checked=mute;for(const id of ["titleMute","battleMute"]){$(id).textContent=mute?"全音声ミュート解除":"全音声ミュート";$(id).setAttribute("aria-pressed",String(mute))}$("optionAudioPolicy").textContent=p.fallbackMuted?"端末の消音連携に非対応のため、安全のため無音にしています。設定をOFFにすると再生を許可します。":p.supported?"端末の音声セッションに設定を適用しています。":"端末の消音状態は判別できません。必要に応じて一括ミュートを使ってください。"}
$("trialBgmPreview").onchange=()=>{syncAudio();if($("trialBgmPreview").checked)resumeAudio()};
$("optionRespectSilent").onchange=()=>audio.setRespectSilent($("optionRespectSilent").checked);
$("optionMasterMute").onchange=()=>audio.setMasterMute($("optionMasterMute").checked);
$("titleMute").onclick=$("battleMute").onclick=()=>audio.setMasterMute(!audio.getMasterMute());
syncAudioOptions();syncAudioPolicy();window.addEventListener("valdiaaudiochange",e=>{syncAudioOptions();syncAudioPolicy();if(["bgm","master","policy"].includes(e.detail?.kind)&&audio.canPlayBgm()&&audioUnlocked&&!audioBackground)resumeAudio()});window.addEventListener("valdiaaudiovolumechange",syncAudioOptions);
document.addEventListener("pointerdown",()=>{if(!audioUnlocked||audio.getAudioContext()?.state==="suspended")resumeAudio()},{capture:true});document.addEventListener("keydown",()=>{if(!audioUnlocked)resumeAudio()},{capture:true,once:true});
document.addEventListener("visibilitychange",()=>{audioBackground=document.hidden;if(audioBackground)audio.pauseBgm();else if(audioUnlocked){audio.resumeBgm().catch(()=>{});resumeAudio()}});
window.addEventListener("pagehide",()=>{audioBackground=true;audio.pauseBgm()});window.addEventListener("pageshow",()=>{audioBackground=document.hidden;if(audioUnlocked&&!audioBackground){audio.resumeBgm().catch(()=>{});resumeAudio()}});

const openingHost=window.ValdiaOpeningHost.create({mount:$("openingMount"),baseUrl:new URL("../../",document.baseURI).href,logoPath:"assets/title-screen/Valdia_Title_Logo_Master.png",onMusic:scene=>{audioOverride=scene??"silent";syncAudio()}});
let pencil=null,pencilTimer=null,pencilWanted=false,pencilGeneration=0;
function stopOpeningPencil(){pencilGeneration++;if(pencilTimer!==null){clearInterval(pencilTimer);pencilTimer=null}if(pencil){pencil.pause();try{pencil.currentTime=1}catch(e){}}}
function syncOpeningPencil(){
 if(!pencilWanted||document.hidden||clockPageHidden||!audio.canPlaySe()){stopOpeningPencil();return}
 if(!pencil){pencil=new Audio(new URL("../../se/pencil-writing.mp3",document.baseURI).href);audio.registerAudio(pencil,"se",{volume:.9,managedVolume:true,preload:"none"});pencil.playbackRate=.6;pencil.addEventListener("ended",()=>{if(pencilWanted&&!document.hidden&&!clockPageHidden&&audio.canPlaySe()){try{pencil.currentTime=1}catch(e){}pencil.play().catch(()=>{})}})}
 if(pencilTimer!==null)return;const g=++pencilGeneration;
 try{pencil.currentTime=1}catch(e){}pencil.play().then(()=>{if(g!==pencilGeneration&&!pencilWanted)pencil.pause()}).catch(()=>{});
 pencilTimer=setInterval(()=>{if(pencil.currentTime>=4.2){try{pencil.currentTime=1}catch(e){}}},50)
}
function openingPencil(on){pencilWanted=on;syncOpeningPencil()}
const openingTextPlayer=window.ValdiaOpeningText.create({line:$("openingLine"),button:$("openingContinue"),onPencil:openingPencil});
window.addEventListener("valdiaaudiochange",syncOpeningPencil);document.addEventListener("visibilitychange",syncOpeningPencil);window.addEventListener("pagehide",()=>stopOpeningPencil());window.addEventListener("pageshow",syncOpeningPencil);
$("openingContinue").onclick=()=>{openingTextPlayer.next()};
$("openingLine").onclick=()=>{openingTextPlayer.next()};
$("openingSkip").onclick=()=>{if(openingTextPlayer.active())openingTextPlayer.skip();else openingHost.skip()};
$("openingBack").onclick=()=>{if(openingTextPlayer.active())openingTextPlayer.abort();else openingHost.abort()};
async function openingText(kind){$("openingText").hidden=false;try{return await openingTextPlayer.play(kind)}finally{$("openingText").hidden=true}}
function finishOpeningTransition(fade=false){
 const panel=$("openingPanel");
 audioOverride=null;
 const close=()=>{panel.hidden=true;panel.inert=false;panel.querySelector(".openingControls").style.visibility=""};
 if(fade&&panel.animate&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
  const animation=panel.animate([{opacity:1},{opacity:0}],{duration:300,fill:"forwards"});
  animation.finished.then(()=>{close();animation.cancel()},close);
 }else close();
 syncAudio();
}
async function playOpening(){
 const prior=document.activeElement,panel=$("openingPanel");
 let advance=false;
 panel.hidden=false;audioOverride="silent";syncAudio();
 try{
  let result=await openingText("prologue");
  if(result==="next")result=await openingHost.play();
  advance=result!=="aborted";
  return advance;
 }finally{
  openingTextPlayer.abort();openingPencil(false);openingHost.abort();$("openingText").hidden=true;
  // Keep the opaque panel over the title until the chapter has drawn its first screen.
  if(advance){
   panel.inert=true;panel.querySelector(".openingControls").style.visibility="hidden";
   audioOverride="silent";syncAudio();
  }else{finishOpeningTransition();prior?.focus?.()}
 }
}

function storyStore(config,slot){return window.ValdiaCampaignTrial.create({bridge:config.bridge,storage:campaignStorage,slot,story:config.story})}
// Management is intentionally title-only: never replace a live battle's save.
let managerConfig=null,managerSignature=null,managerImport=null,managerRecordSlot=null;
function canManageStorySlots(){return !developmentTest&&!!storyConfig&&!storySession&&storyScreen==="title"&&!loading&&!game?.snapshot().busy}
function deleteStorySlot(cfg,slot,target,expectedRaw){
 if(!canManageStorySlots()||storyConfig!==cfg)throw Error("タイトルで管理してください");
 if(typeof expectedRaw!=="string"||target.managementSnapshot().raw!==expectedRaw)throw Error("保存が変更されました。選び直してください");
 if(!window.confirm("スロット"+slot+"のセーブデータを完全に削除します。中断データ・育成・進行も消えます。必要なら先にOPTIONSのセーブデータ管理でバックアップしてください。削除しますか？"))return false;
 target.deleteSlot(expectedRaw);const message="スロット"+slot+"を削除しました。NEW GAMEで空き枠を選択できます。";
 $("storyInfo").textContent=message;saveMessage(message);managerRecordSlot=null;renderStorySlots();return true
}
function downloadSave(json,name){if(developmentTest)throw Error("開発試験データは出力できません");const url=URL.createObjectURL(new Blob([json],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
const saveMessage=t=>$("storySaveStatus").textContent=t;
const transferStatus=t=>$("deviceStatus").textContent=t;
const transfer=()=>{if(!canManageStorySlots())throw Error("タイトル画面で操作してください");return window.ValdiaDeviceTransfer.create({storage:campaignStorage,bridge:storyConfig.bridge,story:storyConfig.story})};
function transferFile(){return transfer().pack()}
$("deviceShare").onclick=guard(async()=>{try{
 const json=transferFile(),name="valdia-device-transfer.json";
 if(typeof File!=="undefined"&&typeof navigator.share==="function"&&typeof navigator.canShare==="function"){
 const file=new File([json],name,{type:"application/json"});if(navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:"興亡のヴァルディア 引き継ぎデータ"});transferStatus("共有メニューへ渡しました。元のデータは残っています。")}catch(e){transferStatus(e.name==="AbortError"?"共有を中止しました。":"共有できません。「ファイルに保存」を使ってください。")}return}}
 downloadSave(json,name);transferStatus("共有非対応のため、引き継ぎファイルを出力しました。");
 }catch(e){transferStatus(e.message)}});
$("deviceDownload").onclick=guard(()=>{try{downloadSave(transferFile(),"valdia-device-transfer.json");transferStatus("引き継ぎファイルを出力しました。")}catch(e){transferStatus(e.message)}});
let transferPick=null;
$("deviceReceive").onclick=guard(()=>{if(!canManageStorySlots())return;transferPick=storyConfig;$("deviceFile").value="";$("deviceFile").click()});
function applyTransferredOptions(o){if(!o)return;
 // Prevent a momentary audible state while applying the settings in this document.
 audio.setMasterMute(true,false);audio.setRespectSilent(o.valdia_audio_respect_silent_v1==="1",false);audio.setBgmVolume(Number(o.valdia_audio_bgm_volume_v1),false);audio.setSeVolume(Number(o.valdia_audio_se_volume_v1),false);audio.setBgmEnabled(o.valdia_audio_bgm_enabled_v1==="1",false);audio.setSeEnabled(o.valdia_audio_se_enabled_v1==="1",false);
 applyBattleOption(o[battleOptionKey]??readBattleOption());$("optionHex").checked=o.valdia_option_hex_v1==="1";$("mapAnimation").checked=o.valdia_option_map_animation_v1==="1";terrainAnimator.toggle($("mapAnimation").checked);if($("mapAnimation").checked&&!document.hidden)$("mapTerrain").unpauseAnimations?.();else $("mapTerrain").pauseAnimations?.();audio.setMasterMute(o.valdia_audio_master_mute_v1==="1",false);
}
$("deviceFile").onchange=async()=>{
 const cfg=transferPick,file=$("deviceFile").files[0];transferPick=null;$("deviceFile").value="";
 if(!file||!cfg)return;
 if(cfg!==storyConfig||!canManageStorySlots()){transferStatus("画面が変わりました。やり直してください。");return}
 const t=transfer(),settings={overwrite:$("deviceOverwrite").checked,includeOptions:$("deviceOptions").checked};loading=true;
 try{if(file.size>window.ValdiaDeviceTransfer.maxSize)throw Error("ファイルが大きすぎます");const json=await file.text();if(cfg!==storyConfig||storySession||storyScreen!=="title")throw Error("画面が変わりました");
 const p=t.plan(json,settings),names={keep:"維持",conflict:"既存データを維持（重複）",unreadable:"読込不可データを維持",replace:"上書き",restore:"復元"};
 const message=p.rows.map(r=>"スロット"+r.slot+"："+names[r.action]+(r.completed===null?"":"（移行元 "+r.completed+"章クリア）")).join("\n")+"\n設定："+(settings.includeOptions?"引き継ぐ":"変更しない")+(p.options?.valdia_audio_respect_silent_v1==="0"?"\n注意：マナーモードに従う設定がOFFになります。":"")+"\nこの内容で引き継ぎますか？";
 if(!window.confirm(message)){transferStatus("引き継ぎを中止しました。");return}
 const result=t.apply(json,settings,p.before);applyTransferredOptions(result.options);renderStorySlots();managerRecordSlot=null;transferStatus("引き継ぎ完了："+result.rows.filter(r=>r.action==="restore"||r.action==="replace").length+"枠を復元。既存枠の保護設定に従いました。")
 }catch(e){transferStatus("引き継ぎできません："+e.message)}finally{loading=false;draw()}
};
const battleOptionKey="valdia_option_battle_animation_v1";
function normalizeBattleOption(v){return ["0","1","2","4"].includes(v)?v:"1"}
function readBattleOption(){try{return normalizeBattleOption(localStorage.getItem(battleOptionKey))}catch(_){return "1"}}
function applyBattleOption(value,persist=false){const v=normalizeBattleOption(value);$("optionBattleAnimation").value=v;$("qaEnabled").checked=v!=="0";if(v!=="0")$("qaSpeed").value=v;if(persist&&!developmentTest)try{localStorage.setItem(battleOptionKey,v)}catch(_){}}
function readDisplayOption(key){try{return localStorage.getItem(key)!=="0"}catch(e){return true}}
function saveDisplayOption(key,value){if(developmentTest)return;try{localStorage.setItem(key,value?"1":"0")}catch(e){}}
applyBattleOption(readBattleOption());
$("optionBattleAnimation").onchange=()=>applyBattleOption($("optionBattleAnimation").value,true);
$("qaSpeed").onchange=()=>applyBattleOption($("qaSpeed").value,true);
$("qaEnabled").onchange=()=>applyBattleOption($("qaEnabled").checked?$("qaSpeed").value:"0",true);
$("optionHex").checked=readDisplayOption("valdia_option_hex_v1");$("mapAnimation").checked=readDisplayOption("valdia_option_map_animation_v1");

function renderStoryManager(){
 const title=!developmentTest&&!!storyConfig&&!storySession&&storyScreen==="title",panel=$("storySaveManager");panel.hidden=!title;
 if(!title){managerConfig=null;managerSignature=null;managerImport=null;managerRecordSlot=null;return}
 $("optionSaveUnavailable").hidden=true;
 $("storySaveHelp").textContent="5枠の保存を管理します。上書き・削除の前にJSONバックアップを保存できます。";for(const id of ["deviceShare","deviceDownload","deviceReceive","deviceOverwrite","deviceOptions"])$(id).disabled=loading;
 const cfg=storyConfig,slots=Array.from({length:5},(_,i)=>{const slot=String(i+1),target=storyStore(cfg,slot);try{return {slot,target,s:target.managementSnapshot()}}catch(e){return {slot,target,s:{occupied:true,valid:false,error:e.message,raw:null}}}});
 const signature=JSON.stringify([loading,...slots.map(x=>x.s)]);
 if(managerConfig!==cfg||managerSignature!==signature){
  managerConfig=cfg;managerSignature=signature;const rows=$("storySaveRows");rows.replaceChildren();
  for(const {slot,target,s} of slots){
   const row=document.createElement("div"),label=document.createElement("p"),bar=document.createElement("div");bar.className="bar";
   label.textContent="スロット "+slot+"： "+(!s.occupied?"空き":!s.valid?"読込不可（"+s.error+"）":s.progress.cleared?"全章クリア":s.progress.completed+"/"+s.progress.total+"章クリア")+(s.suspend?" ／ 戦闘中断・第"+s.suspend.round+"ターン":"");row.append(label,bar);
   function add(text,disabled,fn){const b=document.createElement("button");b.textContent=text;b.disabled=disabled||loading;b.onclick=guard(()=>{if(!canManageStorySlots()||storyConfig!==cfg)throw Error("タイトルで管理してください");return fn()});bar.append(b)}
   add("バックアップ",s.raw===null,()=>{if(target.managementSnapshot().raw!==s.raw)throw Error("保存が変更されました。選び直してください");downloadSave(s.raw,"valdia-slot-"+slot+(s.valid?"":"-unreadable")+".json");saveMessage("スロット"+slot+"のバックアップを出力しました")});
   add("復元",s.occupied&&!s.valid,()=>{managerImport={cfg,slot,target,expectedRaw:s.raw};$("storySaveImport").value="";$("storySaveImport").click()});
   add("削除",s.raw===null,()=>deleteStorySlot(cfg,slot,target,s.raw));
   add("プレイ記録",!s.valid,()=>{managerRecordSlot=slot});rows.append(row)
  }
 }
 const record=slots.find(x=>x.slot===managerRecordSlot)?.s;
 if(record?.valid){const p=record.playRecord;$("campaignPlayRecord").textContent="スロット"+managerRecordSlot+" ／ クリア済み "+record.progress.completed+"章 ／ "+formatPlayRecord(p)}
 else $("campaignPlayRecord").textContent="セーブデータ管理からプレイ記録を選択できます。";
}
$("storySaveImport").onchange=async()=>{
 const pick=managerImport,file=$("storySaveImport").files[0];managerImport=null;$("storySaveImport").value="";
 if(!pick||!file)return;if(!canManageStorySlots()||pick.cfg!==storyConfig){saveMessage("画面が変更されました。復元をやり直してください");return}
 loading=true;try{
  if(file.size>2000000)throw Error("2MB以下の保存JSONを選択してください");
  const json=await file.text();if(pick.cfg!==storyConfig||storySession||storyScreen!=="title"||game?.snapshot().busy)throw Error("画面が変更されました");
  const p=pick.target.previewImport(json),current=pick.target.managementSnapshot();
  if(current.raw!==pick.expectedRaw)throw Error("確認後に保存が変更されました");
  const detail="スロット"+pick.slot+"へ復元： "+p.progress.completed+"/"+p.progress.total+"章クリア"+(p.suspend?" ／ 戦闘中断・第"+p.suspend.round+"ターン":"")+"\n"+p.roster.map(r=>r.name+" Lv"+r.level).join("・")+"\n"+(current.occupied?"既存保存を上書きします。":"空き枠に復元します。")+"続けますか？";
  if(!window.confirm(detail))return;
  pick.target.restoreSlot(json,pick.expectedRaw);managerRecordSlot=pick.slot;saveMessage("スロット"+pick.slot+"へ復元しました");renderStorySlots()
 }catch(e){saveMessage("復元できません："+e.message)}finally{loading=false;draw()}
};

function renderStorySlots(){
 const list=$("storySlots");list.replaceChildren();if(!storyConfig||storyMenuMode==="choose")return;
 const title=document.createElement("h3");title.textContent=storyMenuMode==="new"?"新規ゲーム：保存先を選択":storyMenuMode==="load"?"ロード：保存データを選択":"セーブ枠を選択";list.append(title);let shown=0;
 for(let n=1;n<=5;n++){const slot=String(n),row=document.createElement("p"),button=document.createElement("button"),cfg=storyConfig,target=storyStore(cfg,slot);let s;try{s=target.managementSnapshot()}catch(e){row.textContent="スロット"+slot+"：読込不可（"+e.message+"）";list.append(row);shown++;continue}
 if(storyMenuMode==="new"&&s.occupied||storyMenuMode==="load"&&!s.occupied)continue;
 shown++;row.textContent="スロット"+slot+"： "+(s.occupied?(!s.valid?"読込不可（"+s.error+"）":s.progress.cleared?"全章クリア":s.progress.completed+"/"+s.progress.total+"章クリア"):"空き")+(s.suspend?" ／ 戦闘中断・第"+s.suspend.round+"ターン":"")+" ";
 button.textContent=s.suspend?"中断から再開":s.occupied?"LOAD":"新しく始める";button.disabled=!!s.progress?.cleared||s.occupied&&!s.valid;button.onclick=guard(()=>openStoryChapter(storyConfig,slot,s.suspend?"resume":s.occupied?"load":"new"));row.append(button);
 if(s.suspend){const expected=s.raw,discard=document.createElement("button");discard.textContent="中断を破棄";discard.onclick=guard(()=>{if(!canManageStorySlots()||cfg!==storyConfig)throw Error("タイトルで操作してください");if(!window.confirm("スロット"+slot+"の戦闘中断データを破棄しますか？ 戦闘中に得た経験値・進行は失われます。出撃前の育成・装備・章進行は残ります。"))return;target.discardSuspend(expected);renderStorySlots();$("storyInfo").textContent="中断データを破棄しました。章の最初から再開できます。"});row.append(discard)}
 if(s.occupied&&typeof s.raw==="string"){const del=document.createElement("button");del.textContent="削除";del.className="slotDelete";del.onclick=guard(()=>deleteStorySlot(cfg,slot,target,s.raw));row.append(del)}list.append(row)
 }
 if(!shown){const note=document.createElement("p");note.textContent=storyMenuMode==="new"?"空きセーブ枠がありません。LOAD GAMEから保存済みのゲームを再開してください。":storyMenuMode==="load"?"保存済みのゲームがありません。NEW GAMEから始めてください。":"セーブ枠を読み込めません。";list.append(note)}
}
function canDeploySystem(){return !developmentTest&&!!storySession&&storyScreen==="battle"&&game?.snapshot().phase==="deploy"&&!game.snapshot().busy&&!loading&&!!deployment&&!!campaignTicket}
function closeDeploySystem(){deploySystemOpen=false;deploySlotMode=null}
function drawDeploySystem(s){
 const visible=!!storySession&&storyScreen==="battle"&&s.phase==="deploy"&&!!deployment;
 $("deploySystemOpen").hidden=!visible;$("deploySystemOpen").disabled=!canDeploySystem();
 if(!visible)closeDeploySystem();
 $("deploySystem").hidden=!visible||!deploySystemOpen;
 $("deploySlots").hidden=!deploySlotMode;
}
function showDeploySlots(mode){
 if(!canDeploySystem())throw Error("出撃準備中のみ利用できます");
 deploySlotMode=mode;const box=$("deploySlotRows");box.replaceChildren();
 $("deploySlotHelp").textContent=mode==="save"?"現在の章・育成・装備・配置を保存します。別枠にはコピーし、プレイ中の枠は変わりません。":"保存済みの章・育成・配置を読み込みます。現在の未保存配置は失われます。育成は自動保存済みです。";
 for(let n=1;n<=5;n++){const slot=String(n),target=storyStore(storySession.config,slot),summary=target.managementSnapshot(),row=document.createElement("p"),button=document.createElement("button"),current=String(storySession.slot)===slot;
 row.textContent="枠 "+slot+(current?"（現在）":"")+" ／ "+(!summary.occupied?"空き":!summary.valid?"読込不可":summary.progress.cleared?"全章クリア":"次の章："+summary.progress.nextStageId)+(summary.suspend?" ／ 戦闘中断・第"+summary.suspend.round+"ターン":"")+" ";
 button.textContent=mode==="save"?"保存":summary.suspend?"中断から再開":"読込";button.disabled=summary.occupied&&!summary.valid||mode==="load"&&(!summary.occupied||summary.progress?.cleared===true);
 button.onclick=guard(async()=>{
  if(!canDeploySystem()||deploySlotMode!==mode)throw Error("出撃準備画面を開き直してください");
  checkpointPlayClock(true);const checked=target.managementSnapshot();
  // Current slot's play-time metadata may have advanced; confirm the fresh contents.
  if(!current&&checked.raw!==summary.raw)throw Error("保存が変更されました。枠を選び直してください");
  if(mode==="save"){
   if(checked.occupied&&!window.confirm("枠 "+slot+" に現在の出撃準備を上書き保存しますか？"+(checked.suspend?" この枠の戦闘中断データは失われます。":"")))return;
   const source=campaign.read();if(source.campaignId!==campaignTicket.campaignId||source.revision!==campaignTicket.revision)throw Error("育成保存が更新されました。出撃情報を再読込してください");
   const choices=deployment.list();
   if(current){const written=campaign.saveDeployment(campaignTicket,choices);playClock.adopt(campaign,written)}
   else{const copy={...source,deployment:{stageId:game.stage.id,choices}};target.restoreSlot(JSON.stringify(copy),checked.raw)}
   $("deploySystemStatus").textContent="枠 "+slot+" に保存しました（配置 "+choices.length+"人）";deploySlotMode=null;
  }else{
   if(!checked.valid||checked.progress.cleared)throw Error("この枠からは出撃できません");
   if(!window.confirm("枠 "+slot+" をロードしますか？ 現在の未保存配置は失われます。育成の自動保存は残ります。"))return;
   const cfg=storySession.config;
   if(target.managementSnapshot().raw!==checked.raw)throw Error("確認後に保存が変更されました");
   await openStoryChapter(cfg,slot,checked.suspend?"resume":"load");closeDeploySystem();
   status(checked.suspend?"枠 "+slot+" の戦闘を再開しました。":"枠 "+slot+" をロードしました。出撃準備へ進むと保存配置を確認できます。");
  }
 });row.append(button);box.append(row)}
}
function renderDevTest(s=game?.snapshot()){
 if(!developmentTest)return;
 const ready=!!game?.development&&s?.phase==="ally"&&!s.busy&&!s.fault&&!loading&&!pendingMove&&!committing&&!cameraBusy&&!unitMotion&&!devWorking;
 $("devStart").disabled=$("devVictoryScene").disabled=!storyConfig||!!storySession||loading||devWorking;
 for(const id of ["devEnemyHpOne","devImmortal","devWin","devRound","devGoRound"])$(id).disabled=!ready;
 $("devImmortal").textContent="味方無敵："+(game?.development?.status().invulnerable?"ON":"OFF");
 $("devImmortal").setAttribute("aria-pressed",String(!!game?.development?.status().invulnerable));
 $("devTestStatus").textContent=devWorking?"処理中":s?.fault?"試験停止："+s.fault:storySession?"ターン "+s.round+" ／ 生存敵 "+s.units.filter(u=>u.side==="enemy"&&u.hp>0).length+"体":"通常のセーブ枠とは分離されています。";
}
async function devQuickStart(victoryScene=false){
 if(!developmentTest||devWorking||!storyConfig||storySession)throw Error("開発試験を開始できません");
 devWorking=true;renderDevTest();
 try{
  // Reset only the in-memory campaign, never localStorage.
  campaignStorage.clear();await openStoryChapter(storyConfig,"1","new",{quick:true});
  if(!storySession||!game?.development||!deployment)throw Error("試験章の初期化失敗");
  for(const id of deployment.allowed){for(const cell of game.stage.deployment.cells){if(deployment.list().some(p=>p.cell===cell))continue;try{deployment.select(id,cell);break}catch(_){}}}
  if(!deployment.ready())throw Error("自動配置できません。通常配置をお試しください");
  storyScreen="battle";$("storyBattleView").hidden=$("mapCommands").hidden=false;
  devFast=true;devSkipBattleDialogue=true;await game.start(deployment.list());devSkipBattleDialogue=false;draw();
  status("開発試験：出撃済み。通常のセーブには反映されません。");
  if(victoryScene){await game.development.defeatEnemies();if(game.snapshot().result!=="victory")throw Error("未達の勝利条件があります");await settleBattle()}else $("mapFrame").scrollIntoView?.({block:"start"})
 }finally{devFast=false;devSkipBattleDialogue=false;devWorking=false;draw();renderDevTest()}
}
async function devAction(kind){
 if(!developmentTest||!game?.development||devWorking)throw Error("開発試験のみ");
 const owner=game;devWorking=true;renderDevTest();
 try{
  clearMapSelection();if(kind==="hp")owner.development.enemyHpOne();
  else if(kind==="immortal")owner.development.invulnerable(!owner.development.status().invulnerable);
  else if(kind==="win"){devFast=true;const s=await owner.development.defeatEnemies();if(s.result!=="victory")status("現在の敵は撃破済み。増援または別の勝利条件が残っています")}
  else if(kind==="round"){
   const target=Number($("devRound").value),current=owner.snapshot().round;
   if(!Number.isInteger(target)||target<=current||target>Math.min(current+30,9999))throw Error("現在より先のターン（最大30ターン先）を指定してください");
   devFast=true;while(game===owner&&owner.snapshot().phase==="ally"&&owner.snapshot().round<target)await owner.enemyTurn()
  }
 }finally{devFast=false;devWorking=false;draw();renderDevTest()}
}
function drawStoryFlow(s){
 renderDevTest(s);
 const session=!!storySession,intermission=storyScreen==="intermission",title=storyScreen==="title",intro=storyScreen==="intro",direct=!!storySession?.firstDirect;
 $("storyTitleArt").hidden=!title;$("storyNewArt").disabled=$("storyLoadArt").disabled=loading||!storyConfig;
 $("trialControls").hidden=storyScreen!=="trial";
 $("storyBattleView").hidden=$("mapCommands").hidden=title||intermission||intro;
 $("storySlots").hidden=session||storyMenuMode==="choose";$("storyRouteFile").disabled=$("storyRead").disabled=session||loading||!canImportAuthored(s);
 $("storyDeployBack").hidden=!(session&&storyScreen==="battle"&&s.phase==="deploy")||direct;$("deploySystemBack").hidden=direct;$("storyDeployBack").disabled=s.busy||loading;
 $("storyExit").hidden=!(title||intermission||intro&&!loading);$("storyExit").textContent=title?"開発試験へ戻る":"タイトルへ戻る";
 if(title||intro||session&&storyScreen==="battle"&&s.phase!=="ended"&&!(s.phase==="deploy"&&deployBuildOpen))$("campaignPanel").hidden=true;
 if(title){$("optionSaveControls").hidden=true;$("optionSaveUnavailable").hidden=false;$("campaignPlayRecord").textContent="セーブデータ未選択";}
 drawDeploySystem(s);renderStoryManager();
 if(draftTestToken!==null){$("source").disabled=true;$("authoredLoad").disabled=true;$("storyRouteFile").disabled=true;$("storyRead").disabled=true}
 $("guideContext").textContent=s.phase==="deploy"?"まず勝敗条件と敵の配置を確認し、出撃準備を整えましょう。":s.phase==="ended"?"戦闘結果を確認しましょう。":"味方を選んで行動。必要なときに各項目を開いて確認できます。";
 if(intermission&&campaign){$("campaignHeading").textContent="インターミッション";const p=campaign.progress();$("campaignNext").textContent=p.cleared?"全章クリア":s.phase==="deploy"?"出撃準備へ":s.result==="defeat"?"再挑戦へ":"次の章へ";$("campaignNext").disabled=!!p.cleared||loading||s.busy;}
}
async function selectStoryRoute(raw){
 const story=window.ValdiaCampaignTrial.validateStory(raw);if(!story.stageFiles)throw Error("章ファイル参照 stageFiles が必要です");
 loader??=await import("./shared-character-loader.js?v=20261218-starter-passives");const sharedVersion=await loader.loadShared(story.designVersion),bridge=loader.authoredBridge(sharedVersion);
 storyConfig={story,bridge,sharedVersion};storyMenuMode="choose";storyScreen="title";renderStorySlots();$("storyInfo").textContent="章順 "+story.id+" ／ "+story.stageIds.length+"章";
}
async function readStoryRoute(){
 if(storySession||!canImportAuthored(game?.snapshot()))throw Error("戦闘中・未精算時は章順を変更できません");
 const file=$("storyRouteFile").files[0];if(!file||file.size>2000000)throw Error("2MB以下の章順JSONを選択してください");
 loading=true;try{await selectStoryRoute(JSON.parse(await file.text()))}finally{loading=false}
}
async function loadDefaultStoryRoute(){
 if(loading||storySession||!canImportAuthored(game?.snapshot()))return;
 loading=true;try{const r=await fetch("../../stages/story-manifest.json",{cache:"no-store"});if(r.status===404){$("storyInfo").textContent="正式章順未登録・制作データを手動選択できます。";return}if(!r.ok)throw Error("HTTP "+r.status);const body=await r.text();if(body.length>2000000)throw Error("章順JSONが大きすぎます");await selectStoryRoute(JSON.parse(body))}
 catch(e){$("storyInfo").textContent="正式章順の取得停止："+e.message+"／手動読込可能"}
 finally{loading=false;draw()}
}
async function openStoryChapter(config,slot,mode,{quick=false}={}){
 quick=developmentTest&&quick;
 if(!config||loading||!canImportAuthored(game?.snapshot()))throw Error("現在は章を開けません");
 checkpointPlayClock(true);const target=storyStore(config,slot),saved=target.read();if(mode==="new"&&saved||mode!=="new"&&!saved){renderStorySlots();throw Error("保存状態が変わりました。タイトルから選び直してください");}
 if((mode==="resume")!==!!saved?.suspend){renderStorySlots();throw Error("中断保存状態が変更されました。枠を選び直してください");}
 const chapter=target.chapterFile();if(!chapter)throw Error("全章クリア済み");
 const oldAuthored=authored,oldSource=$("source").value;let sessionOpened=false,openingPending=false;loading=true;
 try{
 const r=await fetch("../../"+chapter.path,{cache:"no-store"});if(!r.ok)throw Error("章データ取得失敗："+chapter.path);const stage=JSON.parse(await r.text());
 if(stage.id!==chapter.stageId||stage.designVersion!==config.story.designVersion)throw Error("章ID・人物制作版が章順と不一致");
 if(JSON.stringify(target.read())!==JSON.stringify(saved))throw Error("章読込中に保存が変更されました");
 const levels=Object.fromEntries(Object.entries(config.sharedVersion.entry.design.characters).filter(([,c])=>c.faction==="ally"&&Number.isInteger(c.joinLevel)).map(([k,c])=>[k,c.joinLevel]));
 for(const p of stage.placements.filter(p=>p.side==="ally"))levels[p.characterId]=p.level;
 if(mode==="new"&&!quick&&!await playOpening())return;
 openingPending=mode==="new"&&!quick;
 if(JSON.stringify(target.read())!==JSON.stringify(saved))throw Error("演出中に保存が変更されました");
 authored={stage,rules,bridge:config.bridge,levels,story:config.story,slot};
 await openAuthored(null,{resume:mode==="resume"});const o=[...$("source").options].find(o=>o.value==="authored");o.disabled=false;$("source").value="authored";
 const flow=window.ValdiaChapterHost.openingPlan(config.story,stage.id,mode,saved);
 playClock.bind(campaign,campaign.read());storySession={config,slot,firstDirect:flow.direct};sessionOpened=true;storyScreen=mode==="resume"?"battle":flow.direct?"intro":"intermission";syncPlayClock();$("storyInfo").textContent="スロット"+slot+" ／ "+stage.title;
 if(flow.direct){
  if(flow.before){
   if(!quick){
    draw();
    if(openingPending){finishOpeningTransition(true);openingPending=false}
    await runChapterScene("before");
   }
   // Save an empty (or restored) placement only AFTER the two chapter scenes finish.
   // This records completion without a new save schema; a loaded deployment does not replay them.
   checkpointPlayClock(true);playClock.adopt(campaign,campaign.saveDeployment(campaignTicket,deployment.list()));
  }
  storyScreen="battle";$("storyBattleView").hidden=$("mapCommands").hidden=false;status("出撃配置：5人の初期位置を決めてください");
 }
 if(mode==="resume"){$("storyBattleView").hidden=$("mapCommands").hidden=false;status("中断セーブから第"+game.snapshot().round+"ターンを再開しました");}
 }catch(e){if(!sessionOpened){authored=oldAuthored;$("source").value=oldSource}throw e}finally{
  loading=false;
  if(openingPending)finishOpeningTransition();
 }
}
async function storyNext(){
 if(!storySession)return reset();
 const s=game.snapshot();if(storyScreen!=="intermission"||s.busy)throw Error("インターミッションから出撃してください");
 if(s.phase==="deploy"){await runChapterScene("before");storyScreen="battle";$("storyBattleView").hidden=$("mapCommands").hidden=false;return}
 if(s.result==="defeat"&&campaignResult){await reset();if(game.snapshot().phase!=="deploy")throw Error("再出撃準備が完了していません");await runChapterScene("before");storyScreen="battle";$("storyBattleView").hidden=$("mapCommands").hidden=false;return}
 if(s.result==="victory"&&campaignResult){await openStoryChapter(storySession.config,storySession.slot,"load");return}
 throw Error("戦闘結果未精算")
}
async function exitStory({suspended=false}={}){
 if(storySession&&!["intermission","intro"].includes(storyScreen)&&!suspended)throw Error("戦闘中はタイトルへ戻れません");
 if(storyScreen==="title"){storyScreen="trial";return}
 if(!checkpointPlayClock()&&!window.confirm("プレイ時間の未保存分を破棄してタイトルへ戻りますか？ 育成・戦闘結果の保存済みデータは残ります。"))return;playClock.detach();$("playTimeNotice").textContent="";storySession=null;authored=null;chapterScenes=null;chapterSceneOwner=null;storyMenuMode="all";storyScreen="title";$("source").value="sample";await reset();renderStorySlots();$("storyInfo").textContent="保存スロットを選択してください";
}

const MapView=window.ValdiaStageMapView,turnPrompt=MapView.createTurnPrompt();let actionOpen=false,systemOpen=false,attackMode=false,moveAttackMode=false,moveTarget=null,infoOpen=false,committing=false;let terrainInspect=null;let mapZoom=1,pendingMove=null,terrainTiles=null,terrainOwner=null,terrainReady=false,terrainRevision=-1,terrainScene=null;
 // Optional hybrid renderer. Default and every fresh page load use legacy.
 const rendererSelect=$("mapRenderer"),rendererStatus=$("mapRendererStatus");
 let pixiGround=null;
 if(rendererSelect&&rendererStatus&&$("mapPixiGround")){
  try{pixiGround=window.ValdiaPixiGround?.create({mount:$("mapPixiGround"),view:MapView,notify:(state,message)=>{rendererStatus.textContent=message;rendererStatus.dataset.renderer=state;if(state==="pixi"){scheduleMapViewport();queueMicrotask(syncBattleObjectBatch)}if(state==="legacy"){rendererSelect.value="legacy";queueMicrotask(()=>{if(!routeRasterWanted())clearRouteRaster();syncBattleObjectBatch()});if(terrainReady)resizeMap()}}})??null}catch(e){console.warn("Pixi adapter unavailable",e)}
  rendererSelect.value="legacy";rendererSelect.disabled=!pixiGround;
  if(!pixiGround)rendererStatus.textContent="従来描画（試験機能なし）";
  rendererSelect.onchange=()=>{pixiGround?.setEnabled(rendererSelect.value==="pixi");if(!routeRasterWanted())clearRouteRaster();else scheduleMapViewport();syncBattleObjectBatch()};
  // A restored BFCache page keeps legacy rendering; user can opt in again.
  window.addEventListener("pagehide",()=>{rendererSelect.value="legacy";pixiGround?.setEnabled(false)});
 }
 let mapAnimationVisible=null,cameraIdleAt=0,cameraIdleTimer=null;
 function restoreCameraDecorations(){
  const wasMoving=cameraIdleAt!==0;if(cameraIdleTimer!==null)clearTimeout(cameraIdleTimer);cameraIdleTimer=null;cameraIdleAt=0;
   $("board").classList.remove("camera-moving");
  if((objectBatchWanted()||animatedGpuWanted())&&wasMoving)terrainScene?.refreshBatch?.();
   if(objectBatchWanted()||animatedGpuWanted()||routeRasterWanted())scheduleMapViewport();
  if(!document.hidden&&$("mapAnimation").checked&&$("qaOverlay").hidden&&$("movieOverlay").hidden&&$("mapSurface").getClientRects().length)$("mapTerrain").unpauseAnimations?.()
 }
 function holdCameraDecorations(){
  if(!viewportOptimized)return;
  cameraIdleAt=performance.now()+420;
  if(cameraIdleTimer!==null)return;
  terrainScene?.suspendBatch?.();$("board").classList.add("camera-moving");$("mapTerrain").pauseAnimations?.();
  function check(){if(pan.active()||pan.stats().points)cameraIdleAt=performance.now()+420;const left=cameraIdleAt-performance.now();if(left>0){cameraIdleTimer=setTimeout(check,left);return}restoreCameraDecorations()}
  cameraIdleTimer=setTimeout(check,170)
 }
 const terrainAnimator=MapView.createAnimator({loadImage:src=>{const image=new Image();image.src=src;return image},visible:()=>!document.hidden&&$("qaOverlay").hidden&&$("movieOverlay").hidden&&$("mapSurface").getClientRects().length>0,suspended:()=>viewportOptimized&&cameraIdleAt!==0,onTerrainTick:(elapsed,enabled)=>{routeRaster?.tick(elapsed,enabled);terrainScene?.tickAnimatedGpu?.()}});
 function syncMapAnimationVisibility(){const visible=!document.hidden&&$("qaOverlay").hidden&&$("movieOverlay").hidden&&$("mapSurface").getClientRects().length>0;if(visible===mapAnimationVisible)return;mapAnimationVisible=visible;if(!visible)terrainScene?.invalidateAnimatedGpu?.();if(visible&&viewportOptimized)scheduleMapViewport();terrainAnimator.refresh();if(visible&&$("mapAnimation").checked&&!cameraIdleAt)$("mapTerrain").unpauseAnimations?.();else $("mapTerrain").pauseAnimations?.()}
const assetBase=new URL("../../maps/terrain/masters/",document.baseURI).href;
const verifiedBridgeMasters={};
const depthMasks=new Map();
const mapPerfMode=new URLSearchParams(location.search).get("mapPerf");
const optimizedTerrain=mapPerfMode!=="legacy",viewportOptimized=optimizedTerrain&&mapPerfMode!=="shared";
const objectBatchParam=new URLSearchParams(location.search).get("objectBatch");
 const objectBatchExplicit=objectBatchParam==="1"?true:objectBatchParam==="0"?false:null;
 const objectBatchMobile=matchMedia("(pointer:coarse), (max-width:760px)").matches;
 const objectBatchEnabled=viewportOptimized&&(objectBatchExplicit===true||objectBatchExplicit===null&&objectBatchMobile);
 function objectBatchWanted(){return objectBatchEnabled&&!!window.ValdiaObjectSpriteBatch?.trialEnabled?.({explicit:objectBatchExplicit,optimized:viewportOptimized,mobile:objectBatchMobile,pixi:rendererSelect?.value==="pixi"&&!!pixiGround?.isActive()})}
 function showBattleObjectBatch(n=0){const el=$("mapObjectBatchStatus");if(!el)return;el.hidden=!objectBatchWanted();el.textContent=n?"静止物体："+n+"個を一括描画":"静止物体：従来描画・準備中"}
 const animatedGpuTrial=viewportOptimized&&new URLSearchParams(location.search).get("animatedGpu")==="1";
 if($("mapAnimatedGpuStatus"))$("mapAnimatedGpuStatus").hidden=!animatedGpuTrial;
 function animatedGpuWanted(){return animatedGpuTrial&&rendererSelect?.value==="pixi"&&!!pixiGround?.isActive()&&!document.hidden&&!cameraIdleAt&&$("qaOverlay").hidden&&$("movieOverlay").hidden&&$("mapSurface").getClientRects().length>0}
 function showBattleAnimatedGpu(n=0,msg="準備中"){const el=$("mapAnimatedGpuStatus");if(el){el.hidden=!animatedGpuTrial;el.textContent="動く物体GPU："+(n?n+"個":msg)}}
 function syncBattleObjectBatch(){if(!objectBatchWanted()){terrainScene?.invalidateBatch?.(true);showBattleObjectBatch()}else if($("mapObjectBatchStatus")?.hidden)showBattleObjectBatch();if(!animatedGpuWanted()){terrainScene?.invalidateAnimatedGpu?.();if(animatedGpuTrial)showBattleAnimatedGpu(0,"従来描画")}if(objectBatchWanted()||animatedGpuWanted())scheduleMapViewport()}
const nightTextureCache=optimizedTerrain?window.ValdiaNightTextureCache?.create():null;
// Motion cache trial: automatically active only with the mobile Pixi trial.
const routeCacheParam=new URLSearchParams(location.search).get("mapRouteCache");
const routeRasterExplicit=viewportOptimized&&routeCacheParam==="1";
const routeRasterMobile=viewportOptimized&&routeCacheParam!=="0"&&matchMedia("(pointer:coarse), (max-width:760px)").matches;
const routeRasterEnabled=routeRasterExplicit||routeRasterMobile;
const routeRasterMotion=!routeRasterExplicit||new URLSearchParams(location.search).get("routeMotion")==="1";
function routeRasterWanted(){return routeRasterEnabled&&(routeRasterExplicit||rendererSelect?.value==="pixi")}
let routeRasterGroup=null;
const routeRaster=routeRasterEnabled?window.ValdiaConnectionRasterCache?.create({motion:routeRasterMotion,animated:routeRasterMotion&&new URLSearchParams(location.search).get("routeFrames")!=="0",notify:state=>{$("mapRouteCacheStatus").textContent="道・川："+state}}):null;
if(routeRaster){$("mapRouteCacheStatus").hidden=!routeRasterWanted();$("mapRouteCacheStatus").textContent="道・川：従来表示（準備前）"}
function clearRouteRaster(){routeRaster?.clear();routeRasterGroup=null;if(routeRaster){$("mapRouteCacheStatus").hidden=!routeRasterWanted();$("mapRouteCacheStatus").textContent="道・川：従来表示（準備前）"}}
function prepareRouteRaster(){
 if(!routeRaster||!routeRasterWanted()||routeRasterGroup||document.hidden||cameraIdleAt!==0||(!routeRasterExplicit&&!pixiGround?.isActive()))return;
 $("mapRouteCacheStatus").hidden=false;
 const svg=$("mapTerrain"),group=svg.querySelector(".connection-engine-layer");
 if(!group||!group.getClientRects().length)return;
 routeRasterGroup=group;void routeRaster.prepare(group,svg,72/window.ValdiaReadonlyEditorAdapter.GEOMETRY.height)
}
window.addEventListener("pagehide",clearRouteRaster);
window.addEventListener("pagehide",()=>terrainScene?.invalidateBatch?.(true));
document.addEventListener("visibilitychange",()=>{if(document.hidden){terrainScene?.invalidateBatch?.(true);clearRouteRaster()}else scheduleMapViewport()});
window.addEventListener("pageshow",()=>{if(routeRaster)scheduleMapViewport()});

let performanceOwner=null,performanceScene=null,maskOwner=null,viewportStats=null,terrainBuilds=0,lastCameraScroll=null;
const cameraQueue=MapView.createCameraScheduler({
 request:cb=>requestAnimationFrame(cb),cancel:id=>cancelAnimationFrame(id),
 apply:(dx,dy)=>{holdCameraDecorations();$("board").scrollBy(dx,dy)},
 update:()=>{const board=$("board");updateMapViewport();positionActionMenu();lastCameraScroll={x:board.scrollLeft,y:board.scrollTop}}
});
// Overview shares the board's logical coordinates. Only its viewport changes on scroll.
let miniOwner=null,miniRevision=-1,miniRoster="",miniRect="";
function miniElement(tag,attrs){
 const n=document.createElementNS("http://www.w3.org/2000/svg",tag);
 for(const [key,v] of Object.entries(attrs))n.setAttribute(key,String(v));
 return n
}
function drawMini(occupied,w,h,revision){
 const svg=$("fieldMini");
 if(miniOwner!==game||miniRevision!==revision){
  miniOwner=game;miniRevision=revision;miniRoster=miniRect="";
  const map=revision>0?game.map.renderMap():game.stage.map;
  svg.setAttribute("viewBox","0 0 "+w+" "+h);
  svg.style.width="min(30%, "+Math.min(144,110*w/h)+"px)";
  svg.style.aspectRatio=w+"/"+h;
  const paths=new Map();
  for(const o of map.objects??[]){
   const key=o.c+","+o.r,id=o.id,t=terrainTiles?.get(id);
   const tone=/river/.test(id)?"#639ec3":/road/.test(id)?"#c3a370":/tent/.test(id)&&!id.startsWith("decal")?"#e2bb88":/rock/.test(id)?"#879194":/tree|forest|bush|木|森/.test(id+" "+t?.name)?"#1b382e":null;
   if(!tone||!Number.isInteger(o.c)||!Number.isInteger(o.r))continue;
   const d="M"+MapView.vertices(key).map(p=>p.map(Math.round).join(",")).join("L")+"Z";
   paths.set(tone,(paths.get(tone)||"")+d)
  }
  $("miniLand").replaceChildren(...Array.from(paths,([fill,d])=>miniElement("path",{fill,d})));
  $("miniTeam").replaceChildren()
 }
 const cells=[];
 for(const [cell,u] of occupied)if(cell&&(u.side==="ally"||u.side==="enemy"))cells.push([cell,u.side]);
 const sig=cells.join("|");
 if(sig!==miniRoster){
  miniRoster=sig;
  $("miniTeam").replaceChildren(...cells.map(([cell,side])=>{
   const [cx,cy]=MapView.center(cell);
   return miniElement("circle",{cx,cy,r:Math.max(12,w*.019),fill:side==="enemy"?"#ff5656":"#4ad7ff",stroke:side==="enemy"?"#4c1010":"#092443","stroke-width":Math.max(4,w*.006)})
  }))
 }
}
function miniViewport(surface,board,w,h){
 const svg=$("fieldMini");if(svg.hasAttribute("hidden")||!board.width||!board.height)return;
 const v=MapView.viewportBounds(surface,board,w,h,0);if(!v)return;
 const x=Math.max(0,v.x),y=Math.max(0,v.y);
 const dims=[x,y,Math.max(0,Math.min(w,v.x+v.w)-x),Math.max(0,Math.min(h,v.y+v.h)-y)].map(Math.round);
 const sig=dims.join(",");if(sig===miniRect)return;miniRect=sig;
 const rect=$("miniView");
 ["x","y","width","height"].forEach((k,i)=>rect.setAttribute(k,dims[i]))
}
function updateMapViewport(){
 if(document.hidden||!game)return;
 const board=$("board"),surface=$("mapSurface"),canvas=$("canvas"),r=board.getBoundingClientRect();
 const bounds=surface.getBoundingClientRect(),area={left:r.left+board.clientLeft,top:r.top+board.clientTop,width:board.clientWidth,height:board.clientHeight};
 miniViewport(bounds,area,canvas.width,canvas.height);
 if(!viewportOptimized||!terrainReady||!performanceScene)return;
 const view=MapView.viewportBounds(bounds,area,canvas.width,canvas.height);
 if(!view)return;
 prepareRouteRaster();
 const stat=performanceScene.cullViewport(view);
 if(stat){viewportStats=stat;if(stat.changed)terrainAnimator.tick()}
}
function scheduleMapViewport(){cameraQueue.schedule()}
// Opt-in local diagnostic. No background sampling, uploads or saved data.
// rAF intervals are a scheduling proxy, not a GPU or physical-display FPS meter.
if(new URLSearchParams(location.search).get("mapMeasure")==="1"){
 const button=$("mapMeasure"),status=$("mapMeasureStatus"),routeToggle=$("mapMeasureConnections"),terrain=$("mapTerrain");button.hidden=status.hidden=$("mapMeasureConnectionsControl").hidden=false;
 routeToggle.checked=true;
 routeToggle.onchange=()=>{terrain.classList.toggle("measure-hide-connections",!routeToggle.checked);status.textContent=routeToggle.checked?"道・川表示ON：左側で同じ操作をしてください":"道・川表示OFF：地形効果はそのままです。同じ左側で操作してください"};
 const mapSide=()=>{const board=$("board"),surface=$("mapSurface"),x=board.scrollLeft+board.clientWidth/2-surface.offsetLeft;return surface.offsetWidth>0?(x<surface.offsetWidth/2?"左":"右"):"不明"};
 status.textContent=viewportOptimized?"画面範囲描画版":optimizedTerrain?"適正化第1版":"従来版";
 button.onclick=()=>{
  if(button.disabled||!terrainReady)return;
  button.disabled=routeToggle.disabled=true;status.textContent="計測中・マップを動かしてください";
  const owner=game,times=[],startNodes=$("mapTerrain").querySelectorAll("*").length,startBuilds=terrainBuilds,startCache=nightTextureCache?.stats().assets??0;let start=null,last=null;const startSide=mapSide(),routeOn=routeToggle.checked;
  function sample(t){
   if(document.hidden||game!==owner||!terrainReady){button.disabled=routeToggle.disabled=false;status.textContent="計測中断";return}
   if(start===null)start=t;else times.push(t-last);last=t;
   if(t-start<4000){requestAnimationFrame(sample);return}
   const sorted=times.slice().sort((a,b)=>a-b),fps=times.length*1000/(t-start),p95=sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]??0,svg=$("mapTerrain");
   status.textContent=(routeOn?"道川ON":"道川OFF")+"・"+startSide+"→"+mapSide()+"・"+(optimizedTerrain?"適正化":"従来")+"：更新 "+fps.toFixed(1)+"/秒・95%間隔 "+p95.toFixed(1)+"ms・フィルター "+svg.querySelectorAll("[filter]").length+"・変換素材 "+(svg.dataset.nightTextures??"0")+(viewportStats?"・範囲内 "+viewportStats.visible+"/"+viewportStats.total:"")+"・要素 "+startNodes+"→"+svg.querySelectorAll("*").length+"・地形再構築 "+(terrainBuilds-startBuilds)+"回・素材 "+startCache+"→"+(nightTextureCache?.stats().assets??0)+"・予約 "+cameraQueue.stats().pending+"・地形タイマー "+terrainAnimator.stats().timer+"・休止タイマー "+(cameraIdleTimer===null?0:1);button.disabled=routeToggle.disabled=false
  }
  requestAnimationFrame(sample)
 }
}
// Load both frames and actual composite image parts, not unused composite thumbnails.
async function prepareDepthMasks(tiles,map,owner){
 const D=window.ValdiaDepthOrder;if(!D?.alphaMask)return;
 const eligible=new Map();
 function include(t){
  if(!t||!Number.isInteger(t.width)||!Number.isInteger(t.height)||t.width*t.height>2000000||t.width<1||t.height<1)return;
  for(const src of [t.image,(!t.connection&&t.animation?.frame2Src)].filter(Boolean)){
   const prev=eligible.get(src);if(prev&&(prev.width!==t.width||prev.height!==t.height))eligible.set(src,{invalid:true});else if(!prev)eligible.set(src,t)
  }
 }
 const used=new Set((map?.objects??[]).map(o=>o.id));
 for(const t of tiles.values())if((!optimizedTerrain||used.has(t.id))&&t.kind==="object"&&t.type!=="bridge"&&!t.lightSource){
  if(Array.isArray(t.compositeParts)&&t.compositeParts.length&&t.compositeParts.every(p=>tiles.has(p.id)))for(const p of t.compositeParts)include(tiles.get(p.id));else include(t)
 }
 let changed=false;
 for(const [src,t] of eligible){
  if(game!==owner)return;
  if(t.invalid||depthMasks.has(src))continue;
  try{
   const im=new Image();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("mask timeout")),5000);im.onload=()=>{clearTimeout(timer);resolve()};im.onerror=()=>{clearTimeout(timer);reject(Error("mask image unavailable"))};im.src=src});
   if(game!==owner)return;
   if(im.naturalWidth!==t.width||im.naturalHeight!==t.height)continue;
   const c=document.createElement("canvas");c.width=t.width;c.height=t.height;
   const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)continue;
   ctx.drawImage(im,0,0);const data=ctx.getImageData(0,0,t.width,t.height).data;
   depthMasks.set(src,D.alphaMask(t.width,t.height,data));c.width=c.height=1;changed=true;
  }catch(e){console.warn("遮蔽マスク未取得・矩形判定を維持",t.id,e)}
 }
 if(changed&&game===owner){terrainOwner=null;draw()}
}

function bridgeImageSize(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve([im.naturalWidth,im.naturalHeight]);im.onerror=()=>reject(Error("橋画像を取得できない"));im.src=src})}
const terrainAssetsReady=fetch(assetBase+"library-index.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).then(async raw=>{
 terrainTiles=MapView.masterTiles(raw,assetBase);
 await Promise.all([...terrainTiles.values()].filter(t=>t.kind==="object"&&t.type==="bridge"&&t.destruction?.kind==="bridge"&&t.destruction.repairable===true&&t.destruction.image&&!t.animation&&!t.compositeParts&&!t.lightSource).map(async t=>{
  try{const [a,b]=await Promise.all([bridgeImageSize(t.image),bridgeImageSize(t.destruction.image)]);if(a[0]!==t.width||a[1]!==t.height||a[0]!==b[0]||a[1]!==b[1])throw Error("橋の画像寸法不一致");verifiedBridgeMasters[t.id]={kind:t.kind,type:t.type,name:t.name,destruction:{...t.destruction}}}catch(e){console.warn("破壊後画像を検証できないため操作対象外",t.id,e)}
 }));
 terrainOwner=null;draw()
}).catch(()=>{$("mapAssetStatus").textContent="素材索引取得失敗・仮表示"});
function bridgeRules(base){const bindings={...base.bindings};for(const t of draftLocalTiles.values())if(t.terrainEffectId&&Object.hasOwn(base.definitions??{},t.terrainEffectId))bindings[t.id]=t.terrainEffectId;for(const t of terrainTiles?.values()??[]){if(t.kind==="object"&&t.type==="bridge"&&t.terrainEffectId==="bridge"&&base.definitions?.bridge)bindings[t.id]="bridge"}return {...base,bindings,bridgeMasters:{...verifiedBridgeMasters}}}
const center=MapView.center;
function path(k){ctx.beginPath();MapView.vertices(k).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()}
let cameraBusy=false,cameraOwner=null,cameraRAF=0,cameraCell=null;
let unitMotion=null,skipNpcMotionOwner=null,npcFocus=null;
function motionEnabled(owner,npc=true){return owner===game&&(!npc||skipNpcMotionOwner!==owner)&&$("mapAnimation").checked&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&$("qaOverlay").hidden&&$("movieOverlay").hidden&&!$("storyBattleView").hidden&&$("board").clientWidth>0&&$("board").clientHeight>0}
function followNpc(point,initial=false){
 const board=$("board"),surface=$("mapSurface"),b=$("canvas"),ratio=surface.offsetWidth/b.width;if(!ratio)return;
 const x=point[0]*ratio+surface.offsetLeft,y=point[1]*ratio+surface.offsetTop,w=board.clientWidth,h=board.clientHeight;
 const mx=Math.min(64,w/4),my=Math.min(64,h/4);
 const axis=(p,scroll,size,edge,max)=>Math.max(0,Math.min(max,initial&&(p<scroll||p>scroll+size)?p-size/2:p<scroll+edge?p-edge:p>scroll+size-edge?p-size+edge:scroll));
 const left=axis(x,board.scrollLeft,w,mx,Math.max(0,board.scrollWidth-w)),top=axis(y,board.scrollTop,h,my,Math.max(0,board.scrollHeight-h));
 if(Math.abs(left-board.scrollLeft)>1)board.scrollLeft=left;if(Math.abs(top-board.scrollTop)>1)board.scrollTop=top;
}
function makeMotionMarker(u,s){
 const svg=$("mapMotion"),ns="http://www.w3.org/2000/svg";
 const el=(tag,attrs,parent)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent?.append(n);return n};
 const g=el("g",{"data-motion-unit":u.id}),body=el("g",{},g),cfg=game.stage.factionConfig;
 const color=cfg?(factionColors[cfg.factions.findIndex(f=>f.id===(u.factionId??cfg.factions.find(f=>f.control==="player")?.id))]??"#717982"):u.side==="ally"?"#447db1":s.squads[u.group]?.active?"#b34c4c":"#717982";
 el("circle",{r:21,fill:color},body);let art="";try{art=window.ValdiaDialoguePlaceholders?.previewUrl(u.characterId,game.characters[u.characterId]?.name,u.classId??u.movementClass,u.side,"field")||""}catch(_){}
 if(art)el("image",{href:art,x:-15,y:-26,width:30,height:37.5},body);
 const label=(text,y,size,fill="#fff",bold=false)=>{const n=el("text",{x:0,y,"text-anchor":"middle","font-family":"sans-serif","font-size":size,"font-weight":bold?"bold":"normal",fill,stroke:"#18222bdd","stroke-width":3,"stroke-linejoin":"round","paint-order":"stroke"},g);n.textContent=text};
 label(u.side==="ally"?(game.characters[u.characterId]?.name??"味方").slice(0,3):u.group+"："+u.id,-1,12,"#fff",true);
 label(u.hp+"/"+u.maxHp,12,11);if(common)label("STA "+u.sta+"/"+u.maxSta,29,10,"#e9d09a");if(u.acted)label("済",-13,11);
 svg.setAttribute("viewBox","0 0 "+$("canvas").width+" "+$("canvas").height);svg.replaceChildren(g);svg.removeAttribute("hidden");return {g,body}
}
// Store the player's camera once for the enemy phase, then reuse its close-up.
function cameraFocusPoint(point){
 const board=$("board"),surface=$("mapSurface"),canvas=$("canvas"),ratio=surface.offsetWidth/canvas.width;
 return window.ValdiaUnitMovementView.focusOffset(point,ratio,surface.offsetLeft,surface.offsetTop,board.clientWidth,board.clientHeight,board.scrollWidth,board.scrollHeight)
}
function applyCameraPoint(point){const b=$("board");holdCameraDecorations();b.scrollLeft=point[0];b.scrollTop=point[1]}
function beginNpcFocus(owner,renderer){
 if(npcFocus?.owner===owner)return;
 const b=$("board"),surface=$("mapSurface"),c=$("canvas"),ratio=surface.offsetWidth/c.width;
 if(!ratio)return;
 const point=MapView.visibleMapCenter(b.scrollLeft,b.scrollTop,b.clientWidth,b.clientHeight,surface.offsetLeft,surface.offsetTop,surface.offsetWidth,surface.offsetHeight,ratio);
 npcFocus={owner,zoom:mapZoom,point};
 mapZoom=renderer.focusZoom(mapZoom);resizeMap();applyCameraPoint(cameraFocusPoint(point))
}
const combatChoice=window.ValdiaCombatChoiceView.create();
function keepMapFrameVisible(){
 const frame=$("mapFrame"),r=frame.getBoundingClientRect(),v=window.visualViewport,top=v?.offsetTop??0,height=v?.height??window.innerHeight;
 if(r.top<top||r.bottom>top+height)frame.scrollIntoView?.({block:"start",behavior:"instant"});
}
function choicePoints(actor,target){return [actor?.cell,target?.cell].filter(Boolean).map(MapView.center)}
function focusCombatChoice(ticket){
 if(!ticket||ticket.owner!==game)return;
 const b=$("board"),c=$("canvas"),base=cameraBase(),limits=MapView.zoomBounds(c.width,c.height,b.clientWidth,b.clientHeight,base);
 const choiceView=window.ValdiaCombatChoiceView,focus=ticket.kind==="reaction"?choiceView.attackFocus:choiceView.pairFocus;
 const f=focus(ticket.points,{zoom:ticket.zoom,base,mapWidth:c.width,viewWidth:b.clientWidth,viewHeight:b.clientHeight,minZoom:limits.min});
 if(!f)return;mapZoom=f.zoom;resizeMap();applyCameraPoint(cameraFocusPoint(f.point));
 const svg=$("mapEncounter"),ns="http://www.w3.org/2000/svg";svg.setAttribute("viewBox","0 0 "+c.width+" "+c.height);svg.replaceChildren();
 const element=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));svg.append(e);return e};
 for(const [i,xy] of ticket.points.entries()){
  const [x,y]=xy,incoming=ticket.kind==="reaction"&&i===0;
  if(incoming){
   element("circle",{cx:x,cy:y,r:29,fill:"#ffb15b","fill-opacity":.21,stroke:"#ffd38b","stroke-width":2});
   element("circle",{class:"incoming-attack-pulse",cx:x,cy:y,r:32,fill:"none",stroke:"#ffb259","stroke-width":5});
   element("path",{d:`M ${x-7} ${y-40} L ${x+7} ${y-40} L ${x} ${y-30} Z`,fill:"#ffdb91",stroke:"#7f2b1c","stroke-width":1.5});
  }
  element("circle",{cx:x,cy:y,r:25,fill:"none",stroke:incoming?"#ffecb1":i===0?"#ff947e":"#9dd4ff","stroke-width":incoming?4:3,"stroke-dasharray":i===0?"none":"6 3"});
 }
 svg.removeAttribute("hidden");
}
function openCombatChoice(kind,actor,target){
 // For a stationary attacker, save the player camera just as movement does.
 if(kind==="reaction"&&game?.snapshot().phase==="enemy")beginNpcFocus(game,window.ValdiaUnitMovementView);
 const ticket=combatChoice.open(game,kind,mapZoom,choicePoints(actor,target));abortMapGesture();
 $("mapFrame").classList.add("choice-open");$(kind).hidden=false;$(kind).scrollTop=0;
 focusCombatChoice(ticket);keepMapFrameVisible();return ticket
}
function updateCombatChoice(ticket,actor,target){const points=choicePoints(actor,target);if(ticket.points.length===points.length&&ticket.points.every((p,i)=>p[0]===points[i][0]&&p[1]===points[i][1]))return;if(combatChoice.update(ticket,points))focusCombatChoice(ticket)}
function closeCombatChoice(ticket){
 if(!combatChoice.close(ticket))return false;
 $(ticket.kind).hidden=true;$("mapFrame").classList.remove("choice-open");const svg=$("mapEncounter");svg.setAttribute("hidden","");svg.replaceChildren();
 if(ticket.owner===game){mapZoom=ticket.zoom;resizeMap();if(ticket.points.length)applyCameraPoint(cameraFocusPoint(ticket.points[0]));}
 // Do not scroll to any controls below the battlefield; the next NPC move remains in view.
 keepMapFrameVisible();return true
}
async function presentExperience(event){
 if(devFast||document.hidden||$("storyBattleView").hidden)return;
 const box=$("mapExperience"),bar=$("mapExpBar"),label=$("mapExpValue"),title=$("mapExpName");
 title.textContent=event.name+"　EXP +"+event.gained;bar.max=100;bar.value=event.beforeExp;
 label.textContent="Lv "+event.beforeLevel+"　"+event.beforeExp+"/100";
 box.hidden=false;keepMapFrameVisible();
 try{await new Promise(resolve=>{
  let stop=null,clock=null,frame=0,closed=false;
  const done=()=>{if(closed)return;closed=true;clearTimeout(clock);clearTimeout(stop);cancelAnimationFrame(frame);box.removeEventListener("click",done);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",done);resolve()};
  const visibility=()=>{if(document.hidden)done()};
  box.addEventListener("click",done);document.addEventListener("visibilitychange",visibility);window.addEventListener("pagehide",done);
  const start=performance.now(),duration=matchMedia("(prefers-reduced-motion: reduce)").matches?1:650;
  function step(now){if(closed)return;const n=Math.min(event.gained,Math.max(0,Math.floor(event.gained*(now-start)/duration)));const total=event.beforeExp+n,level=Math.min(50,event.beforeLevel+Math.floor(total/100)),exp=level===50?0:total%100;bar.value=level===50?100:exp;label.textContent=level===50?"Lv 50　MAX":"Lv "+level+"　"+exp+"/100";if(now-start<duration)frame=requestAnimationFrame(step);else clock=setTimeout(done,430)}
  frame=requestAnimationFrame(step);stop=setTimeout(done,1800)
 })}finally{box.hidden=true}
}
async function presentFieldLevel(event){
 if(devFast||$("storyBattleView").hidden||!event.alive)return;
 const owner=game,box=$("mapLevelUp"),b=$("board"),surface=$("mapSurface"),canvas=$("canvas"),ratio=surface.offsetWidth/canvas.width;
 const saved=ratio?MapView.visibleMapCenter(b.scrollLeft,b.scrollTop,b.clientWidth,b.clientHeight,surface.offsetLeft,surface.offsetTop,surface.offsetWidth,surface.offsetHeight,ratio):null;
 const unit=owner.snapshot().units.find(u=>u.id===event.id);
 $("mapLevelName").textContent=event.name+"　Lv "+event.from+" → "+event.to;
 const stats=[["HP","maxHp"],["ATK","atk"],["DEF","def"],["AGI","agi"],["DEX","dex"],["SP","maxSp"]];
 $("mapLevelGains").replaceChildren(...stats.map(([key,field])=>{
  const gain=event.delta[key]??0,value=unit?.[field],row=document.createElement("span"),label=document.createElement("span"),change=document.createElement("span");
  row.className="level-stat";label.textContent=key+" "+(Number.isFinite(value)?value-gain:"—");
  change.textContent="+"+gain;change.className=gain>0?"level-gain":"level-flat";row.append(label,change);return row
 }));
 abortMapGesture();box.hidden=false;keepMapFrameVisible();applyCameraPoint(cameraFocusPoint(MapView.center(event.cell)));
 try{await new Promise(resolve=>{
  let closed=false;
  const done=()=>{if(closed)return;closed=true;box.removeEventListener("click",done);window.removeEventListener("pagehide",leave);resolve()};
  const leave=e=>{if(!e.persisted)done()};
  box.addEventListener("click",done);window.addEventListener("pagehide",leave);
 })}finally{box.hidden=true;if(owner===game&&saved)applyCameraPoint(cameraFocusPoint(saved))}
}
function restoreNpcFocus(){
 const saved=npcFocus;npcFocus=null;if(!saved||saved.owner!==game)return;
 mapZoom=saved.zoom;resizeMap();applyCameraPoint(cameraFocusPoint(saved.point))
}
async function presentUnitRoute(owner,u,s,route,npc){
 const renderer=window.ValdiaUnitMovementView,svg=$("mapMotion"),button=$("mapMotionSkip");
 if(!renderer||!svg||!button||!motionEnabled(owner,npc)||unitMotion||route.length<2)return;
 const points=route.map(MapView.center),marker=makeMotionMarker(u,s),motion={owner,id:u.id,npc,point:points[0],marker,depth:false,stop:null,skipped:false};
 unitMotion=motion;marker.g.setAttribute("transform","translate("+points[0].join(" ")+")");button.hidden=false;button.textContent=npc?"敵移動演出をスキップ":"移動演出をスキップ";abortMapGesture();
 const enabled=()=>unitMotion===motion&&!motion.skipped&&motionEnabled(owner,npc);
 async function play(options){
  if(!enabled())return;
  const animation=renderer.play({...options,enabled});
  motion.stop=()=>{motion.skipped=true;animation.stop()};await animation.promise
 }
 try{
  draw();
  if(npc){
   beginNpcFocus(owner,renderer);
   const b=$("board"),from=[b.scrollLeft,b.scrollTop],to=cameraFocusPoint(points[0]);
   if(Math.hypot(to[0]-from[0],to[1]-from[1])>2)await play({points:[from,to],stepMs:260,ease:renderer.smooth,onFrame:applyCameraPoint})
  }
  await play({points,onFrame:point=>{
   motion.point=point;marker.g.setAttribute("transform","translate("+point.join(" ")+")");
   if(motion.depth&&!terrainScene?.moveVisual(u.id,MapView.footAt(point)))throw Error("移動表示が切断されました");
   if(npc)applyCameraPoint(cameraFocusPoint(point));else{holdCameraDecorations();followNpc(point,point===points[0])}
  }})
 }finally{
  if(unitMotion===motion){unitMotion=null;svg.setAttribute("hidden","");svg.replaceChildren();button.hidden=true}
 }
}
async function presentNpcMove(event){
 const owner=game,s=owner?.snapshot(),u=s?.units.find(v=>v.id===event.id&&v.hp>0&&v.cell===event.from);
 if(!u||!s.busy||s.phase!=="enemy")return;
 keepMapFrameVisible();await presentUnitRoute(owner,u,s,event.path,true)
}
async function presentAllyMove(m,route){
 const owner=m.owner,s=owner.snapshot(),u=s.units.find(v=>v.id===m.id&&v.hp>0&&v.cell===route[0]);
 if(owner!==game||s.phase!=="ally"||s.busy||!u)return;
 try{await presentUnitRoute(owner,u,s,route,false)}catch(e){console.warn("味方の移動演出を省略",e)}
}
if($("mapMotionSkip"))$("mapMotionSkip").onclick=()=>{if(unitMotion){if(unitMotion.npc)skipNpcMotionOwner=unitMotion.owner;unitMotion.skipped=true;unitMotion.stop?.()}};
document.addEventListener("visibilitychange",()=>{if(document.hidden)unitMotion?.stop?.()});
window.addEventListener("pagehide",()=>unitMotion?.stop?.());

const pan=MapView.createPan(),touchFence=MapView.createTouchFence();
function abortMapGesture({keepTouchFence=false}={}){cameraQueue.clear();lastCameraScroll=null;pan.reset();if(!keepTouchFence)touchFence.reset();$("board").classList.remove("panning");restoreCameraDecorations()}
function captainCell(){const us=game?.snapshot().units??[];return (us.find(u=>u.side==="ally"&&u.hp>0&&(u.id==="leader-fixed"||u.role==="captain"||u.characterId==="mira"))??us.find(u=>u.side==="ally"&&u.hp>0))?.cell??null}
function cameraBase(){const b=$("canvas"),v=$("board");return b.width<=700?Math.min(v.clientWidth||b.width,b.width):b.width}
function centerCamera(cell=null){const b=$("canvas"),v=$("board"),point=cell?MapView.center(cell):[b.width/2,b.height/2],ratio=$("mapSurface").offsetWidth/b.width,offset=MapView.cameraOffset(point,b.width,b.height,v.clientWidth,v.clientHeight,ratio);v.scrollLeft=offset.x;v.scrollTop=offset.y}
function finishCamera(){cancelAnimationFrame(cameraRAF);cameraRAF=0;if(!cameraBusy)return;cameraBusy=false;mapZoom=1;resizeMap();if(cameraOwner===game)centerCamera(cameraCell);cameraOwner=null;cameraCell=null;$("mapCameraStatus").hidden=true}
function startCamera(){
 if(!game||game.snapshot().phase!=="ally")return;
 if(cameraBusy)finishCamera();const b=$("canvas"),v=$("board");
 mapZoom=1;resizeMap();const mobile=matchMedia("(pointer: coarse)").matches,cell=captainCell();
 if(!mobile){centerCamera();return}centerCamera(cell);
 if(!cell||matchMedia("(prefers-reduced-motion: reduce)").matches||document.hidden)return;
 cameraBusy=true;cameraOwner=game;cameraCell=cell;$("mapCameraStatus").hidden=false;
 const fit=Math.max(.05,MapView.overviewZoom(b.width,b.height,v.clientWidth,v.clientHeight,cameraBase())),start=performance.now(),p=MapView.center(cell);
 function frame(now){
  if(!cameraBusy)return;if(cameraOwner!==game||document.hidden||now-start>=3000){finishCamera();return}
  holdCameraDecorations();const t=MapView.introFrame(now-start);mapZoom=1+(fit-1)*t;resizeMap();
  const point=[p[0]+(b.width/2-p[0])*t,p[1]+(b.height/2-p[1])*t],ratio=$("mapSurface").offsetWidth/b.width,offset=MapView.cameraOffset(point,b.width,b.height,v.clientWidth,v.clientHeight,ratio);
  v.scrollLeft=offset.x;v.scrollTop=offset.y;cameraRAF=requestAnimationFrame(frame)
 }cameraRAF=requestAnimationFrame(frame)
}
function installMapPan(){
 const toggle=$("miniToggle"),mini=$("fieldMini");
 const option=$("optionMini"),key=developmentTest?"valdia_test_minimap_v1":"valdia_option_minimap_v1";
 function setMini(on,persist=true){
  option.checked=on;mini.toggleAttribute("hidden",!on);
  toggle.setAttribute("aria-pressed",String(on));toggle.textContent="ミニマップ "+(on?"ON":"OFF");
  if(persist)try{localStorage.setItem(key,on?"1":"0")}catch(_){}
  if(on&&game)scheduleMapViewport()
 }
 setMini(readDisplayOption(key),false);
 toggle.onclick=()=>setMini(!option.checked);
 option.onchange=()=>setMini(option.checked);
 if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>scheduleMapViewport()).observe($("board"));
 if(!viewportOptimized)$("board").addEventListener("scroll",scheduleMapViewport,{passive:true});
 let lastTouchDrag=-Infinity;
 const board=$("board");
 // In iOS, pointer capture alone cannot always block scroll chaining.
 // Fence deliberate touches starting on the board; normal taps and the rest
 // of the page retain native controls. A native app sheet can still dismiss.
 board.addEventListener("touchstart",e=>touchFence.start(e.changedTouches),{passive:true,capture:true});
 board.addEventListener("touchmove",e=>{if(touchFence.move(e.touches)&&e.cancelable)e.preventDefault()},{passive:false,capture:true});
 document.addEventListener("touchend",e=>touchFence.end(e.changedTouches),{passive:true,capture:true});
 board.addEventListener("touchcancel",()=>abortMapGesture(),{passive:true,capture:true});
 board.addEventListener("pointerdown",e=>{
  if(cameraBusy||unitMotion)return;
  if(e.pointerType==="touch"&&e.isPrimary&&pan.stats().points){cameraQueue.clear();pan.reset()}
  if(e.pointerType==="mouse"&&e.button===0)pan.clearClick();
  const repeat=e.pointerType==="touch"&&e.isPrimary&&performance.now()-lastTouchDrag<420;
  if(repeat&&cameraIdleTimer!==null)holdCameraDecorations();
  lastTouchDrag=-Infinity;
  const active=pan.down(e.pointerId,e.pointerType,e.button,e.clientX,e.clientY,repeat);
  if(e.pointerType==="touch"||active){try{e.target.setPointerCapture(e.pointerId)}catch(_){}}
  if(active){board.classList.add("panning");e.preventDefault()}
 });
 board.addEventListener("pointermove",e=>{
  const d=pan.move(e.pointerId,e.clientX,e.clientY);if(!d)return;
  board.classList.add("panning");if(viewportOptimized)cameraQueue.enqueue(-d.dx,-d.dy);else{board.scrollLeft-=d.dx;board.scrollTop-=d.dy}
  e.preventDefault()
 });
 function release(e,cancel){
  if(!pan.has(e.pointerId))return;
  if(cancel){abortMapGesture({keepTouchFence:true});return}
  if(e.pointerType==="touch"&&pan.stats().points===1){
   // A short flick may finish before the browser dispatches a move.
   const d=pan.move(e.pointerId,e.clientX,e.clientY);
   if(d&&(d.dx||d.dy)){
    if(viewportOptimized)cameraQueue.enqueue(-d.dx,-d.dy);
    else{board.scrollLeft-=d.dx;board.scrollTop-=d.dy}
   }
   if(d&&pan.active()){lastTouchDrag=performance.now();holdCameraDecorations()}
  }
  cameraQueue.flush();pan.up(e.pointerId,false);if(!pan.active())board.classList.remove("panning")
 }
 board.addEventListener("pointerup",e=>release(e,false));board.addEventListener("pointercancel",e=>release(e,true));board.addEventListener("lostpointercapture",e=>release(e,true));
 board.addEventListener("click",e=>{if(e.target===board&&game?.snapshot().phase==="ally"&&!cameraBusy&&!unitMotion&&!pan.blocked()&&!loading&&!committing){tapEmptyMap();draw()}});
 board.addEventListener("scroll",viewportOptimized?()=>{if(lastCameraScroll?.x===board.scrollLeft&&lastCameraScroll?.y===board.scrollTop)return;holdCameraDecorations();scheduleMapViewport()}:positionActionMenu,{passive:true});
 board.addEventListener("auxclick",e=>{if(e.button===1)e.preventDefault()});
 board.addEventListener("click",e=>{if(pan.blocked()){e.preventDefault();e.stopImmediatePropagation()}},true);
 window.addEventListener("blur",()=>{if(cameraBusy)finishCamera();abortMapGesture()});window.addEventListener("pagehide",()=>{if(cameraBusy)finishCamera();abortMapGesture();$("mapTerrain").pauseAnimations?.()});
 $("test").addEventListener("click",e=>{if(cameraBusy){e.preventDefault();e.stopImmediatePropagation();finishCamera()}},true);
 document.addEventListener("visibilitychange",()=>{if(document.hidden){if(cameraBusy)finishCamera();abortMapGesture()}else if(viewportOptimized)scheduleMapViewport()});
 // Tap navigation deliberately doesn't depend on a swipe gesture. Each tap
 // shifts the view by less than one screen, preserving overlap.
 for(const [id,x,y] of [["mapPanLeft",-1,0],["mapPanUp",0,-1],["mapPanDown",0,1],["mapPanRight",1,0]])$(id).onclick=()=>{
  if(cameraBusy||unitMotion||!terrainReady)return;
  const dx=x*Math.max(64,Math.round(board.clientWidth*.45)),dy=y*Math.max(64,Math.round(board.clientHeight*.45));
  if(viewportOptimized)cameraQueue.enqueue(dx,dy);else board.scrollBy(dx,dy)
 }
}

let overviewReturn=null;
function resetOverview(){
 overviewReturn=null;
 $("mapZoomFit").textContent="全体";
 $("mapZoomFit").setAttribute("aria-pressed","false")
}
function toggleOverview(){
 if(cameraBusy||unitMotion)return;
 const b=$("canvas"),v=$("board");
 if(!v.clientWidth||!v.clientHeight||!b.width||!b.height)return;
 cameraQueue.flush();
 const saved=overviewReturn;
 if(saved&&saved.owner===game){
  changeZoom(saved.zoom);
  v.scrollLeft=saved.x;v.scrollTop=saved.y;positionActionMenu();return
 }
 const zoom=MapView.overviewZoom(b.width,b.height,v.clientWidth,v.clientHeight,cameraBase());
 const previous={owner:game,zoom:mapZoom,x:v.scrollLeft,y:v.scrollTop};
 changeZoom(zoom);centerCamera();
 overviewReturn={...previous,fit:mapZoom};
 $("mapZoomFit").textContent="戻す";
 $("mapZoomFit").setAttribute("aria-pressed","true")
}
function resizeMap(){const b=$("canvas"),base=cameraBase(),surface=$("mapSurface"),width=Math.round(base*mapZoom)+"px";
  if(surface.style.width!==width){terrainScene?.invalidateBatch?.();surface.style.width=width;}
  if(surface.style.maxWidth!=="none")surface.style.maxWidth="none";
  if(!pixiGround?.isActive())MapView.applyGroundBleed($("mapTerrain"),base*mapZoom/b.width*72/592.777);
  if(overviewReturn&&(overviewReturn.owner!==game||overviewReturn.fit!==mapZoom))resetOverview();
  const range=$("mapZoomRange");
  range.min=String(Math.floor(100*MapView.zoomBounds(b.width,b.height,$("board").clientWidth,$("board").clientHeight,base).min));
  range.value=String(Math.round(mapZoom*100));
  const pct=Math.round(mapZoom*100)+"%";if($("mapZoomValue").textContent!==pct)$("mapZoomValue").textContent=pct;
  scheduleMapViewport()
 }
function changeZoom(v){if(cameraBusy||unitMotion)return;if(overviewReturn)resetOverview();holdCameraDecorations();const b=$("canvas"),board=$("board"),surface=$("mapSurface"),ratio=surface.offsetWidth/b.width;if(!ratio||!board.clientWidth||!board.clientHeight)return;
  const point=MapView.visibleMapCenter(board.scrollLeft,board.scrollTop,board.clientWidth,board.clientHeight,surface.offsetLeft,surface.offsetTop,surface.offsetWidth,surface.offsetHeight,ratio),limits=MapView.zoomBounds(b.width,b.height,board.clientWidth,board.clientHeight,cameraBase());
  mapZoom=Math.max(limits.min,Math.min(limits.max,v));resizeMap();const next=MapView.cameraOffset(point,b.width,b.height,board.clientWidth,board.clientHeight,$("mapSurface").offsetWidth/b.width);board.scrollLeft=next.x;board.scrollTop=next.y;positionActionMenu()
 }
 let actionAnchorCell=null,forecastAnchorCell=null;
 let attackConfirmAfter=0,attackConfirmTimer=null;
 function attackConfirmationReady(){return performance.now()>=attackConfirmAfter}
 function setAttackConfirmButton(id,enabled){const b=$(id);b.dataset.canConfirm=enabled?"1":"0";b.disabled=!enabled||!attackConfirmationReady()}
 function holdAttackConfirmation(){
  const owner=game;attackConfirmAfter=performance.now()+400;clearTimeout(attackConfirmTimer);
  for(const id of ["confirmAttack","mapMoveAttackConfirm","mapSkillConfirm"])$(id).disabled=true;
  attackConfirmTimer=setTimeout(()=>{if(owner!==game||game.snapshot().busy||game.snapshot().phase!=="ally")return;for(const [id,panel] of [["confirmAttack","prediction"],["mapMoveAttackConfirm","mapMovePrediction"],["mapSkillConfirm","mapMoveSkills"]])if(!$(panel).hidden&&$(id).dataset.canConfirm==="1"&&attackConfirmationReady())$(id).disabled=false},430)
 }
 function positionActionMenu(){
  const menu=["mapMovePrediction","mapMoveSkills","prediction","mapActionMenu"].map($).find(el=>!el.hidden),frame=$("mapFrame"),board=$("board"),canvas=$("canvas");
  if(!menu||!selected||!board.clientWidth||!board.clientHeight)return;
  const cell=(menu.id==="mapMoveSkills"&&moveSkillTarget!=null||menu.id==="prediction"||menu.id==="mapMovePrediction"?forecastAnchorCell:null)??actionAnchorCell;if(!cell)return;
  const [x,y]=MapView.center(cell),b=canvas.getBoundingClientRect(),v=frame.getBoundingClientRect(),scale=b.width/canvas.width;
  if(!scale)return;
  const point=MapView.actionMenuPosition(b.left-v.left+x*scale,b.top-v.top+y*scale,board.clientWidth,board.clientHeight,menu.offsetWidth,menu.offsetHeight,Math.max(8,27*scale));
  // A narrow viewport still keeps the panel usable without covering the anchor when space permits.
  menu.style.left=point.x+"px";menu.style.top=point.y+"px"
 }
let moveSkillsOpen=false,moveSkillOptions=[],moveSkillCommand=null,moveSkillPlan=null,moveSkillTarget=null,moveSkillActor=null;
function currentMapSkill(){const value=$("mapSkillChoice").value;return value===""?null:moveSkillOptions[Number(value)]}
function skillUnavailableReason(d,p){
 if(Number.isFinite(d.spCost)&&d.spCost>p.sp)return "SP不足（必要 "+d.spCost+"／現在 "+p.sp+"）";
 const a=p.actor??{},c=d.conditions??{};
 if(d.timing==="before_move"&&a.moved)return "移動前のみ使用可能";
 if(c.movedMin!=null&&(a.movedSteps??0)<c.movedMin)return c.movedMin+"マス以上移動してから使用可能";
 if(c.movedMax!=null&&(a.movedSteps??0)>c.movedMax)return c.movedMax===0?"未移動時のみ使用可能":c.movedMax+"マス以下の移動で使用可能";
 if(c.selfMoraleMaxPercent!=null&&a.currentMorale*100>c.selfMoraleMaxPercent+1e-9)return "自分の士気 "+c.selfMoraleMaxPercent+"% 以下で使用可能";
 if(c.selfMoraleMinPercent!=null&&a.currentMorale*100+1e-9<c.selfMoraleMinPercent)return "自分の士気 "+c.selfMoraleMinPercent+"% 以上で使用可能";
 if(["self_attacked","ally_attacked_before_reaction","ally_attacked_after_redirect"].includes(d.timing))return "敵の攻撃時の反応選択で使用";
 if(["before_ally_primary_attack","after_ally_primary_attack"].includes(d.timing))return "味方の攻撃時の連携選択で使用";
 return "使用条件を満たす対象・状況がありません";
}
function mapSkillChoices(p,category){
 const defs=(p.actor?.skillDefinitions??[]).filter(d=>d.kind==="active"),rows=[];
 const add=(kind,s,extra={})=>{
  const id=s.id??(kind==="taunt"?"taunt":undefined),source=extra.source;
  let row=rows.find(r=>r.kind===kind&&r.id===id&&r.source===source);
  if(!row){const d=defs.find(d=>d.id===id);row={kind,id,source,name:s.name??d?.name??id,cost:s.spCost??s.cost??d?.spCost,definition:d??s,...extra};rows.push(row)}
  if(s.targetId!=null){row.targets??=[];if(!row.targets.includes(s.targetId))row.targets.push(s.targetId)}
  return row
 };
 for(const s of p.attack??[])add("attack",s,{disabled:!!s.disabled});
 for(const s of p.move??[])add("move",s);
 for(const kind of ["area","fatigue","bridge"])for(const s of p[kind]??[])add(kind,s,{anchors:s.anchors,disabled:!s.anchors?.length,remaining:s.remaining});
 for(const s of p.recovery??[])add("recovery",s,{source:s.kind});
 for(const [key,kind] of [["taunt","taunt"],["personalMorale","personal_morale"],["falseReport","false_report"],["morale","morale"]])for(const s of p[key]??[])add(kind,s);
 for(const d of defs)if(!rows.some(r=>r.id===d.id&&r.source!=="item"))add("unavailable",d,{disabled:true});
 return rows.filter(o=>category==="item"?o.kind==="recovery"&&o.source==="item":o.source!=="item").map(o=>{
  if(o.disabled)o.reason=o.remaining===0?"この戦闘での使用回数を消費済み":skillUnavailableReason(o.definition,p);
  return o
 })
}
function clearMoveSkills(){moveSkillsOpen=false;moveSkillOptions=[];moveSkillCommand=moveSkillPlan=moveSkillTarget=moveSkillActor=null;for(const id of ["mapSkillChoice","mapSkillList","mapSkillOrder","mapSkillCover"])$(id).replaceChildren()}
function mapSkillShortLines(o){
 const d=o.definition??{};
 if(d.kind==="active"){
  const lines=skillDetailLines(d),effect=lines.find(x=>x.startsWith("効果："))?.slice(3),cond=lines.find(x=>x.startsWith("条件：")),timing=lines.find(x=>x.startsWith("発動：")),area=lines.find(x=>x.startsWith("範囲："));
  return [effect,[cond??timing,area].filter(Boolean).join(" ／ ")].filter(Boolean)
 }
 if(o.kind==="fatigue")return ["疲労 "+(d.amount>0?"+":"")+d.amount,"条件：射程3マス"+(d.radius?"／周囲"+d.radius+"マス":"")];
 if(o.kind==="bridge")return ["橋を"+(d.action==="destroy"?"破壊":"修復"),"条件：隣接・残り "+o.remaining+"回"];
 return []
}
function renderMapSkillList(){
 const list=$("mapSkillList");list.replaceChildren();
 for(const [i,o] of moveSkillOptions.entries()){
  const b=document.createElement("button");b.type="button";b.className="map-skill-row"+(o.disabled?" unavailable":"");
  b.dataset.skillKind=o.kind;b.textContent=o.name+(o.source==="item"?"":Number.isFinite(o.cost)?"　SP "+o.cost:"")+(o.disabled?"　使用不可":"");for(const line of mapSkillShortLines(o)){const note=document.createElement("small");note.className="map-skill-desc";note.textContent=line;b.append(note)}if(o.disabled){const reason=document.createElement("small");reason.className="map-skill-reason";reason.textContent=o.reason;b.append(reason)}
  b.setAttribute("aria-pressed",String($("mapSkillChoice").value===String(i)));
  b.onclick=guard(()=>{$("mapSkillChoice").value=String(i);chooseMapSkill()},true);list.append(b)
 }
}
function chooseMapSkill(){
 const o=currentMapSkill();refreshMoveSkill(true);renderMapSkillList();
 if(o&&!o.disabled&&["attack","move"].includes(o.kind)){if(!$("mapSkillConfirm").disabled)finishMoveSkill();return}
 if(o&&!o.disabled){$("mapSkillList").hidden=true;$("mapSkillPickAgain").hidden=false}
}
function openMoveSkills(category="skill"){
 const m=pendingMove;if(!selected||m?.canto)return;clearMoveAttack();clearMoveSkills();actionOpen=false;attackMode=false;pendingTarget=pendingArea=null;clearOffense();$("attackSkill").value=$("areaSkill").value="";
 const p=m?game.moveActionOptions(m.id,m.cell,m.ids):game.actionOptions(selected);
 moveSkillActor=p.actor;moveSkillOptions=mapSkillChoices(p,category);$("mapSkillTitle").textContent=category==="item"?"アイテム":"スキル";
 fillSelect("mapSkillChoice",moveSkillOptions.map((o,i)=>[String(i),o.name]));moveSkillsOpen=true;$("mapSkillList").hidden=false;$("mapSkillPickAgain").hidden=true;renderMapSkillList();refreshMoveSkill(true)
}
function mapSkillTargetCells(o,s){
 if(!o||o.disabled)return [];
 return o.anchors??(o.targets??[]).map(id=>id===moveSkillActor?.id?moveSkillActor.cell:s.units.find(u=>u.id===id)?.cell).filter(Boolean)
}
function selectMapSkillTarget(k,s){
 const o=currentMapSkill();if(!o||o.disabled)return;
 const target=o.anchors?o.anchors.includes(k)?k:null:(o.targets??[]).find(id=>(id===moveSkillActor?.id?moveSkillActor.cell:s.units.find(u=>u.id===id)?.cell)===k);
 if(target==null){$("mapSkillPreview").textContent="対象外です。強調表示された対象をタップしてください";moveSkillTarget=moveSkillPlan=moveSkillCommand=null;setAttackConfirmButton("mapSkillConfirm",false);return}
 if(target===moveSkillTarget&&moveSkillPlan)return;
 moveSkillTarget=target;forecastAnchorCell=k;holdAttackConfirmation();$("mapSkillOrder").replaceChildren();$("mapSkillCover").replaceChildren();refreshMoveSkill()
}
function skillSelection(){return {order:$("mapSkillOrder").value,cover:$("mapSkillCover").value}}
function refreshMoveSkill(reset=false){
 moveSkillCommand=moveSkillPlan=null;const value=$("mapSkillChoice").value,o=value===""?null:moveSkillOptions[Number(value)],m=pendingMove;
 $("mapSkillSupport").hidden=true;setAttackConfirmButton("mapSkillConfirm",false);$("mapSkillPreview").textContent="";
 $("mapSkillDetails").textContent=o&&!o.disabled?[o.name,...mapSkillShortLines(o)].join("\n"):"";
 if(reset){moveSkillTarget=null;$("mapSkillOrder").replaceChildren();$("mapSkillCover").replaceChildren()}
 if(o?.disabled){$("mapSkillPreview").textContent=o.reason;return}
 if(!o||!selected){$("mapSkillPreview").textContent=moveSkillOptions.length?"スキルを選択してください":"所持している項目がありません";return}
 if(o.kind==="move"){const cells=game.reachable(selected,[o.id]),u=game.snapshot().units.find(v=>v.id===selected);$("mapSkillPreview").textContent="移動先を選択してください（未確定）";$("mapSkillConfirm").disabled=!cells.some(k=>k!==u.cell);moveSkillCommand=o;return}
 if(o.kind==="attack"){const p=m?game.previewMove(m.id,m.cell,m.ids,null,[o.id]):{targets:game.targets(selected,[o.id])};$("mapSkillPreview").textContent=p.targets.length?"攻撃対象を選択してください（未確定）":"射程内に敵がいません";$("mapSkillConfirm").disabled=!p.targets.length;moveSkillCommand=o;return}
 const target=moveSkillTarget;if(target==null){$("mapSkillPreview").textContent=o.anchors?"強調表示されたユニットまたは地点をタップしてください":"対象ユニットをタップしてください";return}
 const cmd={kind:o.kind,id:o.id,source:o.source,target};
 try{
  const p=m?game.previewMoveAction(m.id,m.cell,m.ids,cmd,skillSelection()):game.actionPreview(selected,cmd,skillSelection());
  if(o.kind==="area"){
   $("mapSkillSupport").hidden=false;fillSelect("mapSkillOrder",supportLabels(p.orders),p.selection.order);fillSelect("mapSkillCover",p.covers.map(v=>[v.choiceId,v.unitName+" → "+v.targetName]),p.selection.cover)
  }
  $("mapSkillPreview").textContent=o.kind==="area"?p.targets.map(t=>t.name+"：通常 "+t.prediction.damage+"／命中 "+Math.round(t.prediction.hitChance*100)+"%").join("\n")+"\nSP "+p.cost:o.kind==="recovery"?"HP "+p.before+" → "+p.after+(p.kind==="skill"?"／SP "+p.cost:"／アイテム1個"):o.kind==="fatigue"?p.targets.map(t=>t.name+" STA "+t.before+" → "+t.after).join("\n")+"\nSP "+p.spCost:o.kind==="taunt"?"成功率 "+p.chance+"%／SP "+p.cost:o.kind==="personal_morale"?p.targets.map(t=>t.name+" 士気 "+Math.round(t.before*1000)/10+"% → "+Math.round(t.after*1000)/10+"%").join("\n")+"\nSP "+p.cost+"／実行後行動終了":o.kind==="false_report"?"成功率 "+p.chance+"%／SP "+p.cost+"／次の敵ターンの救援任務を中断":o.kind==="morale"?"士気 "+Math.round(p.before*1000)/10+"% → "+Math.round(p.after*1000)/10+"%／SP "+p.cost+"／実行後行動終了":o.kind==="bridge"?p.targetName+"／"+(p.action==="destroy"?"通行可能 → 通行不可":"通行不可 → 通行可能")+"／SP "+p.cost+"／実行後行動終了":"STA "+p.before+" → "+p.after;
  if(p.targetName&&o.kind!=="bridge")$("mapSkillPreview").textContent=p.targetName+"\n"+$("mapSkillPreview").textContent;
  moveSkillCommand=cmd;moveSkillPlan=p;setAttackConfirmButton("mapSkillConfirm",true)
 }catch(e){$("mapSkillPreview").textContent=e.message}
}
async function finishMoveSkill(){
 const m=pendingMove,cmd=moveSkillCommand;if(!selected||!cmd||committing||game.snapshot().busy)return;
 if(cmd.kind==="move"){clearMoveSkills();$("moveSkill").value=cmd.id;$("attackSkill").value="";attackMode=false;status("スキルの移動先を選択");return}
 if(cmd.kind==="attack"){clearMoveSkills();if(m){m.attackIds=[cmd.id];moveAttackMode=true;moveTarget=null}else{$("attackSkill").value=cmd.id;attackMode=true;pendingTarget=null;clearOffense()}status("スキルの攻撃対象を選択");return}
 const sel=skillSelection(),before=moveSkillPlan;if(!before||!attackConfirmationReady())return;
 committing=true;pendingMove=null;clearMoveSkills();clearMoveAttack();actionOpen=false;
 try{
  if(!m){await game.executeAction(selected,cmd,miss,sel);miss=false;clearMapSelection();return}
  await game.move(m.id,m.cell,m.ids);
  const s=game.snapshot(),u=s.units.find(x=>x.id===m.id);
  if(s.phase!=="ally"||s.result||s.fault||!u||u.hp<=0||u.acted)return;
  let after;try{after=game.actionPreview(m.id,cmd,sel)}catch(e){status("移動後に条件が変化しました。行動を選び直してください："+e.message);actionOpen=true;return}
  if(JSON.stringify(before)!==JSON.stringify(after)){status("移動後に予測が変化しました。行動を選び直してください");actionOpen=true;return}
  await game.executeAction(m.id,cmd,miss,sel);miss=false;clearMapSelection()
 }finally{committing=false;draw()}
}

function clearMapSelection(){clearMoveSkills();actionOpen=systemOpen=infoOpen=attackMode=false;clearMoveAttack();pendingMove=null;selected=pendingTarget=pendingArea=inspectedEnemy=null;clearOffense();for(const id of ["attackSkill","moveSkill","areaSkill"])$(id).value=""}

function backToAction(){clearMoveSkills();clearMoveAttack();pendingTarget=pendingArea=null;attackMode=false;clearOffense();$("attackSkill").value=$("areaSkill").value="";if(pendingMove)pendingMove.attackIds=[];actionOpen=true;status("行動を選択してください")}
function cancelPendingMove(){if(!pendingMove)return false;pendingMove=null;clearMoveSkills();clearMoveAttack();actionOpen=infoOpen=attackMode=false;pendingTarget=pendingArea=inspectedEnemy=null;clearOffense();$("attackSkill").value=$("moveSkill").value=$("areaSkill").value="";status("仮移動を取り消しました");return true}
function cancelMap(){if(committing||game.snapshot().busy)return;if(systemOpen){systemOpen=false;return}if(cancelPendingMove())return "move";if(moveSkillsOpen||moveAttackMode){backToAction();return}if(infoOpen){infoOpen=false;return}if(actionOpen){actionOpen=false;if(!pendingMove)return}const level=MapView.cancelLevel({attack:!!(attackMode||pendingTarget||pendingArea||$("areaSkill").value),move:!!pendingMove,selected:!!(selected||inspectedEnemy),busy:game.snapshot().busy});if(level==="attack"){attackMode=false;$("attackSkill").value="";pendingTarget=pendingArea=null;$("areaSkill").value="";clearOffense();status("攻撃選択を取り消しました")}else if(level==="move"){pendingMove=null;$("moveSkill").value="";status("仮移動を取り消しました")}else if(level==="selection")clearMapSelection();else if(level==="system")systemOpen=true;return level}
function tapEmptyMap(s=game?.snapshot(),cell=null){
 if(!s)return;
 if(infoOpen){infoOpen=false;return}
 const u=s.units.find(x=>x.id===selected&&x.hp>0);
 const actionable=!!u&&(!u.acted||game.cantoRemaining(selected)>0);
 const action=!!(pendingMove||moveSkillsOpen||moveAttackMode||attackMode||pendingTarget||pendingArea||$("areaSkill").value||(actionable&&(actionOpen||infoOpen)));
 const mode=MapView.blankTap({phase:s.phase,busy:s.busy||s.fault||committing,system:systemOpen,action,actionable});
 if(mode==="close"){terrainInspect=null;systemOpen=false}
 else if(mode==="cancel"){terrainInspect=null;cancelMap()}
 else if(mode==="system"){
  const repeat=cell!==null&&terrainInspect?.owner===game&&terrainInspect.cell===cell&&terrainInspect.round===s.round;
  clearMapSelection();
  if(cell===null||repeat){terrainInspect=null;systemOpen=true}
  else terrainInspect={owner:game,cell,round:s.round};
 }
}
function renderTerrainInspection(s){
 const box=$("mapTerrainInfo");if(!box)return;
 const v=terrainInspect;
 if(!v||v.owner!==game||v.round!==s.round||s.phase!=="ally"||s.busy||s.fault||s.result||selected||inspectedEnemy||systemOpen||infoOpen||actionOpen||pendingMove||turnPrompt.isOpen()){
  terrainInspect=null;box.hidden=true;return
 }
 try{
  const cell=game.map.getCell?.(v.cell),ids=cell?[cell.ground,...(cell.middle??[]),...(cell.objects??[])].filter(Boolean):[];
  const names=[...new Set(ids.map(id=>terrainTiles?.get(id)?.name??id))];
  const classes=[["mobile","機動"],["heavy","重装"],["cavalry","騎兵"],["archer","弓兵"],["tactician","戦術"]];
  const sign=n=>Number.isFinite(n)?(n>0?"+":"")+n:"—";
  const rows=new Map();
  for(const [id,label] of classes){
   let e;try{e=game.map.effect(v.cell,id)}catch(_){continue}
   const line=e.warnings?.length?"進入不可・地形定義未確認":(e.canEnter?"移動 "+e.moveCost:"進入不可")+"　防御 "+sign(e.defensePercent)+"%"+(e.defenseBonus?" ("+sign(e.defenseBonus)+")":"")+"　命中 "+sign(e.hitBonus)+"　回避 "+sign(e.avoidBonus);
   const group=rows.get(line)??[];group.push(label);rows.set(line,group)
  }
  if(!rows.size){const e=game.map.effect(v.cell,"infantry");rows.set(e.warnings?.length?"進入不可・地形定義未確認":(e.canEnter?"移動 "+e.moveCost:"進入不可")+"　防御 "+sign(e.defensePercent)+"%"+(e.defenseBonus?" ("+sign(e.defenseBonus)+")":"")+"　命中 "+sign(e.hitBonus)+"　回避 "+sign(e.avoidBonus),["歩兵"])}
  $("mapTerrainName").textContent=names.length?names.join("・"):"地形情報（"+v.cell+"）";
  $("mapTerrainEffects").textContent=[...rows].map(([line,group])=>group.join("・")+"："+line).join("\n");
  box.hidden=false
 }catch(_){$("mapTerrainName").textContent="地形情報";$("mapTerrainEffects").textContent="地形効果を確認できません";box.hidden=false}
}
function moveSelection(){return {order:$("mapMoveOrder").value,cover:$("mapMoveCover").value}}
function clearMoveAttack(){moveAttackMode=false;moveTarget=null;$("mapMoveOrder").replaceChildren();$("mapMoveCover").replaceChildren()}
function movedPreview(target=null){const m=pendingMove;if(!m||m.canto)return null;return game.previewMove(m.id,m.cell,m.ids,target,m.attackIds,moveSelection())}
function forecastVisual(id,actor,target,p,opts){window.ValdiaForecastView.render($(id),actor,target,p,opts)}
function refreshMovePrediction(){const p=movedPreview(moveTarget);if(!p?.prediction){moveTarget=null;return}fillSelect("mapMoveOrder",supportLabels(p.orders),p.selection.order);fillSelect("mapMoveCover",supportLabels(p.covers),p.selection.cover);const f=p.forecastDisplay??{},units=game.snapshot().units;
 forecastVisual("mapMoveForecastVisual",f.view??units.find(u=>u.id===selected),f.actual??units.find(u=>u.id===moveTarget),p.prediction,{miss});
 $("mapMovePredictionNote").textContent="仮移動後の予測・移動イベント後に再確認"+opponentSupportNote(f)+(f.coverPrediction?"／援護 "+f.coverPrediction.damage+"（条件付き）":"");
 $("mapMovePredictionText").textContent=describe(p.prediction)+opponentSupportNote(f)}
function canSuspendBattle(s=game?.snapshot()){return !developmentTest&&!!storySession&&storyScreen==="battle"&&!!campaign&&!!campaignTicket&&typeof game?.checkpoint==="function"&&s?.phase==="ally"&&!s.busy&&!s.fault&&!s.result&&!loading&&!cameraBusy&&!committing&&!pendingMove&&!moveSkillsOpen&&!moveAttackMode&&!pendingTarget&&!pendingArea&&!attackMode&&!resolveLine&&!chapterScenePlaying}
async function suspendBattle(){
 if(!systemOpen||!canSuspendBattle())throw Error("確定済みの味方ターンで中断セーブしてください");
 const slot=storySession.slot,owner=game,store=campaign,ticket=campaignTicket;
 if(!window.confirm("スロット"+slot+"に現在の戦闘を中断セーブし、タイトルへ戻りますか？"))return;
 if(owner!==game||store!==campaign||ticket!==campaignTicket||!canSuspendBattle())throw Error("戦闘状態が変更されました");
 checkpointPlayClock(true);const prior=store.managementSnapshot();if(!prior.valid)throw Error("保存枠を読み込めません");
 const c=owner.checkpoint(),written=store.saveSuspend(ticket,c,prior.raw);campaignTicket=written.ticket;playClock.adopt(store,written.save);
 clearMapSelection();await exitStory({suspended:true});$("storyInfo").textContent="スロット"+slot+"に中断セーブしました。LOADから戦闘を再開できます。";status("中断セーブ完了");
}
function canAskTurnEnd(s){
 return !!game&&s?.phase==="ally"&&!s.busy&&!s.fault&&!s.result&&!loading&&!committing&&!cameraBusy&&!unitMotion&&!pendingMove&&!moveSkillsOpen&&!moveAttackMode&&!pendingTarget&&!pendingArea&&!resolveLine&&!chapterScenePlaying&&$("qaOverlay").hidden&&$("movieOverlay").hidden&&!$("storyBattleView").hidden
}
function renderTurnPrompt(s=game?.snapshot()){
 const d=$("mapTurnConfirm"),p=turnPrompt.sync(game,s,game?.stage.factionConfig,canAskTurnEnd(s));
 if(!p.mode){if(d.open){if(d.close)d.close();else d.removeAttribute("open")}return}
 systemOpen=false;$("mapSystemMenu").hidden=true;
 $("mapTurnConfirmText").textContent=p.complete?"全員の行動が終了しました。ターンを終了しますか？":"まだ行動できる味方が "+p.remaining+" 人います。ターンを終了しますか？";
 if(!d.open){if(d.showModal)d.showModal();else d.setAttribute("open","")}
}
function requestTurnEnd(){
 const s=game?.snapshot();if(!turnPrompt.manual(game,s,game?.stage.factionConfig,canAskTurnEnd(s)))return;
 systemOpen=false;renderTurnPrompt(s)
}
function dismissTurnEnd(){turnPrompt.dismiss();const d=$("mapTurnConfirm");if(d.open){if(d.close)d.close();else d.removeAttribute("open")}draw()}
async function confirmTurnEnd(){
 const owner=game,s=owner?.snapshot();if(!turnPrompt.accept(owner,s,owner?.stage.factionConfig,canAskTurnEnd(s))){draw();return}
 const d=$("mapTurnConfirm");if(d.open){if(d.close)d.close();else d.removeAttribute("open")}
 clearMapSelection();miss=false;keepMapFrameVisible();await owner.enemyTurn()
}
// An ended battle must visibly offer the next step on the battlefield,
 // not merely unlock a settlement button below the scrollable map.
let battleResultOwner=null,battleResultSettling=false,battleResultError="";
function canContinueBattleResult(s){
 return !!storySession&&storyScreen==="battle"&&!!campaign&&!!campaignTicket&&!campaignResult&&s?.phase==="ended"&&!s.busy&&!s.fault&&["victory","defeat"].includes(s.result)&&!loading&&!committing&&!cameraBusy&&!unitMotion&&!resolveLine&&!chapterScenePlaying&&!battleResultSettling&&$("qaOverlay").hidden&&$("movieOverlay").hidden
}
function closeBattleResult(){const d=$("mapBattleResult");if(d.open){if(d.close)d.close();else d.removeAttribute("open")}}
function renderBattleResult(s){
 if(battleResultOwner!==game){battleResultOwner=game;battleResultError=""}
 if(!canContinueBattleResult(s)){closeBattleResult();return}
 const d=$("mapBattleResult"),victory=s.result==="victory";
 $("mapBattleResultTitle").textContent=victory?"勝利！":"敗北";
 $("mapBattleResultText").textContent=victory?"戦闘が終了しました。戦闘後の会話へ進みます。":"戦闘が終了しました。戦闘後の会話と経験値の保存へ進みます。";
 $("mapBattleResultError").hidden=!battleResultError;$("mapBattleResultError").textContent=battleResultError;
 $("mapBattleResultNext").disabled=false;
 if(!d.open){if(d.showModal)d.showModal();else d.setAttribute("open","")}
}
async function settleBattle(){
 const owner=game,store=campaign,ticket=campaignTicket,s=owner?.snapshot();
 if(!store||!ticket||s?.phase!=="ended"||s.busy||s.fault||campaignResult||battleResultSettling)throw Error("未確定または精算済み");
 battleResultSettling=true;battleResultError="";closeBattleResult();
 try{
  await runChapterScene(s.result);
  if(game!==owner||campaign!==store||campaignTicket!==ticket)throw Error("戦闘状態が変更されました");
  checkpointPlayClock(true);const r=store.finish(ticket,owner.snapshot());if(storySession)playClock.adopt(store,r.save);
  campaignResult=r.status;if(storySession){storySession.firstDirect=false;storyScreen="intermission";$("storyBattleView").hidden=$("mapCommands").hidden=true;$("campaignPanel").hidden=false;$("campaignHeading").textContent="インターミッション"}
  campaignNotice=r.status==="already-settled"?"精算済み":r.summary.map(x=>(owner.characters[x.characterId]?.name??x.characterId)+" EXP +"+x.earned+" / Lv"+x.levelBefore+"→"+x.levelAfter+" / 残Pt "+x.freePoints).join("\n");
  status(s.result==="defeat"?"敗北時の育成結果を保存しました。同じ章へ再挑戦できます。":store.progress()?.cleared?"戦闘結果を保存しました。現在登録されている全章クリアです。":"戦闘結果を保存しました");
 }catch(e){battleResultError="進行できませんでした："+(e.message??String(e))+"。もう一度お試しください。";throw e}
 finally{battleResultSettling=false;draw()}
 if(storySession||s.result==="defeat")$("campaignPanel").scrollIntoView?.({block:"start"})
}
function skillDetailLines(d){
 const effects={
 damage_add:v=>"ダメージ +"+v,evade_check_pt:v=>"回避補正 +"+v+"pt",redirect_to_self:()=>"味方への攻撃を自分が肩代わり",
 defend_reduction_set_percent:v=>"防御時の被ダメージ軽減率を "+v+"% に設定",mov_add:v=>"移動力 +"+v,max_range_add:v=>"最大射程 +"+v,hit_pt:v=>"命中補正 +"+v+"pt",
 additional_strike_percent:v=>"援護射撃の威力 "+v+"%",incoming_reduction_percent:v=>"被ダメージ "+v+"% 軽減",start_sp_add:v=>"開始SP +"+v,regen_sp_add:v=>"SP回復量 +"+v,crit_pt:v=>"急所率補正 +"+v+"pt",ally_hit_pt:v=>"味方の命中補正 +"+v+"pt",heal_max_hp_percent:v=>"最大HPの "+v+"% 回復",
 guaranteed_hit:()=>"必中",guaranteed_critical:()=>"会心確定",damage_multiplier:v=>"ダメージ "+v+"倍",taunt:v=>"挑発の基本成功率 "+v+"%",morale_loss_percent:v=>"士気低下 "+v+"pt（耐性適用前）",morale_gain_percent:v=>"士気回復 "+v+"pt",false_report_percent:v=>"偽報の基本成功率 "+v+"%",personal_morale_gain_percent:v=>"士気回復 "+v+"pt",
 ignore_def_percent:v=>"防御力を "+v+"% 無視",stamina_damage:v=>"STA −"+v,armor_break_percent:v=>"命中時、対象の防御力 "+v+"% 低下（対象ターン開始まで）",guard_break_pt:v=>"通常防御軽減率を "+v+"pt 低下",stamina_restore:v=>"STA +"+v,extra_fatigue_reduction:v=>"追加疲労を "+v+" 軽減"};
 const timing={before_attack:"攻撃前",self_attacked:"自分が攻撃された時",ally_attacked_before_reaction:"味方が攻撃された時（反応前）",before_move:"移動前",after_ally_primary_attack:"味方の攻撃後",before_ally_primary_attack:"味方の攻撃前",ally_attacked_after_redirect:"味方が攻撃された時（肩代わり判定後）",automatic:"自動",own_action:"自分の行動時",before_strike_or_evade:"攻撃・回避前"};
 const conditions={reaction:v=>({evade:"回避時",defend:"防御時",counter:"反撃時"}[v]??v),allyDistanceMax:v=>"味方まで "+v+"マス以内",enemyDistanceMax:v=>"敵まで "+v+"マス以内",bothAlive:()=>"両者生存",movedMin:v=>v+"マス以上移動済み",movedMax:v=>v===0?"未移動":v+"マス以下の移動",normalWeaponRange:()=>"通常武器射程内",excludeSelf:()=>"自分を除く",hpPercentMax:v=>"HP "+v+"% 以下",adjacentAlliesMin:v=>"隣接味方 "+v+"人以上",adjacentAlliesMax:v=>"隣接味方 "+v+"人以下",targetZocSourcesMin:v=>"対象を囲むZOC "+v+"以上",otherAdjacentUnitsMax:v=>"他の隣接ユニット "+v+"体以下",firstAttackAfterMove:()=>"移動後の最初の攻撃",ownAction:()=>"自分の行動時",targetInjured:()=>"HPが減った対象",selfMoraleMaxPercent:v=>"自分の士気 "+v+"% 以下",selfMoraleMinPercent:v=>"自分の士気 "+v+"% 以上",distanceMax:v=>"距離 "+v+"マス以内",radius:v=>"効果半径 "+v+"マス"};
 const lines=[];
 if(typeof d.description==="string"&&d.description.trim())lines.push(d.description);
 if(d.effects?.length)lines.push("効果："+d.effects.map(e=>{
  const source=d.sourceSkillId??d.id;
  if(e.type==="damage_add"&&source==="cavalry_charge")return "移動距離でダメージ1.4〜1.8倍（最低＋"+e.value+"）";
  if(e.type==="damage_add"&&source==="power_strike")return "ダメージ1.3倍（最低＋"+e.value+"）";
  return Object.hasOwn(effects,e.type)?effects[e.type](e.value):e.type+"："+String(e.value)
 }).join(" ／ "));
 if(d.timing)lines.push("発動："+(timing[d.timing]??d.timing));
 const target={self:"自分",ally:"味方",enemy:"敵"}[d.target];if(target)lines.push("対象："+target);
 const cond=Object.entries(d.conditions??{}).filter(([,v])=>v!==false&&v!=null).map(([k,v])=>Object.hasOwn(conditions,k)?conditions[k](v):k+"："+String(v));if(cond.length)lines.push("条件："+cond.join(" ／ "));
 if(d.area){const a=d.area;lines.push("範囲："+({fan:"扇形",targetRadius:"指定地点周囲",selfRadius:"自分の周囲"}[a.shape]??a.shape)+"・射程 "+a.minRange+"〜"+a.maxRange+"・広さ "+a.size)}
 const duration={current_strike:"その攻撃・反応のみ",current_move:"その移動のみ",instant:"即時",next_enemy_turn:"次の敵ターン"}[d.duration];if(duration)lines.push("発動区間："+duration);
 if(d.roundLimit!=null)lines.push("使用制限："+d.roundLimit+"回／ターン");
 if(d.normalActionCost===1)lines.push("通常行動を消費");
 return lines.length?lines:["効果詳細未登録"]
}
function possessedSkills(unit){
 const active=(unit.skillDefinitions??[]).map(d=>({name:d.name??d.id,cost:d.spCost,lines:skillDetailLines(d)}));
 const passive=(unit.passiveIds??[]).map(id=>{const d=window.ValdiaPassives?.definitions?.find(x=>x.id===id);return {name:d?.name??id,lines:d?.effect?[d.effect]:["効果詳細未登録"]}});
 return {active,passive}
}
function renderSkillDetails(target,rows){
 target.replaceChildren();
 if(!rows.length){const p=document.createElement("p");p.textContent="なし";target.append(p);return}
 for(const row of rows){
  const details=document.createElement("details"),summary=document.createElement("summary");details.className="unitSkill";
  summary.textContent=row.name+(row.cost!==undefined?"　SP "+row.cost:"");details.append(summary);
  for(const text of row.lines){const p=document.createElement("p");p.textContent=text;details.append(p)}
  target.append(details)
 }
}
function doubleActionLabel(u,remaining=false){
 if(I.actionLimit(u)!==2)return "";
 return "　二回行動"+(remaining?"（残り"+(u.acted?(u.cantoPending&&!u.secondActionUsed?1:0):u.secondActionUsed?1:2)+"回）":"")
}
function renderActionSummary(s,u,visible){
 const box=$("actionUnitSummary");box.hidden=!visible||!u;if(box.hidden)return;
 const exp=s.experience?.units?.find(x=>x.id===u.id);
 $("actionUnitLevel").textContent="Lv "+(exp?.level??u.level??1)+(exp?"　EXP "+(exp.level===50?"MAX":exp.exp+"/100"):"");
 $("actionUnitExp").hidden=!exp;$("actionUnitExp").value=exp?.level===50?100:exp?.exp??0;
 $("actionUnitVitals").textContent="HP "+u.hp+"/"+u.maxHp+"　SP "+(u.sp??"—")+"/"+(u.maxSp??"—")+"　STA "+(u.sta??"—")+"/"+(u.maxSta??"—");
 $("actionUnitStats").textContent="攻 "+u.atk+"　防 "+u.def+"　技 "+u.dex+"　速 "+u.agi+doubleActionLabel(u,true);
}
function openUnitDetail(id){
 const s=game.snapshot(),u=s.units.find(v=>v.id===id&&v.hp>0);if(!u||u.side!=="ally"||s.busy||s.phase!=="ally"||pendingMove)return;
 const xp=s.experience?.units?.find(x=>x.id===id),detail=$("unitDetail");
 $("unitDetailName").textContent=u.name+"　Lv "+(xp?.level??u.level??1);
 $("unitDetailClass").textContent=(u.className??u.classId??({infantry:"歩兵",heavy:"重装兵",cavalry:"騎兵"}[u.movementClass]??u.movementClass))+doubleActionLabel(u,true);
 $("unitDetailExp").textContent=xp?"経験値 "+(xp.level===50?"MAX":xp.exp+"/100"):"";
 $("unitDetailExpMeter").hidden=!xp;$("unitDetailExpMeter").value=xp?.level===50?100:xp?.exp??0;
 const img=$("unitDetailBody");let url="";try{url=window.ValdiaDialoguePlaceholders?.previewUrl(u.characterId,u.name,u.classId??u.movementClass,u.side,"battle")??""}catch(_){}img.hidden=!url;if(url)img.src=url;
 const stats=$("unitDetailStats");stats.replaceChildren();for(const [name,value] of [["HP",u.hp+"/"+u.maxHp],["SP",(u.sp??"—")+"/"+(u.maxSp??"—")],["疲労",(u.sta??"—")+"/"+(u.maxSta??"—")],["攻撃",u.atk],["防御",u.def],["技",u.dex],["速さ",u.agi],["移動",u.move],["射程",u.range]]){const p=document.createElement("p"),label=document.createElement("span"),num=document.createElement("b");label.textContent=name;num.textContent=value??"—";p.append(label,num);stats.append(p)}
 const gear=$("unitDetailGear");gear.replaceChildren();
 for(const text of [...(u.weaponProfiles??[]).map(w=>w.name+(w.id===u.weaponId?"（使用中）":"")),...(u.armorNames??[])]){const e=document.createElement("li");e.textContent=text;gear.append(e)}
 if(!gear.children.length){const e=document.createElement("li");e.textContent="装備詳細未登録";gear.append(e)}
 const groups=possessedSkills(u);
 for(const [key,rows] of [["unitDetailActive",groups.active],["unitDetailPassive",groups.passive]])renderSkillDetails($(key),rows);
 if(!detail.open)detail.showModal();
}
function renderUnitCard(s){
 const card=$("mapUnitInfo"),unit=infoOpen&&s.units.find(x=>x.id===infoOpen&&x.hp>0);
 if(!unit||s.phase!=="ally"||s.busy||s.fault||committing||pendingMove||systemOpen){card.hidden=true;infoOpen=false;return}
 const enemy=unit.side==="enemy",exp=s.experience?.units?.find(x=>x.id===unit.id);
 card.classList.toggle("enemy",enemy);
 const rect=$("canvas").getBoundingClientRect(),board=$("board").getBoundingClientRect();
 card.classList.toggle("below",rect.top+MapView.center(unit.cell)[1]*rect.height/$("canvas").height<board.top+board.height/2);
 $("unitCardSide").textContent=enemy?"敵軍":"味方";
 $("unitCardName").textContent=(unit.name||game.characters[unit.characterId]?.name||unit.id)+doubleActionLabel(unit,!enemy);
 $("unitCardLevel").textContent="Lv "+(exp?.level??unit.level??1)+(exp?"　EXP "+(exp.level===50?"MAX":exp.exp+"/100"):"");
 const img=$("unitCardFace");let url="";
 try{url=window.ValdiaDialoguePlaceholders?.previewUrl(unit.characterId,unit.name,unit.classId??unit.movementClass,unit.side,"face")||""}catch(_){}
 img.hidden=!url;if(url&&img.getAttribute("src")!==url)img.src=url;
 const stats=$("unitCardStats");stats.replaceChildren();
 for(const [label,v,max] of [["HP",unit.hp,unit.maxHp],["SP",unit.sp,unit.maxSp],["STA",unit.sta,unit.maxSta],["攻撃",unit.atk],["防御",unit.def],["技",unit.dex],["速さ",unit.agi],["移動",unit.move],["射程",unit.range]]){
  const cell=document.createElement("span"),key=document.createElement("b");key.textContent=label;
  cell.append(key," "+(v??"—")+(max!=null?"/"+max:""));
  if(max>0){const bar=document.createElement("meter");bar.max=max;bar.value=v??0;bar.setAttribute("aria-label",label);cell.append(bar)}
  stats.append(cell)
 }
 const list=$("unitCardSkills"),skills=possessedSkills(unit);list.hidden=!enemy;if(enemy){renderSkillDetails(list,[...skills.active,...skills.passive]);const label=document.createElement("b");label.textContent="所持スキル";list.prepend(label)}else list.replaceChildren();
 $("unitCardDetail").hidden=enemy;
 card.hidden=false;
}
function updateActionMenu(s){
 $("mapSystemDevTest").hidden=!developmentTest;
 const u=s.units.find(x=>x.id===selected),ready=s.phase==="ally"&&!s.busy&&!s.fault&&!committing&&u?.hp>0,can=ready&&(!u.acted||game.cantoRemaining(selected)>0);
 if(!ready){actionOpen=false;attackMode=false;if(moveSkillsOpen)clearMoveSkills()}if(s.phase!=="ally"||s.busy)systemOpen=false;
 actionAnchorCell=pendingMove?.cell??u?.cell??null;forecastAnchorCell=pendingArea??s.units.find(v=>v.id===(pendingMove?moveTarget:pendingTarget))?.cell??null;$("mapActionMenu").hidden=!actionOpen||!can||!!infoOpen;$("mapSystemMenu").hidden=!systemOpen;
 $("mapSystemSuspend").hidden=developmentTest||!storySession;$("mapSystemSuspend").disabled=!canSuspendBattle(s);$("mapSystemSuspend").title=canSuspendBattle(s)?"現在の戦闘を保存してタイトルへ戻る":"確定済みの味方ターンで利用できます";
 $("mapActionName").textContent=u?.name??"";renderActionSummary(s,u,actionOpen&&can&&!infoOpen&&!pendingMove);
 $("mapActionMove").hidden=!!pendingMove;$("mapActionInfo").hidden=!!pendingMove;
 $("mapActionMove").disabled=!can||!!pendingMove||!actionOpen||!game.reachable(selected,selectedMoveSkills()).some(k=>k!==u.cell);
 $("mapActionAttack").disabled=!can||!actionOpen||!!(pendingMove?.canto)||!(pendingMove?movedPreview()?.targets.length:game.targets(selected,[]).length);
 $("mapActionWait").disabled=!can;const waitPlan=can&&actionOpen&&!u.acted&&common?game.actionPreview(selected,{kind:"wait"}):null;$("mapActionWait").textContent=can&&u.acted?"再移動せず終了":waitPlan&&waitPlan.after>waitPlan.before?"待機（STA +"+(waitPlan.after-waitPlan.before)+"）":"待機";$("mapActionSkills").disabled=!can||!!u?.acted||!!pendingMove?.canto;$("mapMoveSkills").hidden=!moveSkillsOpen||s.busy||committing;$("mapActionItems").disabled=!can||!!u?.acted||!!pendingMove?.canto;$("mapActionInfo").disabled=!ready;
 if(can&&actionOpen&&!u.acted&&!pendingMove?.canto){
  try{
   const opts=pendingMove?game.moveActionOptions(pendingMove.id,pendingMove.cell,pendingMove.ids):game.actionOptions(selected);
   const hasSkill=opts.attack?.some(x=>!x.disabled)||["move","taunt","morale","falseReport","personalMorale"].some(k=>opts[k]?.length)||["area","fatigue","bridge"].some(k=>opts[k]?.some(x=>x.anchors?.length))||opts.recovery?.some(x=>x.kind==="skill");
   $("mapActionSkills").disabled=!hasSkill&&!mapSkillChoices(opts,"skill").length;$("mapActionItems").disabled=!opts.recovery?.some(x=>x.kind==="item")
  }catch(e){$("mapActionSkills").disabled=$("mapActionItems").disabled=true}
 }
 $("mapMovePrediction").hidden=!pendingMove||!moveTarget||!moveAttackMode||s.busy||committing;setAttackConfirmButton("mapMoveAttackConfirm",!$("mapMovePrediction").hidden);
 $("mapActionBack").hidden=!pendingMove||!moveAttackMode||!!moveTarget||s.busy||committing;
 $("mapActionHint").hidden=!pendingMove||s.busy||committing;$("mapActionHint").textContent=!pendingMove?"":moveAttackMode?"攻撃対象をタップ。空きマスで仮移動取消":moveSkillsOpen?"行動を選択。空きマスで仮移動取消":"行動を選択。空きマスで仮移動取消";
 $("mapCancel").textContent=pendingMove?"仮移動を取消":"キャンセル";
 renderUnitCard(s);

}
async function finishPending(kind){
 if(!pendingMove||committing||game.snapshot().busy)return;
 const m=pendingMove,target=moveTarget,sel=moveSelection(),preview=kind==="attack"?movedPreview(target):null;
 if(kind==="attack"&&!preview?.prediction)return;
 committing=true;pendingMove=null;clearMoveSkills();clearMoveAttack();actionOpen=false;
 try{
  if(m.canto)await game.cantoMove(m.id,m.cell);else await game.move(m.id,m.cell,m.ids);
  const s=game.snapshot(),u=s.units.find(x=>x.id===m.id);
  if(s.phase!=="ally"||s.result||s.fault||!u||u.hp<=0)return;
  if(kind==="move"){if(u.acted)clearMapSelection();else{actionOpen=true;status("移動確定。行動を選択してください")}return}
  if(kind==="wait"){if(!u.acted)game.wait(m.id);clearMapSelection()}
  if(kind==="attack"&&!u.acted){
   if(!game.targets(m.id,m.attackIds).includes(target)){status("移動後に条件が変化しました。攻撃を選び直してください");actionOpen=true;return}
   const actual=common?game.battlePreview(m.id,target,m.attackIds,sel):null;
   if(actual){
    // Support choices may change when movement events resolve. Do not consume an invalid action.
    if((actual.selection.order??"")!==(sel.order??"")||(actual.selection.cover??"")!==(sel.cover??"")){status("支援条件が変化しました。攻撃を選び直してください");actionOpen=true;return}
   }
   const current=actual?.prediction??game.prediction(m.id,target,m.attackIds);
   if(JSON.stringify(current)!==JSON.stringify(preview.prediction)){status("移動後に戦闘予測が変化しました。攻撃を選び直してください");actionOpen=true;return}
   await game.allyAttack(m.id,target,miss,m.attackIds,common?sel:null);miss=false;
  }
 }finally{committing=false;draw()}
}

// Placement controls stay beside the map. The existing select retains the internal ID for save/restore.
function placementFocusCell(){return deployment?.list().find(p=>p.characterId===$("deployCharacter").value)?.cell??game?.stage.deployment.cells[Math.floor(game.stage.deployment.cells.length/2)]??captainCell()}
function choosePlacementPerson(id,{keepCell=false}={}){
 if(!deployment?.allowed.includes(id))return;
 $("deployMode").value="place";$("deployCharacter").value=id;deployInspectId=null;
 if(!keepCell)deployInspectCell=deployment.list().find(p=>p.characterId===id)?.cell??null
}
function drawPlacementToolbar(s){
 const deploy=s.phase==="deploy",enabled=deploy&&!!deployment&&deployInspectOwner===game&&!!deployInspection;
 $("deployToolbar").hidden=!enabled;$("mapFocus").textContent=deploy?"出撃範囲へ":"隊長へ";
 if(!enabled){$("authoredDeploy").hidden=true;deployRosterSignature="";return}
 const sel=$("deployCharacter"),old=sel.value,allowed=deployment.allowed,choices=deployment.list(),placed=new Set(choices.map(x=>x.characterId)),mode=$("deployMode").value;
 if([...sel.options].map(o=>o.value).join()!==allowed.join())sel.replaceChildren(...allowed.map(k=>{const o=document.createElement("option");o.value=k;o.textContent=game.characters[k].name;return o}));
 if(allowed.includes(old))sel.value=old;else sel.value=allowed.find(k=>!placed.has(k))??allowed[0]??"";
 const id=sel.value,fixed=game.stage.placements.filter(u=>u.side==="ally").length,max=game.stage.deployment.max,ready=deployment.ready();
 $("deployCount").textContent="出撃配置 "+(fixed+choices.length)+" / "+max+"人";
 $("authoredDeploy").hidden=!allowed.length;
 const key=JSON.stringify([allowed,choices,id,mode,loading,s.busy]);if(key!==deployRosterSignature){
  deployRosterSignature=key;$("deployRoster").replaceChildren(...allowed.map(k=>{
   const b=document.createElement("button");b.type="button";b.dataset.characterId=k;b.textContent=game.characters[k].name+"・"+(placed.has(k)?"配置済":"未配置");b.setAttribute("aria-pressed",String(mode==="place"&&id===k));b.disabled=loading||s.busy;b.onclick=guard(()=>choosePlacementPerson(k));return b
  }))
 }
 $("deployRemove").disabled=loading||s.busy||mode!=="place"||!placed.has(id);
 $("deployPlaceHelp").textContent=mode==="inspect"?"情報確認：人物・地形をタップして詳細を確認。配置するには人物ボタンを押してください。":ready?"配置完了。"+(id?game.characters[id].name+"を選択中。青い空きマスで位置変更できます。":"")+"出撃決定で戦闘へ。":id?game.characters[id].name+"を選択中。青い空きヘックスを1回押して配置。":"自由配置する人物はいません。";
}
function placeOnHex(k){
 const id=$("deployCharacter").value,choices=deployment.list(),here=deployInspection.placements(choices).find(x=>x.cell===k);
 deployInspectCell=k;deployInspectId=null;
 if(here){
  if(here.side==="ally"&&!here.fixed){choosePlacementPerson(here.characterId,{keepCell:true});status(game.characters[here.characterId].name+"を選択しました。別の青いマスで位置を変更できます。")}
  else status("固定配置の人物は移動できません。青い空きマスを選んでください。");
  return
 }
 if(!game.stage.deployment.cells.includes(k)){status("青い出撃範囲内を選んでください。");return}
 if(!id){status("配置する人物を選んでください。");return}
 const previouslyPlaced=choices.some(x=>x.characterId===id);
 deployment.select(id,k);
 // On first placement, automatically pick the next unplaced person.
 if(!previouslyPlaced){const placed=new Set(deployment.list().map(x=>x.characterId)),next=deployment.allowed.find(x=>!placed.has(x));if(next)choosePlacementPerson(next,{keepCell:true})}
 status(game.characters[id].name+"を配置しました。");
}
function drawDeploymentInspection(s){
 const enabled=s.phase==="deploy"&&!!deployment&&deployInspectOwner===game&&!!deployInspection;
 $("deployBuildOpen").disabled=loading||s.busy||!campaignTicket;
 $("deployRefresh").hidden=!enabled||!campaignTicket||campaign.read().revision===campaignTicket.revision;
 $("deployInspection").hidden=!enabled;if(!enabled)return;
 const panel=$("deployInspectPerson"),ids=campaignTicket.availableIds,old=panel.value;
 if([...panel.options].map(o=>o.value).join()!==ids.join())panel.replaceChildren(...ids.map(k=>{const o=document.createElement("option");o.value=k;o.textContent=game.characters[k].name;return o}));
 if(ids.includes(old))panel.value=old;
 $("deployGoals").textContent="勝利条件："+deployInspection.goals.victory+"\n敗北条件："+deployInspection.goals.defeat;
 const choices=deployment.list(),p=deployInspection.placements(choices).find(x=>x.cell===deployInspectCell);
 try{
  const u=deployInspectId?deployInspection.rosterUnit(deployInspectId,choices):p?deployInspection.unit(p):null;
  $("deployUnitText").textContent=u?[u.side+"："+u.name+"　Lv"+u.level+"　"+u.className,(u.cell?"初期位置 "+u.cell+(u.fixed?"（固定）":""):"未配置"),"HP "+u.hp+" ／ ATK "+u.atk+" ／ DEF "+u.def+" ／ AGI "+u.agi+" ／ DEX "+u.dex,"MOV "+u.move+" ／ 射程 "+u.range+" ／ SP "+u.sp+"/"+u.maxSp+" ／ STA "+u.sta+"/"+u.maxSta,u.freePoints!==null?"残り育成Pt "+u.freePoints:"","武器："+(u.weapons.join("、")||"なし"),"防具："+(u.armor.join("、")||"なし"),"アクティブ："+(u.active.join("、")||"なし"),"パッシブ："+(u.passives.join("、")||"なし")].filter(Boolean).join("\n"):"マップ上の人物、または味方一覧から選択してください。";
  $("deployTerrainText").textContent=deployInspectCell?"地点 "+deployInspectCell+"\n"+deployInspection.terrain(game.map,deployInspectCell).map(t=>t.name+"："+(t.canEnter?"移動 "+t.moveCost:"進入不可")+" ／ DEF "+t.defenseBonus+"・"+t.defensePercent+"% ／ 命中 "+t.hitBonus+" ／ 回避 "+t.avoidBonus).join("\n"):"マップの地点を選択してください。";
 }catch(e){$("deployUnitText").textContent="確認できません："+e.message;$("deployTerrainText").textContent=""}
}
const factionColors=["#3679be","#b64e4e","#b78a36","#34885d","#8060b2","#b3659c","#4a9297","#c66c3b","#737e91","#9b784e","#7d9850","#b15a73"];
function renderFactionStatus(s,deploy){
 const panel=$("battleFactionPanel"),cfg=game.stage.factionConfig;panel.hidden=!cfg;if(!cfg)return;
 const name=id=>cfg.factions.find(f=>f.id===id)?.name??id,player=cfg.factions.find(f=>f.control==="player").id,relations=s.factionRelations?.relations??cfg.relations;
 const rel=id=>id===player?"操作":({friendly:"友好",hostile:"敵対",neutral:"中立"}[relations.find(r=>r.a===player&&r.b===id||r.b===player&&r.a===id)?.relation]??"不明");
 $("battleFactionTurn").textContent=deploy?"行動順":"行動中： "+name(s.activeFaction??player);
 $("battleFactionList").replaceChildren(...cfg.turnOrder.map((id,i)=>{const n=document.createElement("span");n.style.borderLeft="6px solid "+factionColors[cfg.factions.findIndex(f=>f.id===id)];n.style.padding="2px 6px";n.textContent=(i+1)+". "+name(id)+"（"+rel(id)+(id===player?"":"・AI操作")+"）";if(!deploy&&s.activeFaction===id)n.style.fontWeight="bold";return n}));
 $("battleFactionRelations").textContent=relations.map(r=>name(r.a)+" ↔ "+name(r.b)+"："+({hostile:"敵対",friendly:"友好",neutral:"中立"}[r.relation])).join(" ／ ");
}
function drawEndedStory(s){
 if(!storySession||storyScreen!=="battle"||!campaign||campaignResult||s.phase!=="ended"||!["victory","defeat"].includes(s.result))return false;
 $("heading").textContent="戦闘終了";$("instruction").textContent=s.result==="victory"?"勝利！":"敗北";
 $("state").textContent=game.stage.title+"\nターン "+s.round+" / ended";$("log").textContent=s.logs.join("\n");
 // No growth tree, expensive terrain rebuild or stale selected-unit
 // prediction is needed before settlement. The result window is independent.
 $("campaignPanel").hidden=true;
 for(const id of ["mapUnitInfo","mapActionMenu","mapSystemMenu","mapMovePrediction","mapMoveSkills","mapActionBack","mapConfirmMove","prediction"])$(id).hidden=true;
 for(const id of ["turn","wait","miss","mapCancel","confirmAttack"])$(id).disabled=true;
 $("mapCommands").inert=true;
 renderTurnPrompt(s);renderBattleResult(s);renderDevTest(s);return true
}
function draw(){
 if(!game)return;const s=game.snapshot();musicOwner=game;musicFaction=s.activeFaction??(s.phase==="enemy"?"enemy":"ally");if(drawEndedStory(s)){terrainInspect=null;if($("mapTerrainInfo"))$("mapTerrainInfo").hidden=true;return}if(pendingMove&&pendingMove.owner!==game){pendingMove=null;clearMoveSkills();clearMoveAttack();actionOpen=false}const deploy=s.phase==="deploy",units=deploy?[...game.stage.placements,...(deployment?deployment.list().map(p=>({...p,id:"deploy-"+p.characterId,side:"ally"})):chosen?[{id:"deploy-partner",characterId:partner,side:"ally",cell:chosen}]:[])]:s.units.filter(u=>u.hp>0);
 if(npcFocus&&npcFocus.owner!==game)npcFocus=null;if(s.phase!=="enemy"){skipNpcMotionOwner=null;if(npcFocus)restoreNpcFocus()}const motion=unitMotion?.owner===game?unitMotion:null;
 $("battleGoalsPanel").hidden=deploy;if(goalDisplayOwner!==game){goalDisplayOwner=game;goalDisplayRevision=0;$("battleGoalsPanel").open=false}if(s.goalRevision>goalDisplayRevision){goalDisplayRevision=s.goalRevision;$("battleGoalsPanel").open=true}$("battleGoals").textContent="勝利： "+window.ValdiaStage.describeGoal(s.goals.victory,game.stage,game.characters)+"\n敗北： "+window.ValdiaStage.describeGoal(s.goals.defeat,game.stage,game.characters);
 drawPlacementToolbar(s);updateWeaponOptions(s);updateSkillOptions(s);updateFatigueOptions(s);updateRecoveryOptions(s);updateTauntOptions(s);const areaId=$("areaSkill").value,areaActive=!!areaId&&!!selected&&!s.busy&&s.phase==="ally",p=areaActive&&pendingArea?game.areaPrediction(selected,areaId,pendingArea,offenseSelection()):null,affected=new Set(p?.cells??[]);const possible=new Set(deploy?game.stage.deployment.cells:areaActive?game.areaAnchors(selected,areaId):selected&&!attackMode&&!pendingMove?game.reachable(selected,selectedMoveSkills()):[]),targets=new Set(areaActive?(p?.targets.map(t=>t.id)??[]):selected?game.targets(selected,selectedSkills()):[]),occupied=new Map(units.map(u=>[pendingMove?.id===u.id?pendingMove.cell:u.cell,u]));
 const canvas=$("canvas"),{width:w,height:h}=MapView.size(game.map.cols,game.map.rows);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}resizeMap();ctx.clearRect(0,0,w,h);
 const currentTerrainRevision=game.map.placementRevision?.()??0;
 drawMini(occupied,w,h,currentTerrainRevision);
 if(terrainOwner!==game||terrainRevision!==currentTerrainRevision){terrainOwner=game;terrainRevision=currentTerrainRevision;terrainReady=false;terrainScene?.invalidateBatch?.(true);terrainScene=null;clearRouteRaster();performanceScene=null;viewportStats=null;pixiGround?.clear();terrainAnimator.replaceUnits?.([]);terrainAnimator.replace([]);$("mapTerrain").replaceChildren();if(terrainTiles){try{const renderMap=currentTerrainRevision>0?game.map.renderMap():game.stage.map;
  const owner=game;if(performanceOwner!==owner){abortMapGesture();performanceOwner=owner;nightTextureCache?.reset(owner);depthMasks.clear();maskOwner=null;terrainBuilds=0}
  if(animatedGpuTrial)showBattleAnimatedGpu(0,renderMap.view?.night?"昼のみ試験":"準備中");
  $("mapSurface").dataset.time=renderMap.view?.timeOfDay??(renderMap.view?.night?"night":"day");
  const v=MapView.renderTerrain($("mapTerrain"),renderMap,terrainTiles,window.ValdiaHexConnectionRuntime,w,h,{firefly:window.ValdiaFireflyLayout,depth:window.ValdiaDepthOrder,depthMasks,optimized:optimizedTerrain,viewportOptimized,animator:terrainAnimator,objectBatch:objectBatchEnabled,animatedGpu:animatedGpuTrial,animatedGpuActive:animatedGpuWanted,animatedGpuNotify:showBattleAnimatedGpu,batchNotify:showBattleObjectBatch,batchActive:()=>objectBatchWanted()&&!document.hidden&&!cameraIdleAt&&$("mapSurface").getClientRects().length>0});
  performanceScene=v;terrainBuilds++;terrainScene=v.scene??null;v.applyNightTextures(nightTextureCache);terrainAnimator.replace(v.frames);
  // Reuse cached textures without reconstructing the SVG or the unit depth scene.
  if(nightTextureCache)void nightTextureCache.prepare(v.nightSources).then(()=>{if(game!==owner||performanceScene!==v)return;if(v.applyNightTextures(nightTextureCache))terrainAnimator.replace(v.frames);const stats=nightTextureCache.stats();$("mapTerrain").dataset.nightTextures=String(stats.assets);$("mapTerrain").dataset.nightTextureFailures=String(stats.failed)}).catch(e=>console.warn("夜間素材キャッシュ失敗・従来フィルター維持",e));
  if(maskOwner!==owner){maskOwner=owner;void prepareDepthMasks(terrainTiles,renderMap,owner).catch(e=>console.warn("遮蔽マスク準備失敗",e))}
  resizeMap();if(!$("mapAnimation").checked||document.hidden||cameraIdleAt)$("mapTerrain").pauseAnimations?.();terrainReady=true;if(viewportOptimized)updateMapViewport();pixiGround?.setScene({map:renderMap,tiles:terrainTiles,w,h,ground:v.ground,middle:v.middle,middlePlacements:v.middlePlacements});$("mapAssetStatus").textContent="共有素材表示・接続 "+v.connections+"件"+(v.missing.length?"／未登録 "+v.missing.length+"件":"")}catch(e){terrainScene=null;$("mapTerrain").replaceChildren();terrainAnimator.replaceUnits?.([]);terrainAnimator.replace([]);$("mapAssetStatus").textContent="地形描画失敗・仮表示"}}}
 let depthActive=false,possiblyHidden=new Set();
 const cfg=game.stage.factionConfig,playerFaction=cfg?.factions.find(f=>f.control==="player")?.id,factionName=id=>cfg?.factions.find(f=>f.id===id)?.name??id;
 const unitColor=u=>cfg?factionColors[cfg.factions.findIndex(f=>f.id===(u.factionId??playerFaction))]??"#717982":u.side==="ally"?"#447db1":s.squads[u.group]?.active?"#b34c4c":"#717982";renderFactionStatus(s,deploy);
 const fieldArt=u=>{try{return window.ValdiaDialoguePlaceholders?.previewCanvas(u.characterId,game.characters[u.characterId]?.name,u.classId??u.movementClass,u.side,"field")}catch(_){return null}};
 const fieldUrl=u=>{try{return window.ValdiaDialoguePlaceholders?.previewUrl(u.characterId,game.characters[u.characterId]?.name,u.classId??u.movementClass,u.side,"field")||""}catch(_){return ""}};
 if(terrainReady&&terrainScene){try{const rows=terrainScene.update([...occupied].map(([cell,u])=>({id:u.id,cell,color:unitColor(u),sprite:fieldUrl(u),...(motion?.id===u.id?{foot:MapView.footAt(motion.point)}:{})})),selected||inspectedEnemy||null);depthActive=true;if(terrainScene.hiddenIds)possiblyHidden=terrainScene.hiddenIds();else for(let i=0;i<rows.length;i++){const e=rows[i].entry;if(e.kind==="unit"&&rows.slice(i+1).some(({entry:o})=>(window.ValdiaDepthOrder.occludesTarget?window.ValdiaDepthOrder.occludesTarget(o,e):o.kind==="object"&&o.occludes!==false&&window.ValdiaDepthOrder.overlap(o.bounds,e.bounds))))possiblyHidden.add(e.id.slice(5))}}catch(e){try{terrainScene.clear()}catch(_){}terrainScene=null;$("mapAssetStatus").textContent="奥行き描画失敗・通常表示"}}
 if(motion){motion.depth=depthActive;motion.marker.body.setAttribute("display",depthActive?"none":"inline")}
 $("mapCommands").inert=!!pendingMove||moveSkillsOpen||committing;$("mapConfirmMove").hidden=!pendingMove||moveSkillsOpen||moveAttackMode||!!unitMotion;$("mapConfirmMove").disabled=s.busy||!!unitMotion;$("mapCancel").disabled=s.busy||!!unitMotion||s.phase!=="ally";
 const showGrid=$("optionHex").checked,placeId=deploy&&deployment?$("deployCharacter").value:null;
 for(let r=0;r<game.map.rows;r++)for(let c=0;c<game.map.cols;c++){const k=c+","+r,u=occupied.get(k);if(!terrainReady){const e=game.map.effect(k,"infantry");path(k);ctx.fillStyle=!e.canEnter?"#386e87":e.moveCost>1?"#55734a":"#38473e";ctx.fill()}const stop=!deploy&&!areaActive&&selected&&possible.has(k)&&game.zocSources("ally",k).length>0;const inspectHere=deploy&&deployInspectOwner===game&&deployInspectCell===k||!deploy&&s.phase==="ally"&&!s.busy&&!systemOpen&&!selected&&terrainInspect?.owner===game&&terrainInspect.round===s.round&&terrainInspect.cell===k;const selectedHere=inspectHere||!deploy&&u?.id===selected||deploy&&!deployment&&chosen===k;const canTint=possible.has(k)&&(!placeId||game.map.effect(k,game.characters[placeId].movementClass).canEnter&&(!u||u.side==="ally"&&u.id==="deploy-"+placeId));const tint=MapView.cellTint({selected:selectedHere,pending:pendingMove?.cell===k,affected:affected.has(k),possible:canTint,stop});const outline=selectedHere||showGrid||possible.has(k)||affected.has(k)||pendingMove?.cell===k;if(tint||outline){if(terrainReady)path(k);if(tint){ctx.fillStyle=tint;ctx.fill()}if(outline){ctx.strokeStyle=selectedHere?"#f2d486":stop?"#ffcb76":possible.has(k)?"#70b6ff":"#89998d";ctx.lineWidth=selectedHere||possible.has(k)?3:1;ctx.stroke()}}if(u&&motion?.id!==u.id){const [x,y]=center(k);ctx.beginPath();ctx.arc(x,y,21,0,Math.PI*2);ctx.fillStyle=unitColor(u);if(!depthActive){ctx.fill();const art=fieldArt(u);if(art)ctx.drawImage(art,x-15,y-26,30,37.5)}ctx.lineWidth=3;if(u.id===selected||targets.has(u.id)){ctx.strokeStyle=u.id===selected?"#f2d486":"#ff8a80";ctx.stroke()}else if(depthActive&&possiblyHidden.has(u.id)){ctx.save();ctx.strokeStyle="#e1d9bf";ctx.lineWidth=1.5;ctx.setLineDash([3,3]);ctx.stroke();ctx.restore()}ctx.fillStyle="#fff";ctx.textAlign="center";ctx.font="bold 12px sans-serif";const label=(text,xx,yy)=>{if(depthActive){ctx.save();ctx.strokeStyle="#18222bdd";ctx.lineWidth=3;ctx.lineJoin="round";ctx.strokeText(text,xx,yy);ctx.restore()}ctx.fillText(text,xx,yy)};label(u.side==="ally"?u.id==="leader-fixed"?"隊長":(game.characters[u.characterId]?.name??"味方").slice(0,3):u.group+"："+u.id,x,y-1);ctx.font="11px sans-serif";label(deploy?"初期":u.hp+"/"+u.maxHp,x,y+12);if(!deploy&&common){ctx.fillStyle="#e9d09a";ctx.font="10px sans-serif";label("STA "+u.sta+"/"+u.maxSta,x,y+29);ctx.fillStyle="#fff"}if(u.acted)label("済",x,y-13)}}
 const ranges=moveSkillsOpen&&!s.busy?{move:mapSkillTargetCells(currentMapSkill(),s),attack:moveSkillPlan?.cells??(moveSkillPlan&&forecastAnchorCell?[forecastAnchorCell]:[])}:moveAttackMode&&pendingMove&&!s.busy?movedPreview()?.ranges??{move:[],attack:[]}:deploy||areaActive||s.busy||pendingMove?{move:[],attack:[]}:game.displayRanges(selected||inspectedEnemy,selected?selectedMoveSkills():[],selected?selectedSkills():[]);
 if(attackMode){ranges.move=[]}
 MapView.overlay($("mapRanges"),ranges,w,h,{steady:!ranges.move.length});
 $("heading").textContent=deploy?"出撃準備":s.phase==="ended"?"戦闘終了":"戦闘操作";
 $("instruction").textContent=deploy?(deployment?($("deployMode").value==="place"?"マップ上の青い空きヘックスを押して配置。配置済みの人物を押すと選び直せます。":"情報確認：マップ上の人物・地形を選択。人物ボタンで出撃配置に戻ります。"):"青い範囲をタップして同行者を配置。隊長は固定。"):s.phase==="ally"?(areaActive?"青枠から指定地点を選択→対象別予測→攻撃確定。":"味方を選択→青枠へ移動。空きマスは地形情報、同じマスを再タップでシステム。"):s.phase==="enemy"?(cfg?factionName(s.activeFaction)+"が行動中。":"敵部隊が行動中。")+"会話があれば最後まで進めてください。":s.result==="victory"?"勝利！":s.result==="defeat"?"敗北":"試験停止";
 $("state").textContent="ターン "+s.round+" / "+s.phase+(cfg?" / "+factionName(s.activeFaction??playerFaction):"")+" / "+(s.alerted?"警戒中":"未警戒")+"\n"+Object.entries(s.squads).map(([k,f])=>k+"部隊："+(f.active?"行動可能":f.readyRound!==null?"開始待ち":"待機")).join("　");
 $("selection").textContent=deploy?(deployment?"出撃人数："+(game.stage.placements.filter(u=>u.side==="ally").length+deployment.list().length)+" / "+game.stage.deployment.min+"〜"+game.stage.deployment.max:chosen?"同行者の出撃位置："+chosen:"未配置"):selected?(s.units.find(u=>u.id===selected)?.name??"")+" を選択中"+(common?" ／ SP "+(s.units.find(u=>u.id===selected)?.sp??0)+"/"+(s.units.find(u=>u.id===selected)?.maxSp??0):""):"味方を選択してください";
 const inspected=common&&!deploy?s.units.find(u=>u.id===inspectedEnemy&&u.side==="enemy"&&u.hp>0):null;$("enemyWeaponInfo").hidden=!inspected;$("enemyWeaponInfo").textContent=inspected?(cfg?factionName(inspected.factionId)+"（AI・操作不可） ／ ":"")+inspected.name+" ／ 武器："+(inspected.weaponId===null?"なし":window.ValdiaCombat.weaponTraits[inspected.weaponTrait??"standard"].name)+" ／ "+(inspected.weaponId===null?"攻撃不可":window.ValdiaCombat.describeWeapon(inspected.weaponTrait??"standard"))+" ／ 持ち替えなし":"";
 const selectedUnit=s.units.find(u=>u.id===selected);if(common&&selectedUnit?.passiveIds?.length)$("selection").textContent+=" ／ "+selectedUnit.passiveIds.map(id=>window.ValdiaPassives.definitions.find(d=>d.id===id)?.name??id).join("・");if(s.phase==="ally"&&selected&&game.cantoRemaining(selected)>0){$("selection").textContent+=" ／ 再移動 残りMOV "+game.cantoRemaining(selected);$("instruction").textContent="青枠へ再移動するか、待機して終了。攻撃・追加STA回復はできません。"}if(common&&selectedUnit){const fatigue=window.ValdiaCombat.stamina.read(selectedUnit);$("selection").textContent+=" ／ STA "+fatigue.current+"/"+fatigue.max+" ／ 命中・回避 −"+fatigue.penalty+"pt"}if(common&&Number.isFinite(selectedUnit?.currentMorale))$("selection").textContent+=" ／ 士気 "+Math.round(selectedUnit.currentMorale*100)+"%"+(selectedUnit.aiPanic?"（パニック）":"")+(selectedUnit.falseReport?"（偽報）":"");
 $("start").hidden=!deploy;$("start").disabled=loading||s.busy||(deployment?!deployment.ready():!chosen)||!!(campaign&&campaignTicket&&campaign.read().revision!==campaignTicket.revision);$("wait").hidden=$("miss").hidden=$("turn").hidden=deploy;if(deployment)$("miss").hidden=true;$("turn").disabled=s.busy||s.phase!=="ally";$("miss").disabled=s.busy||s.phase!=="ally"||!selected||!s.units.some(u=>u.id===selected&&u.hp>0&&!u.acted);$("wait").disabled=$("miss").disabled&&!(selected&&!s.busy&&game.cantoRemaining(selected)>0);$("wait").textContent=selected&&game.cantoRemaining(selected)>0?"再移動せず終了":"選択した味方を待機（STA回復）";$("miss").textContent=miss?"次の攻撃：ミス設定中":"次の攻撃をミスにする";$("reset").disabled=$("mode").disabled=$("source").disabled=$("combatMode").disabled=s.busy||loading||!!pendingMove;$("combatMode").disabled||=["area","support","passive","fatigue","canto","tactics","armor","campaign","authored"].includes($("source").value);$("trialLevel").disabled=s.busy||loading||!!pendingMove||$("source").value!=="shared";$("trialPartner").disabled=s.busy||loading||!!pendingMove||!["shared","campaign"].includes($("source").value);$("trialDesignVersion").disabled=$("trialPartner").disabled;$("log").textContent=s.logs.join("\n");$("authoredLoad").disabled=loading||!!pendingMove||!canImportAuthored(s);if(deployment){$("mode").disabled=true;$("state").textContent=game.stage.title+"\n"+$("state").textContent}
 $("offenseSupport").hidden=!common||(!pendingTarget&&!pendingArea)||s.busy; $("prediction").hidden=(!pendingTarget&&!pendingArea)||s.busy||committing||s.phase!=="ally";setAttackConfirmButton("confirmAttack",!$("prediction").hidden&&(!p||p.targets.length>0));
 drawCampaign(s);drawDeploymentInspection(s);
 updateActionMenu(s);drawStoryFlow(s);renderTurnPrompt(s);renderTerrainInspection(s);renderBattleResult(s);syncAudio();syncMapAnimationVisibility();positionActionMenu();
 if(deploy&&deployment&&!loading&&!$("storyBattleView").hidden&&deployBoardOwner!==game){deployBoardOwner=game;centerCamera(placementFocusCell())}
 if(pendingMove)$("instruction").textContent=moveSkillsOpen?"仮移動中：スキル・アイテムを選択し、効果を確認して確定。":"仮移動中：攻撃・スキル・待機を選択。キャンセルで元の位置へ戻る。";
 if(s.fault)status(s.fault)
}
function drawCampaign(s){
 $("campaignExport").hidden=developmentTest;
 const visible=!!campaign&&!!campaignTicket;$("campaignPanel").hidden=!visible;$("optionSaveControls").hidden=!visible;$("optionSaveUnavailable").hidden=visible;if(!visible){$("campaignPlayRecord").textContent="セーブデータ未選択";return;}
 const hiddenDuringMap=(s.phase==="deploy"&&!!deployment&&!deployBuildOpen)||(!!storySession&&["title","intro","battle"].includes(storyScreen)&&s.phase!=="ended"&&!(s.phase==="deploy"&&deployBuildOpen));
 if(hiddenDuringMap){
  $("campaignPanel").hidden=true;
  const select=$("campaignCharacter"),ids=campaignTicket.availableIds,old=select.value;if(Array.from(select.options).map(o=>o.value).join()!==ids.join()){select.replaceChildren(...ids.map(id=>{const o=document.createElement("option");o.value=id;o.textContent=game.characters[id]?.name??id;return o}));if(ids.includes(old))select.value=old}
  $("campaignRestoreLabel").hidden=$("campaignRestore").hidden=!!deployment;$("campaignRestoreFile").disabled=$("campaignRestore").disabled=true;
  if($("playerOptions").open){const record=campaign.playRecord();$("campaignPlayRecord").textContent=storySession?formatPlayRecord(playClock.view(record)):"全滅回数："+record.defeatCount+"回 ／ プレイ時間：試作対象外"}
  return
 }
 const saved=campaign.read(),rows=campaign.inspect(),ended=s.phase==="ended"&&!s.busy&&!s.fault,unsettled=ended&&["victory","defeat"].includes(s.result)&&!campaignResult;
 const canRaise=!loading&&!s.busy&&(s.phase==="deploy"||campaignResult==="settled"||campaignResult==="already-settled");
 const inPrep=s.phase==="deploy"&&!!deployment&&(!storySession||storyScreen==="battle");
 $("deployBuildClose").hidden=!inPrep;
 $("campaignIntro").hidden=inPrep;
 $("campaignSettle").hidden=$("campaignNext").hidden=inPrep;
 if(inPrep)$("campaignPanel").hidden=!deployBuildOpen;
 $("campaignHeading").textContent=inPrep?"出撃準備：育成・装備変更":ended&&campaignResult?"インターミッション（採用候補）":"戦闘後育成・保存（採用候補）";
 $("campaignStatus").textContent=campaignNotice|| (unsettled?(s.result==="defeat"?"敗北：獲得経験値・成長を引き継いでインターミッションへ。章は進みません。":"勝利：結果を確定して経験値・成長を保存してください。"):ended&&s.result==="defeat"&&campaignResult?"敗北精算済み。育成・装備を変更して同じ章へ再挑戦できます。":campaignResult?(deployment?"精算済み。育成後、次の制作ステージを読み込んでください。":"精算済み。育成して次の試験出撃へ。"):"保存版 "+saved.revision+" ／ 戦闘中の経験値は未精算");
 const progress=campaign.progress();if(progress)$("campaignStatus").textContent="保存スロット "+campaign.storageKey.split(":").at(-1)+" ／ "+progress.completed+"/"+progress.total+"章クリア ／ "+(progress.cleared?"全章クリア":"次の章："+progress.nextStageId)+"\n"+$("campaignStatus").textContent;
 const record=campaign.playRecord();$("campaignPlayRecord").textContent=storySession?formatPlayRecord(playClock.view(record)):"全滅回数："+record.defeatCount+"回"+(record.defeatCountExact?"":"以上（旧保存の記録不足）")+" ／ プレイ時間：試作対象外";
 const xp=s.experience?.units??[];
 $("campaignRoster").textContent="出撃ごとに傷薬・蘇生キット自動補充\n"+rows.map(r=>{
  const name=game.characters[r.characterId]?.name??r.characterId,earned=xp.find(x=>x.characterId===r.characterId)?.earned??0;
  return name+" Lv"+r.level+" EXP "+r.experience+"/100 ・ 残Pt "+r.freePoints+" / HP "+r.stats.HP+" ATK "+r.stats.ATK+" DEF "+r.stats.DEF+" AGI "+r.stats.AGI+" DEX "+r.stats.DEX+(earned&&!campaignResult?"（今回 +"+earned+" EXP）":"")
 }).join("\n");
 const select=$("campaignCharacter"),previous=select.value,ids=rows.map(r=>r.characterId);
 if(Array.from(select.options).map(o=>o.value).join()!==ids.join()){select.replaceChildren(...ids.map(id=>{const o=document.createElement("option");o.value=id;o.textContent=game.characters[id]?.name??id;return o}));if(ids.includes(previous))select.value=previous}
 renderCampaignBuild(rows.find(r=>r.characterId===select.value),canRaise,saved.revision);
 $("campaignSettle").textContent=s.result==="defeat"?"経験値を引き継いでインターミッションへ":"戦闘結果を確定・保存";$("campaignNext").textContent=s.result==="defeat"?"同じステージに再挑戦":"次の試験出撃";$("campaignSettle").disabled=!unsettled;$("campaignNext").disabled=!ended||unsettled||!!(deployment&&s.result==="victory");$("campaignRaise").disabled=!canRaise;const restoreAllowed=!deployment&&!loading&&!s.busy&&(s.phase==="deploy"||ended&&!unsettled);$("campaignRestoreLabel").hidden=$("campaignRestore").hidden=!!deployment;$("campaignRestoreFile").disabled=$("campaignRestore").disabled=!restoreAllowed;$("campaignCharacter").disabled=$("campaignStat").disabled=!canRaise;
 if(unsettled){$("reset").disabled=$("source").disabled=$("mode").disabled=$("trialPartner").disabled=$("trialDesignVersion").disabled=true}
}
function renderCampaignBuild(person,enabled,revision){
 const P=window.ValdiaPassives,list=$("campaignPassives"),gear=$("campaignGear");list.replaceChildren();gear.replaceChildren();if(!person)return;
 const t=person.state,build=P.fromCharacter(t),remaining=P.inspect(build).remaining;
 const addButton=(parent,label,disabled,op)=>{const b=document.createElement("button");b.textContent=label;b.disabled=disabled;b.onclick=guard(()=>editCampaign(person.characterId,op,revision));parent.append(b)};
 list.append(renderPassiveTree({skills:P.catalogSkills([]),state:{...t,owned:build.owned},remaining,definitions:P.definitions,categories:P.categories,enabled,check:k=>P.change(build,{type:"learn",id:k}).ok,learn:guard(k=>editCampaign(person.characterId,{type:"learn",id:k},revision))}));
 const options=campaign.equipmentOptions(person.characterId);
 const resetButton=document.createElement("button");resetButton.type="button";resetButton.textContent="育成ポイント再配分";resetButton.disabled=!enabled||P.inspect(build).spent===0;
 resetButton.onclick=guard(async()=>{
  let op={type:"reset"},preview;
  try{preview=campaign.previewEdit(person.characterId,op,revision)}catch(e){if(!e.message.includes("現兵科条件が失効"))throw e;op={type:"reset",returnRoot:true};preview=campaign.previewEdit(person.characterId,op,revision)}
  const n=preview.state,removed=[...t.weapons.filter(k=>!n.weapons.includes(k)),...Object.entries(t.armor).filter(([k,v])=>n.armor[k]!==v).map(([,v])=>v)];
  const names=Object.fromEntries([...options.weapons,...options.armor].map(x=>[x.id,x.name]));
  const changedClass=n.classId!==t.classId,cls=options.classOptions?.find(x=>x.id===n.classId)?.name??n.classId;
  const details=["能力強化・パッシブ習得に使用した "+(preview.freePoints-remaining)+" Pt を返還します。","レベル・経験値・自動成長・習得済みアクティブは維持されます。",changedClass?"兵科条件を失うため "+cls+" に戻ります。":"兵科は維持されます。",removed.length?"解除装備："+removed.map(k=>names[k]??k).join("、"):"装備解除なし。","再配分しますか？"].join("\n");
  if(window.confirm(details))await editCampaign(person.characterId,op,revision);
 });list.append(resetButton);
 const classTitle=document.createElement("h4");classTitle.textContent="兵科・クラスチェンジ";gear.append(classTitle);
 for(const c of options.classOptions??[]){
  const row=document.createElement("p"),b=document.createElement("button");
  const req=c.requirements;row.textContent=c.name+(c.current?"（現在）":c.ok?" ／ MOV "+c.stats.MOV+" ／ 射程 "+c.stats.RNG:" ／ "+c.reason)+(req&&!c.ok&&req.points>0?" ／ 不足能力を満たすには "+req.points+" Pt（残り "+req.available+" Pt）":"")+" ";
  b.textContent=c.current?"現在の兵科":c.ok?"変更":"条件未達";b.disabled=!enabled||c.current||!c.ok;
  b.onclick=guard(async()=>{const details=[c.name+"にクラスチェンジします。",c.removed.length?"解除装備： "+c.removed.join("・"):"装備解除なし",c.refunded?"返還育成Pt： "+c.refunded:"", "これまでの成長・経験値は維持されます。"].filter(Boolean).join("\n");if(window.confirm(details))await editCampaign(person.characterId,{type:"class",id:c.id},revision)});
  row.append(b);gear.append(row)
 }
 const select=(label,choices,value,action)=>{const row=document.createElement("label"),s=document.createElement("select");row.textContent=label+" ";for(const [id,name] of choices){const o=document.createElement("option");o.value=id;o.textContent=name;s.append(o)}s.value=value??"";s.disabled=!enabled;s.onchange=guard(()=>editCampaign(person.characterId,action(s.value),revision));row.append(s);gear.append(row,document.createElement("br"))};
 const ws=[["","なし"],...options.weapons.map(w=>[w.id,w.name+" ATK+"+w.atk+" 射程"+w.range.join("～")+weaponDescription(w.traitId)])];
 if(options.weaponPolicy){
  const p=options.weaponPolicy,standard=options.weapons.find(w=>w.id===p.standardId),current=t.weapons.find(id=>p.secondaryIds.includes(id))??"";
  const note=document.createElement("p");note.textContent="武器1（固定）："+(standard?.name??p.standardId)+" ／ 全副武器は初期解放・購入不要。毎回標準武器で出撃し、戦闘中の持ち替えは保存しない。";gear.append(note);
  const legacy=t.weapons[0]!==p.standardId||t.weapons.some(id=>id!==p.standardId&&!p.secondaryIds.includes(id));
  if(legacy){const msg=document.createElement("p");msg.textContent="旧装備を維持中。副武器を選択すると新方式に変更します。";gear.append(msg);addButton(gear,"標準武器へ変更",!enabled,{type:"weapons",ids:[p.standardId]})}
  select("武器2（副武器）",[["","未選択"],...ws.filter(([id])=>p.secondaryIds.includes(id))],current,value=>({type:"weapons",ids:[p.standardId,...(value?[value]:[])]}));
 }else{
  for(let n=0;n<2;n++)select("武器"+(n+1),ws,t.weapons[n]??"",value=>{const a=[t.weapons[0]??"",t.weapons[1]??""];a[n]=value;return {type:"weapons",ids:[...new Set(a.filter(Boolean))]}});
  if(t.weapons.length)select("使用武器",ws.filter(([id])=>t.weapons.includes(id)),t.activeWeapon,id=>({type:"switch",id}));
 }
 for(const slot of options.slots)select(options.armorPolicy==="personal-kit"?"専用防具一式":(({head:"頭",body:"胴",hands:"手",feet:"足",accessory:"装飾"})[slot]??slot),[...(options.armorPolicy==="personal-kit"?[]:[["","なし"]]),...options.armor.filter(a=>a.slot===slot).map(a=>[a.id,a.name+(a.description?" ｜ "+a.description:"")])],t.armor[slot]??"",id=>({type:"armor",slot,id}));
}
function retainedDeployment(){if(!deployment||game?.snapshot().phase!=="deploy"||!campaignTicket)return null;return {storageKey:campaign.storageKey,campaignId:campaignTicket.campaignId,stageId:game.stage.id,choices:deployment.list(),cell:deployInspectCell,id:deployInspectId,mode:$("deployMode").value,unitOpen:$("deployUnitDetails").open,terrainOpen:$("deployTerrainDetails").open,buildOpen:deployBuildOpen,placeId:$("deployCharacter").value};}
async function editCampaign(id,op,revision=campaign.read().revision){
 const snap=game.snapshot();if(snap.busy||!(snap.phase==="deploy"||campaignResult==="settled"||campaignResult==="already-settled"))throw Error("戦闘中の育成・装備変更は不可");
 const retain=retainedDeployment();checkpointPlayClock(true);const edited=campaign.edit(id,op,revision);if(storySession)playClock.adopt(campaign,edited);if(snap.phase==="deploy"){try{await reset(retain)}catch(e){campaignNotice="育成・装備は保存済み。出撃情報を再読込してください。"+e.message;throw Error(campaignNotice)}}if(!retain)campaignNotice="育成・装備を保存しました";
}
let movieTrack=null;
function movieMusic(m){if(!m){audioOverride="silent";syncAudio();return}if(!movieTrack)movieTrack=new Audio();movieTrack.src=m.src;audio.registerBgm("movie",movieTrack,{volume:m.volume,loop:m.loop,managedVolume:true,preload:"none"});audioOverride="movie";syncAudio()}
const moviePlayer=window.ValdiaMovie.create({baseUrl:new URL("../../",document.baseURI).href,layers:[$("movieA"),$("movieB")],onStatus:t=>$("movieStatus").textContent=t,onMusic:movieMusic});
$("movieSkip").onclick=()=>moviePlayer.skip();
async function playMovie(action){const p=movies?.[action.path];if(!p)throw Error("ムービーデータ未登録: "+action.path);const previousAudio=audioOverride;audioOverride="silent";syncAudio();$("movieOverlay").hidden=false;$("movieStatus").textContent="ムービー読込中";terrainAnimator.toggle(false);$("mapTerrain").pauseAnimations?.();$("movieSkip").hidden=storyScreen==="intro";if($("movieSkip").hidden){$("movieOverlay").tabIndex=-1;$("movieOverlay").focus()}else $("movieSkip").focus();try{const outcome=await moviePlayer.play(p.scenes,{bgm:p.bgm});return outcome==="completed"||outcome==="skipped"}finally{moviePlayer.stop();$("movieOverlay").hidden=true;$("movieSkip").hidden=false;audioOverride=previousAudio;syncAudio();terrainAnimator.toggle($("mapAnimation").checked);if($("mapAnimation").checked&&!document.hidden)$("mapTerrain").unpauseAnimations?.()}}
const adv=window.ValdiaDialogue.create({baseUrl:new URL("../../",document.baseURI).href});
let advPages=[""],advPage=0;const advWriter=adv.createTypewriter($("line"),{onState:syncAdvControls});function syncAdvControls(writing){$("dialoguePageMark").textContent=writing?"…":advPages.length>1?(advPage+1)+"/"+advPages.length+" ▼":"▼";$("next").textContent=writing?"全文表示":advPage+1<advPages.length?"次のページ":lineIndex===project.lines.length-1?"会話終了":"次の台詞"}function updateAdvPage(){advWriter.start(advPages[advPage]??"")}
function dialogueSubject(line,units,target){
 const mode=line.focusMode??(line.focusCharacter?"character":"");
 const alive=units.filter(u=>u.hp>0&&u.cell);
 if(mode==="character"||mode==="unit"){
  if(!line.focusCharacter)return null;
  const matches=alive.filter(u=>(mode==="unit"?u.id:u.characterId)===line.focusCharacter);
  return matches.length===1?matches[0]:null;
 }
 if(mode!=="enemy"&&mode!=="ally")return null;
 const candidates=alive.filter(u=>u.side===mode);
 const others=candidates.filter(u=>u.id!==target?.id);
 if(!others.length||!target?.cell)return others[0]??candidates[0]??null;
 const [x,y]=MapView.center(target.cell);
 let closest=null,best=Infinity;
 for(const u of others){
  const [a,b]=MapView.center(u.cell),distance=(a-x)**2+(b-y)**2;
  if(distance<best){closest=u;best=distance}
 }
 return closest;
}
let dialogueCamera=null;
function restoreDialogueCamera(){
 $("fieldSpeakerRing")?.remove();
 if(!dialogueCamera)return;
 const board=$("board");
 if(mapZoom!==dialogueCamera.zoom){mapZoom=dialogueCamera.zoom;resizeMap()}
 board.scrollLeft=dialogueCamera.x;board.scrollTop=dialogueCamera.y;
 window.scrollTo({top:dialogueCamera.pageY,behavior:"instant"});
 dialogueCamera=null;
}
function focusDialogueLine(line){
 $("fieldSpeakerRing")?.remove();
 if(line.layout!=="battlefield"){restoreDialogueCamera();return}
 const board=$("board");
 if(!board.clientWidth||!board.clientHeight)return;
 if(!dialogueCamera){
  dialogueCamera={zoom:mapZoom,x:board.scrollLeft,y:board.scrollTop,pageY:window.scrollY};
  board.scrollIntoView({block:"center",behavior:"instant"});
 }
 if(!line.focusMode&&!line.focusCharacter)return;
 const subject=dialogueSubject(line,game.snapshot().units,dialogueTargets.get(game));
 if(!subject)return;
 if(line.focusZoom&&line.focusZoom!==mapZoom){mapZoom=line.focusZoom;resizeMap()}
 const cell=subject.cell,canvas=$("canvas"),point=MapView.center(cell);
 centerCamera(cell);
 const ring=document.createElement("div");
 ring.id="fieldSpeakerRing";ring.setAttribute("aria-hidden","true");
 ring.style.left=100*point[0]/canvas.width+"%";
 ring.style.top=100*point[1]/canvas.height+"%";
 if(line.focusAlert){
  const mark=document.createElement("span");mark.className="field-alert";mark.textContent="!";
  ring.append(mark);
 }
 $("mapSurface").append(ring);
 // Keep the unit above the bottom dialogue, especially on landscape phones.
 const bounds=board.getBoundingClientRect(),panelTop=$("dialogue").getBoundingClientRect().top;
 const y=ring.getBoundingClientRect().bottom;
 if(panelTop>0&&y>panelTop-8){
  const shift=Math.min(y-panelTop+8,Math.max(0,bounds.top+board.clientHeight/2-72));
  window.scrollBy({top:shift,behavior:"instant"});
 }
 if(line.focusAlert&&ring.firstChild.getBoundingClientRect().top<Math.max(0,board.getBoundingClientRect().top)){
  ring.firstChild.style.bottom="0";
 }
}
function show(){advWriter.cancel();const l=project.lines[lineIndex];adv.renderLine(l,{background:$("dialogueBg"),actors:{left:$("dialogueLeft"),center:$("dialogueCenter"),right:$("dialogueRight")},speaker:$("speaker"),text:$("line")},id=>adv.assetSrc(project,id));focusDialogueLine(l);$("dialoguePrev").disabled=false;$("position").textContent=(lineIndex+1)+"/"+project.lines.length;advPages=adv.textPages(l.text,$("line"));advPage=0;updateAdvPage()}
function dialogue(action){project=dialogues?dialogues[action.path]:trialProject;if(!project)throw Error("会話データ未登録: "+action?.path);adv.validate(project);if(resolveLine)throw Error("会話再生中");return new Promise(resolve=>{resolveLine=resolve;lineIndex=0;if(storySession){audioOverride="story";syncAudio()}$("dialogue").hidden=false;show();$("next").focus()})}
let closeDialogueLog=null;$("dialoguePrev").onclick=()=>{if(!resolveLine||closeDialogueLog)return;advWriter.pause();closeDialogueLog=window.ValdiaMovie.openBacklog($("dialogue"),window.ValdiaMovie.dialogueHistory(project.lines,lineIndex),()=>{closeDialogueLog=null;advWriter.resume()})};
$("next").onclick=()=>{if(!resolveLine||closeDialogueLog)return;if(advWriter.finish())return;if(advPage+1<advPages.length){advPage++;updateAdvPage();return}if(lineIndex<project.lines.length-1){lineIndex++;show();return}const r=resolveLine;resolveLine=null;advWriter.cancel();restoreDialogueCamera();$("dialogue").hidden=true;for(const id of ["dialogueBg","dialogueLeft","dialogueCenter","dialogueRight"]){$(id).hidden=true;$(id).removeAttribute("src")}audioOverride=null;syncAudio();r(true)};
$("storyDialogueStage").onclick=e=>{if(!e.target.closest(".dialogtext")||!window.getSelection()?.toString())$("next").click()};
const reactionNames={counter:"反撃",defend:"防御",evade:"回避"};
function weaponDescription(id){return id&&id!=="standard"?" ／ "+window.ValdiaCombat.describeWeapon(id):""}
function fatigueNote(p){const extra=(p.extraFatigue?.onHit??0)+(p.weaponFatigueOnHit??0),notes=[];if(p.extraFatigue?.veteranOnHit)notes.push("百戦錬磨：追加疲労1軽減");if(extra>0)notes.push("命中時追加疲労 STA −"+Math.round(extra*100)/100);if(p.extraFatigue?.onMiss)notes.push("ミス時 STA −"+p.extraFatigue.onMiss);return notes.length?" ／ "+notes.join("・"):""}
function zocNote(p){const e=p.encirclement;return e?.damagePercent?" ／ 包囲"+e.count+"人：命中+"+e.hit+"pt・基本威力+"+e.damagePercent+"%":""}
function preemptNote(p){return p.preemptiveChance?"\n先制反撃 "+Math.round(p.preemptiveChance*100)+"% ／ 主攻撃中断 "+Math.round(p.interruptedChance*100)+"%":""}
function followNote(p){return p.followUp?"\n追撃："+(p.followUpSide==="attacker"?"攻撃側":"防御側")+" "+p.followUp.damage+"ダメージ（両者生存時・AGI 1.5倍以上）":""}
function describe(p){const fatigue=p.attackerSta?"\nSTA 攻撃側 "+p.attackerSta.current+"/"+p.attackerSta.max+"（命中 −"+p.attackerFatigue+"pt）／ 防御側 "+p.defenderSta.current+"/"+p.defenderSta.max+"（回避 −"+p.defenderFatigue+"pt）":"",critical=s=>s.criticalRate!==undefined?" ／ 必殺 "+s.criticalRate+"%（"+s.criticalDamage+"）":"";return "対応："+(reactionNames[p.response]??"通常")+"\n通常ダメージ "+p.damage+" ／ 命中 "+Math.round(p.hitChance*100)+"%"+(p.guaranteedHit?"（必中）":"")+critical(p)+(p.counter?"\n反撃 "+p.counter.damage+" ／ 命中 "+Math.round(p.counter.hitChance*100)+"%"+critical(p.counter) :"\n反撃なし")+fatigue+(p.terrainDefensePercent!==undefined?"\n地形：攻撃側命中 "+(p.terrainHit??0)+"pt／防御側回避 "+(p.terrainAvoid??0)+"pt・DEF "+(1+p.terrainDefensePercent/100).toFixed(2)+"倍"+(p.terrainDefense?"（旧固定 "+p.terrainDefense+"）":""):"")+(p.ignoreDefPercent?" ／ DEF無視 "+p.ignoreDefPercent+"%":"")+(p.guardFatiguePenalty?" ／ 防御疲労 −"+p.guardFatiguePenalty+"pt":"")+(p.armorBreakOnHit?" ／ 命中時DEF −"+p.armorBreakOnHit+"%":"")+zocNote(p)+preemptNote(p)+followNote(p)+fatigueNote(p)+(p.passiveEffects?.length?"\n発動パッシブ："+p.passiveEffects.map(e=>e.name).join("・"):"")+(p.counter?.passiveEffects?.length?"\n反撃パッシブ："+p.counter.passiveEffects.map(e=>e.name).join("・"):"")}
function selectedSkills(){return $("attackSkill").value?[$("attackSkill").value]:[]}
function selectedMoveSkills(){return $("moveSkill").value?[$("moveSkill").value]:[]}
function optionsFor(id,items){const select=$(id),old=select.value,options=[["","通常"],...items.map(s=>[s.id,s.name+((s.sourceSkillId??s.id)==="power_strike"?"（1.3倍・最低＋"+s.effects[0].value+"）":(s.sourceSkillId??s.id)==="cavalry_charge"?"（"+(Math.min(18,14+Math.max(0,(game.snapshot().units.find(u=>u.id===selected)?.movedSteps??3)-3))/10).toFixed(1)+"倍・最低＋"+s.effects[0].value+"）":"")+"（SP "+s.spCost+"）"])];if(select.options.length!==options.length||options.some(([v,n],i)=>select.options[i]?.value!==v||select.options[i]?.textContent!==n))select.replaceChildren(...options.map(([v,n])=>{const o=document.createElement("option");o.value=v;o.textContent=n;return o}));select.value=[...select.options].some(o=>o.value===old)?old:""}
function updateWeaponOptions(s){
 const u=s.units.find(u=>u.id===selected),choices=selected?game.weaponOptions(selected):[],select=$("battleWeapon");
 $("weaponControls").hidden=!common||!u||u.side!=="ally"||s.phase!=="ally"||!u.weaponProfiles?.length;
 const all=choices.length?choices:u?.weaponProfiles??[],ids=all.map(w=>w.id);
 if(Array.from(select.options).map(o=>o.value).join()!==ids.join())select.replaceChildren(...all.map(w=>{const o=document.createElement("option");o.value=w.id;o.textContent=w.name;return o}));
 select.value=u?.weaponId??"";select.disabled=choices.length<2;
 $("weaponText").textContent=u?"ATK "+u.atk+" ／ 射程 "+u.minRange+"–"+u.range+" ／ 命中補正 "+(u.hitPt??0)+"pt ／ 会心補正 "+(u.criticalPt??0)+"pt"+weaponDescription(u.weaponTrait)+" ／ 攻撃STA消費 "+window.ValdiaCombat.stamina.cost(u)+(!choices.length?"（持ち替え不可）":""):"";
}
function updateTauntOptions(s){
 const list=selected?game.tauntOptions(selected):[],sel=$("tauntTarget"),old=sel.value,key=p=>JSON.stringify([p.actorId,p.targetId]);
 $("tauntControls").hidden=!common||!list.length;
 const opts=[["","挑発する敵を選択"],...list.map(p=>[key(p),p.targetName+"（成功率 "+p.chance+"%）"])];
 if([...sel.options].map(o=>o.value+"|"+o.textContent).join("\n")!==opts.map(x=>x.join("|")).join("\n"))sel.replaceChildren(...opts.map(([v,n])=>{const o=document.createElement("option");o.value=v;o.textContent=n;return o}));
 sel.value=list.some(p=>key(p)===old)?old:"";const p=list.find(p=>key(p)===sel.value);
 $("tauntConfirm").disabled=!p;$("tauntText").textContent=p?"SP "+p.cost+" ／ 成功率 "+p.chance+"% ／ 次の敵ターンのみ（現在士気・練度）":"対象を選択";
}
function updateRecoveryOptions(s){
 const list=selected?game.recoveryOptions(selected):[],select=$("recoveryChoice"),old=select.value,key=p=>JSON.stringify([p.actorId,p.kind,p.id,p.targetId]);
 $("recoveryControls").hidden=!common||s.phase!=="ally"||!selected||s.busy||!!s.fault;
 if($("recoveryControls").hidden){select.replaceChildren();$("recoveryConfirm").disabled=true;return}
 const options=[["","回復行動を選択"],...list.map(p=>[key(p),p.name+" → "+p.targetName+"（HP +"+p.amount+(p.kind==="skill"?" / SP "+p.cost:" / 残"+p.remaining)+"）"])];
 if(Array.from(select.options).map(o=>o.value+"|"+o.textContent).join("\n")!==options.map(x=>x.join("|")).join("\n"))select.replaceChildren(...options.map(([v,n])=>{const o=document.createElement("option");o.value=v;o.textContent=n;return o}));
 select.value=list.some(p=>key(p)===old)?old:"";
 const p=list.find(p=>key(p)===select.value);
 const stock=s.units.find(u=>u.id===selected)?.items??{};$("recoveryText").textContent="個人所持：傷薬 "+(stock.medicine??0)+" ／ 蘇生キット "+(stock.revive_kit??0)+(p?" ／ HP "+p.before+" → "+p.after:" ／ 回復可能な対象のみ表示");
 $("recoveryConfirm").disabled=!p
}
function updateFatigueOptions(s){
 const list=selected?game.fatigueSkills(selected):[];$("fatigueControls").hidden=!list.length;
 const set=(el,items)=>{const old=el.value;el.replaceChildren();for(const [value,label] of items){const o=document.createElement("option");o.value=value;o.textContent=label;el.append(o)}el.value=items.some(x=>x[0]===old)?old:""};
 set($("fatigueSkill"),[["","選択"],...list.map(x=>[x.id,x.name+"（SP "+x.spCost+"）"])]);
 const id=$("fatigueSkill").value,anchors=id?game.fatigueAnchors(selected,id):[];set($("fatigueTarget"),[["","対象地点を選択"],...anchors.map(k=>{const p=game.fatiguePreview(selected,id,k);return [k,k+"："+p.targets.map(t=>t.name).join("・")]})]);
 const k=$("fatigueTarget").value,p=k&&id?game.fatiguePreview(selected,id,k):null;
 $("fatigueText").textContent=p?p.targets.map(t=>t.name+" STA "+t.before+" → "+t.after+(t.prevented?"（百戦錬磨）":"")).join("\n"):"";$("fatigueConfirm").disabled=!p||s.busy;
}
function updateSkillOptions(s){const show=common&&s.phase==="ally"&&!s.busy&&!!selected&&!game.cantoRemaining(selected);$("skillControls").hidden=!show;optionsFor("attackSkill",show?game.attackSkills(selected):[]);optionsFor("moveSkill",show?game.moveSkills(selected):[]);const list=show?game.areaSkills(selected):[];optionsFor("areaSkill",list);$("areaLabel").hidden=!list.length;if(!list.length||!$("areaSkill").value)pendingArea=null}
function refreshArea(){if(!pendingArea)return;$("forecastVisual").hidden=true;$("forecastDetails").open=true;const p=game.areaPrediction(selected,$("areaSkill").value,pendingArea,offenseSelection());fillSelect("orderChoice",supportLabels(p.orders),p.selection.order);fillSelect("coverChoice",p.covers.map(o=>[o.choiceId,o.unitName+" → "+o.targetName+" ["+o.targetId+"]（SP "+o.cost+"）"]),p.selection.cover);$("predictionText").textContent=p.name+"／SP "+p.cost+"（1回）／範囲攻撃は守護不可\n"+(p.targets.length?p.targets.map(t=>t.name+" ["+t.id+"]"+(t.defense?"（敵の防御指揮："+t.defense.unitName+"）":"")+" STA "+t.prediction.defenderSta.current+"/"+t.prediction.defenderSta.max+"：通常 "+t.prediction.damage+"／命中 "+Math.round(t.prediction.hitChance*100)+"%"+(t.prediction.counter?"／生存時反撃 "+t.prediction.counter.damage:"／反撃なし")+zocNote(t.prediction)+fatigueNote(t.prediction)+preemptNote(t.prediction)).join("\n"):"対象なし")+(p.coverPrediction?"\n援護："+p.cover.targetName+" ["+p.cover.targetId+"] 通常 "+p.coverPrediction.damage+"／命中 "+Math.round(p.coverPrediction.hitChance*100)+"%（全初撃・反撃後、条件成立時のみSP消費。追加疲労等で変動あり）":"")+(miss?"\n※全対象ミス試験中":"")}
function fillSelect(id,items,value="",empty=true){const el=$(id);el.replaceChildren();for(const [v,n] of [...(empty?[["","使用しない"]]:[]),...items]){const o=document.createElement("option");o.value=v;o.textContent=n;el.append(o)}if([...el.options].some(o=>o.value===value))el.value=value;return el.value}
const supportLabels=list=>list.map(o=>[o.id,o.unitName+"（SP "+o.cost+"）"]);
function clearOffense(){$("orderChoice").value=$("coverChoice").value=""}
function offenseSelection(){return {order:$("orderChoice").value,cover:$("coverChoice").value}}
function opponentSupportNote(p){return [p.guard&&p.actual?.side==="enemy"?"敵の守護："+p.actual.name:"",p.defense&&p.actual?.side==="enemy"?"敵の防御指揮："+p.defense.unitName:"",p.order&&p.view?.side==="enemy"?"敵の攻撃指揮："+p.order.unitName:""].filter(Boolean).map(v=>"\n"+v).join("")}
function refreshPrediction(){if(!pendingTarget)return;const base=game.prediction(selected,pendingTarget,selectedSkills());if(!base){pendingTarget=null;clearOffense();status("選んだスキルでは射程外");return}let p=base,extra="",view=null; if(common){const v=game.battlePreview(selected,pendingTarget,selectedSkills(),offenseSelection());fillSelect("orderChoice",supportLabels(v.orders),v.selection.order);fillSelect("coverChoice",supportLabels(v.covers),v.selection.cover);p=v.prediction;view=v;extra=opponentSupportNote(v);if(v.coverPrediction)extra+="\n援護：通常 "+v.coverPrediction.damage+"／命中 "+Math.round(v.coverPrediction.hitChance*100)+"%（主攻撃・反撃後に双方生存時のみSP消費。追加疲労等で変動あり）"}const units=game.snapshot().units;forecastVisual("forecastVisual",view?.view??units.find(u=>u.id===selected),view?.actual??units.find(u=>u.id===pendingTarget),p,{miss,note:opponentSupportNote(view??{}).trim()+(view?.coverPrediction?"／援護 "+view.coverPrediction.damage+"（条件付き）":"")});$("forecastDetails").open=$("forecastVisual").hidden;$("predictionText").textContent=describe(p)+extra+(miss?"\n※初撃ミスを指定中":"")}
function chooseSupport(info){return new Promise(resolve=>{
 const box=$("supportButtons");box.replaceChildren();$("supportTitle").textContent=({attack_order:"攻撃指揮",bodyguard:"守護",defense_order:"防御指揮",cover_shot:"援護射撃"})[info.type];$("supportText").textContent=info.actor.name+" → "+info.target.name+" ／ 支援を選択";
 const ticket=openCombatChoice("support",info.actor,info.target);
 const add=(label,id)=>{const b=document.createElement("button");b.textContent=label;b.onclick=()=>{if(!closeCombatChoice(ticket))return;box.replaceChildren();resolve(id)};box.append(b)};
 for(const o of info.options)add(o.unitName+"："+o.skillName+"（SP "+o.cost+"）"+(info.type==="cover_shot"?" → "+o.targetName:""),o.choiceId);add("使用しない",null);keepMapFrameVisible()
})}
function chooseDefense(info){return new Promise(resolve=>{
 const panel=$("defensePanel");$("reactionButtons").replaceChildren();panel.hidden=false;
 let p=null,ticket=null;
 function update(guardChanged=false,clear=false){
  const sel=clear?{}:{guard:$("guardChoice").value,defense:guardChanged?"":$("defenseChoice").value};
  const response=guardChanged||clear?null:$("responseChoice").value,ids=guardChanged||clear||!$("reactionSkill").value?[]:[$("reactionSkill").value];
  p=info.preview(sel,response,ids);fillSelect("guardChoice",supportLabels(p.guards),p.selection.guard);fillSelect("defenseChoice",supportLabels(p.defenses),p.selection.defense);fillSelect("responseChoice",p.options.map(k=>[k,reactionNames[k]]),p.response,false);fillSelect("reactionSkill",p.reactionChoices.map(k=>[k.id,k.name+"（SP "+k.spCost+"）"]),p.reactionIds[0]??"");
  for(const [id,list] of [["guardChoice",p.guards],["defenseChoice",p.defenses],["reactionSkill",p.reactionChoices]])$(id).closest("label").hidden=!list.length;
  $("reactionText").textContent=info.attacker.name+" → "+p.actual.name+(p.guard?"（守護・元対象："+info.original.name+"）":"");
  forecastVisual("defenseForecastVisual",p.view??info.attacker,p.actual,p.prediction);$("defenseForecast").textContent="被攻撃者SP（守護反映後） "+p.actual.sp+"\n"+describe(p.prediction)+opponentSupportNote(p);
  if(ticket)updateCombatChoice(ticket,info.attacker,p.actual)
 }
 update(false,true);ticket=openCombatChoice("reaction",info.attacker,p.actual);
 $("guardChoice").onchange=()=>update(true);$("defenseChoice").onchange=()=>update();$("responseChoice").onchange=()=>{$("reactionSkill").value="";update()};$("reactionSkill").onchange=()=>update();$("defenseClear").onclick=()=>update(false,true);
 $("defenseConfirm").onclick=()=>{if(panel.hidden||!closeCombatChoice(ticket))return;panel.hidden=true;resolve({selection:p.selection,response:p.response,reactionIds:p.reactionIds})};
})}
function chooseResponse(info){return new Promise(resolve=>{
 const box=$("reactionButtons");box.replaceChildren();$("defensePanel").hidden=true;$("reactionText").textContent=info.attacker.name+" → "+info.defender.name;
 const ticket=openCombatChoice("reaction",info.attacker,info.defender);
 for(const k of info.options){for(const variant of [{prediction:info.predictions[k]},...(info.variants?.[k]??[])]){const p=variant.prediction,b=document.createElement("button");b.textContent=reactionNames[k]+(variant.id?"＋"+variant.name+"（SP "+variant.spCost+"）":"")+"：被ダメージ "+p.damage+"／命中 "+Math.round(p.hitChance*100)+"%"+(p.counter?"／反撃 "+p.counter.damage:"")+(p.followUp?"／"+(p.followUpSide==="attacker"?"敵":"自身")+"追撃":"");b.onclick=()=>{if(!closeCombatChoice(ticket))return;box.replaceChildren();resolve(variant.id?{response:k,skills:[variant.id]}:k)};box.append(b)}}
 keepMapFrameVisible()
})}
async function reset(retain=null){if(loading||pendingMove||committing||cameraBusy)return;actionOpen=systemOpen=attackMode=infoOpen=false;clearMoveSkills();clearMoveAttack();loading=true;inspectedEnemy=null;try{if($("source").value==="authored"){await openAuthored(retain);return}deployment=dialogues=movies=null;chapterScenes=null;chapterSceneOwner=null;let input=I.sample(rules,$("mode").value),spawn=null,nextPartner="partner";if(["shared","campaign"].includes($("source").value)){status("育成共有版を読み込み中");$("source").disabled=$("reset").disabled=$("mode").disabled=true;loader??=await import("./shared-character-loader.js?v=20261218-starter-passives");const version=$("trialDesignVersion").value;if(shared?.entry.id!==version)shared=await loader.loadShared(version);const x=loader.sampleFromShared(shared,rules,$("mode").value,Number($("trialLevel").value),$("trialPartner").value);input=x.input;spawn=x.spawn;nextPartner=x.partner;
 if($("source").value==="campaign"){
  campaign=window.ValdiaCampaignTrial.create({bridge:x.bridge,storage:campaignStorage,slot:shared.entry.id==="initial-five-v1"?"integration-preview":shared.entry.id==="initial-five-v2"?"integration-preview-v2":"integration-preview-"+shared.entry.id});
  if(!campaign.read())campaign.initialize({campaignId:"integration-trial",levels:Object.fromEntries(Object.entries(x.bridge.characters).filter(([,c])=>c.faction==="ally").map(([id])=>[id,id==="mira"?5:3]))});
  const savedPlan=campaign.prepare(input.stage,rules,["mira",nextPartner]);input=savedPlan.input;spawn=savedPlan.spawn;campaignTicket=savedPlan.ticket;campaignResult=null;campaignNotice="";$("combatMode").value="common";
 }else{campaign=campaignTicket=campaignResult=null}
 }else{campaign=campaignTicket=campaignResult=null}let areaDefinitions={};if($("source").value==="area"){const [sweep,volley]=window.ValdiaAreaBattle.candidates();areaDefinitions={leader:[sweep],partner:[volley]};input.stage.placements.find(p=>p.id==="a2").cell="4,1";input.stage.placements.find(p=>p.id==="b1").cell="4,3";$("combatMode").value="common"}if(["area","support"].includes($("source").value)){input.characters.supportBow={name:"試験弓兵",faction:"ally",movementClass:"infantry",terrainClassId:"archer",hp:30,move:3,range:3,atk:12,def:3,dex:8,agi:5};input.characters.supportTactician={name:"試験戦術兵",faction:"ally",movementClass:"infantry",terrainClassId:"tactician",hp:30,move:3,range:1,atk:8,def:3,dex:7,agi:5};input.stage.placements.push({id:"support-bow",characterId:"supportBow",cell:"6,2",side:"ally",level:1,movementClass:"infantry",group:null},{id:"support-tactician",characterId:"supportTactician",cell:"7,2",side:"ally",level:5,movementClass:"infantry",group:null});input.availableIds.push("supportBow","supportTactician");input.stage.deployment.min=4;input.stage.deployment.max=4;input.stage.deployment.required.push("supportBow","supportTactician");$("combatMode").value="common"}let passiveLoadouts={};if(["passive","fatigue","canto","tactics","armor"].includes($("source").value)){const P=window.ValdiaPassives,build=(cls,ids)=>{let s=P.initial(cls,30);for(const id of ids){const v=P.change(s,{type:"learn",id});if(!v.ok)throw Error(v.error);s=v.state}return s};passiveLoadouts={leader:build("mobile-infantry",["precision","precision_2","precision_3","vital","vital_2","vital_3","focus","discipline","fleet","grit"]),partner:build("heavy-armor",["evade_1","evade_2","evade_3","ironwall","self_heal","natural_heal","defensive_formation","duel"]),soldier:build("mobile-infantry",["grit"])};if($("source").value==="fatigue"){passiveLoadouts={leader:build("mobile-infantry",["endurance_1","endurance_2","endurance_3","intimidation","fatigue_exploit","battle_morale"]),partner:build("heavy-armor",["composure_1","composure_2","composure_3","stamina_recovery_1","stamina_recovery_2","rest_mastery","leadership"]),soldier:build("mobile-infantry",["intimidation"])} };if($("source").value==="canto"){passiveLoadouts={leader:build("mobile-infantry",["fleet","canto","terrain_mastery"]),partner:build("heavy-armor",["preemptive_counter","counter_mastery"]),soldier:build("mobile-infantry",["preemptive_counter"])};input.characters.leader.move=5}if($("source").value==="tactics"){input.characters.partner.name="試験戦術兵";input.characters.partner.movementClass="infantry";passiveLoadouts={leader:build("mobile-infantry",["veteran"]),partner:build("tactician",["psychological_warfare"]),soldier:build("mobile-infantry",["veteran","intimidation"])}}if($("source").value==="armor"){input.characters.leader.trialArmorSkills=["armor_piercing","armor_break","guard_break","heavy_blow"];input.characters.soldier.def=10;input.characters.soldier.hp=35;input.characters.soldier.movementClass="heavy";input.stage.placements.filter(p=>p.characterId==="soldier").forEach(p=>p.movementClass="heavy");passiveLoadouts={leader:build("mobile-infantry",["penetration_1","penetration_2","penetration_3","armor_slayer","defense_insight"]),soldier:build("heavy-armor",["ironwall"])} }input.stage.placements.filter(p=>p.characterId==="leader"||p.characterId==="soldier").forEach(p=>p.level=30);input.levels.partner=30;$("combatMode").value="common"}const nextCommon=$("combatMode").value==="common";const next=I.create(input,{onTurnBanner:showTurn,onExperienceGain:presentExperience,areaFactory:window.ValdiaAreaBattle,areaGeometry:window.ValdiaSkillArea,areaDefinitions,supportFactory:window.ValdiaSupport,chooseSupport:null,chooseDefense:nextCommon?chooseDefense:null,dialogue,onConfirmedStrike:playConfirmedStrike,onConfirmedExchange:playConfirmedStrike,onUnitMove:presentNpcMove,onChange:draw,spawn,combatFactory:nextCommon?window.ValdiaCombat:null,chooseResponse:nextCommon?chooseResponse:null,skillFactory:nextCommon?window.ValdiaStageSkills:null,skillCatalog,passiveFactory:window.ValdiaPassives,passiveLoadouts,zocEnabled:nextCommon,trialTaunt:["support","tactics"].includes($("source").value)});common=nextCommon;partner=nextPartner;chosen=selected=pendingTarget=pendingArea=null;clearOffense();miss=false;game=next;status($("source").value==="shared"?"共有育成版：ミラLv"+$("trialLevel").value+"・同行者Lv"+(nextPartner==="felix"?5:3)+"・仮敵（試験値）":"操作できます")}finally{loading=false;draw()}}
function guard(fn,allowPending=false){return async(...a)=>{if(loading||committing||cameraBusy||unitMotion||pendingMove&&!allowPending)return;try{await fn(...a);draw()}catch(e){status(e.message);draw()}}}
function canImportAuthored(s){return !s||!s.busy&&(!campaign||s.phase==="deploy"||s.phase==="ended"&&(["defeat","victory"].includes(s.result)&&!!campaignResult))}
async function openAuthored(retain=null,{resume=false}={}){
 if(!authored)throw Error("制作ステージを先に読み込んでください");
 await terrainAssetsReady;const {stage,rules:rawRules,bridge,levels,story=null,slot=null}=authored,host=window.ValdiaChapterHost,rr=bridgeRules(rawRules);
 const nextCampaign=window.ValdiaCampaignTrial.create({bridge,storage:campaignStorage,slot:story?slot:"authored-"+bridge.designVersion,story});
 const saved=nextCampaign.read(),currentLevels=saved?Object.fromEntries(Object.entries(saved.roster).map(([k,v])=>[k,v.state.lv])):levels;
 if(story){const expected=story.stageIds[saved?.completed.length??0];if(expected!==stage.id)throw Error(expected?"スロット"+slot+"の次の章："+expected:"この章順の全ステージをクリア済みです");}
 if(saved?.completed.some(x=>x.stageId===stage.id))throw Error("この制作ステージは精算済みです。次のステージを読み込んでください");
 const prepared=await host.prepare({stage,rules:rr,bridge,levels:currentLevels,factionTrial:!!stage.factionConfig,chapterScenes:story?.stageScenes?.[stage.id]??null,readJson:async path=>{const r=await fetch("../../"+path,{cache:"no-store"});if(!r.ok)throw Error("演出データ取得失敗: "+path);return r.json()}});
 const live=nextCampaign.read();
 if(JSON.stringify(live)!==JSON.stringify(saved))throw Error("ステージ読込中に保存が変更されました。もう一度読み込んでください");
 if(!saved)nextCampaign.initialize({campaignId:story?"story-"+crypto.randomUUID():"authored-"+bridge.designVersion,levels});
 const plan=nextCampaign.prepare(prepared.input.stage,rr,resume?null:Object.keys(currentLevels),{resume}),nextDeployment=host.deployment(plan.input,{factionTrial:!!stage.factionConfig});
 const keep=!resume&&retain&&retain.storageKey===nextCampaign.storageKey&&retain.campaignId===plan.ticket.campaignId&&retain.stageId===stage.id;
 const fromSave=!resume&&!keep&&saved?.deployment?.stageId===stage.id;
 const restored=keep?nextDeployment.restore(retain.choices):fromSave?nextDeployment.restore(saved.deployment.choices):null;
 const sceneOwner=story?nextCampaign.storageKey+":"+plan.ticket.campaignId+":"+stage.id:null;
 const nextScenes=sceneOwner&&chapterSceneOwner===sceneOwner&&game?.snapshot().phase==="deploy"?chapterScenes:story?host.createChapterScenes(prepared,{dialogue,movie:playMovie}):null;
 const next=I.create(plan.input,{onTurnBanner:showTurn,onExperienceGain:presentExperience,developmentTest,factionTrial:!!stage.factionConfig,spawn:plan.spawn,fieldGrowth:bridge.fieldGrowth,onFieldLevelUp:presentFieldLevel,combatFactory:window.ValdiaCombat,skillFactory:window.ValdiaStageSkills,skillCatalog,passiveFactory:window.ValdiaPassives,areaFactory:window.ValdiaAreaBattle,areaGeometry:window.ValdiaSkillArea,supportFactory:window.ValdiaSupport,chooseDefense:info=>{if(!devFast)return chooseDefense(info);const p=info.preview();return {selection:p.selection,response:p.response,reactionIds:p.reactionIds??[]}},chooseResponse:info=>devFast?info.defaultResponse:chooseResponse(info),dialogue:action=>devSkipBattleDialogue?true:dialogue(action),movie:playMovie,onConfirmedStrike:event=>devFast?rememberDialogueTarget(event):playConfirmedStrike(event),onConfirmedExchange:event=>devFast?rememberDialogueTarget(event):playConfirmedStrike(event),onUnitMove:event=>devFast?undefined:presentNpcMove(event),onChange:()=>{if(game===next)draw()},zocEnabled:true});
 if(resume){await next.restore(plan.checkpoint);if(JSON.stringify(nextCampaign.read())!==JSON.stringify(saved))throw Error("戦闘復元中に保存が変更されました");}
 const nextInspection=resume?null:createDeploymentInspection(plan.input,plan.spawn,window.ValdiaPassives,window.ValdiaCombat);
 if(storySession&&story)playClock.bind(nextCampaign,nextCampaign.read());campaign=nextCampaign;campaignTicket=plan.ticket;campaignResult=null;campaignNotice="";deployment=nextDeployment;dialogues=prepared.dialogues;movies=prepared.movies;chapterScenes=nextScenes;chapterSceneOwner=sceneOwner;
 common=true;game=next;deployInspection=nextInspection;deployInspectOwner=game;deployInspectCell=deployInspectId=null;deployBuildOpen=false;$("deployMode").value=nextDeployment.allowed.length?"place":"inspect";if(!keep)$("deployCharacter").value="";deployRosterSignature="";$("deployUnitDetails").open=$("deployTerrainDetails").open=false;
 if(keep){deployInspectCell=retain.cell;deployInspectId=retain.id;deployBuildOpen=retain.buildOpen;$("deployMode").value=retain.mode;$("deployUnitDetails").open=retain.unitOpen;$("deployTerrainDetails").open=retain.terrainOpen;const sel=$("deployCharacter");if(nextDeployment.allowed.includes(retain.placeId))sel.value=retain.placeId;campaignNotice="育成・装備を保存しました。出撃配置 "+restored.choices.length+"人を保持。"+(restored.rejected.length?"\n再配置が必要："+restored.rejected.map(x=>(game.characters[x.characterId]?.name??x.characterId)+"（"+x.reason+"）").join("、"):"");}actionOpen=systemOpen=attackMode=infoOpen=false;clearMoveSkills();clearMoveAttack();chosen=selected=pendingTarget=pendingArea=null;clearOffense();miss=false;$("combatMode").value="common";
 if(fromSave)campaignNotice="保存した出撃配置 "+restored.choices.length+"人を復元。"+(restored.rejected.length?" 再配置が必要："+restored.rejected.map(x=>(game.characters[x.characterId]?.name??x.characterId)+"（"+x.reason+"）").join("、"):"");
 closeDeploySystem();status(keep||fromSave?campaignNotice:"制作データ接続："+stage.title+"（正式UI採用前）");
}
async function openDraftPlaytest(){
 const panel=$("draftPlaytestStatus"),base=new URL("../../",location.href);loading=true;
 try{
  const snapshot=await window.ValdiaDraftPlaytest.readTest(draftTestToken),stage=snapshot.stage;
  $("draftPlaytestBack").href=window.ValdiaDraftPlaytest.returnUrl(snapshot,base);
  await terrainAssetsReady;if(!terrainTiles)throw Error("共有素材索引を取得できません");
  for(const t of snapshot.tiles){if(!t?.id||!["ground","decal","object"].includes(t.kind)||!t.image)throw Error("試験素材形式不正");draftLocalTiles.set(t.id,t);terrainTiles.set(t.id,t)}
  const used=new Set([...Object.values(stage.map.cells),...stage.map.objects.map(o=>o.id)].filter(Boolean));
  for(const id of used){const t=terrainTiles.get(id);if(!t)throw Error("未登録素材："+id+"。マップエディタから直接テストするか素材を登録してください");for(const part of t.compositeParts??[])if(part?.id)used.add(part.id)}
  const warnings=snapshot.tiles.map(t=>t.draftVisualWarning).filter(Boolean);const probe=new Audio();for(const f of window.ValdiaStage.turnFactions(stage)){try{const record=await window.ValdiaDraftPlaytest.readMusic(stage.id,f.id);if(!record)continue;if(!probe.canPlayType(record.blob.type)){warnings.push(f.name+"：この端末では非対応の音声形式");continue}draftTracks.set(f.id,{scene:"local-test-bgm-"+draftTracks.size,name:record.name,url:URL.createObjectURL(record.blob)})}catch(e){warnings.push(f.name+"：端末曲取得失敗・既定曲")}}
  loader??=await import("./shared-character-loader.js?v=20261218-starter-passives");const version=await loader.loadShared(stage.designVersion),bridge=loader.authoredBridge(version);
  const levels=Object.fromEntries(Object.entries(version.entry.design.characters).filter(([,c])=>c.faction==="ally"&&Number.isInteger(c.joinLevel)).map(([k,c])=>[k,c.joinLevel]));
  for(const p of stage.placements.filter(p=>p.side==="ally"))levels[p.characterId]=p.level;
  draftTestStageId=stage.id;authored={stage,rules,bridge,levels,story:null,slot:null};
  await openAuthored();const o=[...$("source").options].find(o=>o.value==="authored");o.disabled=false;$("source").value="authored";$("trialBgmPreview").checked=true;
  $("authoredStatus").textContent="編集中のマップ："+stage.title;
  panel.textContent=stage.title+" ／ "+(stage.map.name||"編集中マップ")+" ／ "+stage.map.cols+"×"+stage.map.rows+" ／ 端末BGM "+draftTracks.size+"曲"+(warnings.length?" ／ "+warnings.join("・"):"");
  $("draftPlaytestBack").textContent="制作画面へ戻る";document.body.classList.remove("draft-test-loading");loading=false;draw()
 }catch(e){panel.textContent="編集中テストを開始できません："+e.message;status(panel.textContent);$("start").disabled=$("reset").disabled=$("source").disabled=true;document.body.classList.add("draft-test-loading")}
 finally{loading=false;document.querySelector("main").inert=false}
}
async function importAuthored(){
 if(!canImportAuthored(game?.snapshot()))throw Error("戦闘中または戦闘結果未精算のため、制作ステージを変更できません");
 const manifestFile=$("storyManifest").files[0],slot=$("storySlot").value,file=$("authoredFile").files[0],rulesFile=$("authoredRules").files[0],levelText=$("authoredLevels").value;if(!file)throw Error("ステージJSONを選択してください");
 const prev=authored,source=$("source").value;loading=true;
 try{
 $("authoredLoad").disabled=$("start").disabled=$("reset").disabled=$("source").disabled=true;
 const story=manifestFile?window.ValdiaCampaignTrial.validateStory(JSON.parse(await manifestFile.text())):null;
 const stage=JSON.parse(await file.text()),rr=rulesFile?JSON.parse(await rulesFile.text()):rules;
 loader??=await import("./shared-character-loader.js?v=20261218-starter-passives");const sharedVersion=await loader.loadShared(stage.designVersion),bridge=loader.authoredBridge(sharedVersion),extra=JSON.parse(levelText||"{}");
 if(!extra||typeof extra!=="object"||Array.isArray(extra))throw Error("初期LvはJSONオブジェクトで指定");
 const levels=Object.fromEntries(Object.entries(sharedVersion.entry.design.characters).filter(([,c])=>c.faction==="ally"&&Number.isInteger(c.joinLevel)).map(([k,c])=>[k,c.joinLevel]));
 Object.assign(levels,extra);for(const p of stage.placements.filter(p=>p.side==="ally"))levels[p.characterId]=p.level;
 authored={stage,rules:rr,bridge,levels,story,slot};
 await openAuthored();const o=[...$("source").options].find(o=>o.value==="authored");o.disabled=false;$("source").value="authored";$("authoredStatus").textContent="読込済み："+stage.title}
 catch(e){authored=prev;$("source").value=source;$("authoredStatus").textContent="読込停止："+e.message;throw e}
 finally{loading=false}
}
function pick(ev){const b=$("canvas"),rect=b.getBoundingClientRect();return MapView.pick(game.map.cols,game.map.rows,(ev.clientX-rect.left)*b.width/rect.width,(ev.clientY-rect.top)*b.height/rect.height)}
try{
 const [rr,dd,ss]=await Promise.all([fetch("../terrain-effects/terrain-draft.json?v=20261217-chapter1",{cache:"no-store"}),fetch("trial-dialogue.json"),fetch("../../tools/character-skills/catalog.json?v=20261218-short-skill")]);if(!rr.ok||!dd.ok||!ss.ok)throw Error("試験データ取得失敗");await terrainAssetsReady;rules=bridgeRules(await rr.json());project=trialProject=await dd.json();skillCatalog=(await ss.json()).skills;
 // Browser form restoration can select authored although its in-memory stage is gone.
 // Boot from the safe trial state; the account save data is read separately from the title slots.
 $("source").value="sample";$("source").disabled=false;await reset();
 $("campaignSettle").onclick=guard(settleBattle);
 $("mapBattleResultNext").onclick=guard(settleBattle);
 $("mapBattleResult").addEventListener("cancel",e=>e.preventDefault());
 $("campaignNext").onclick=guard(storyNext);
 $("storyDeployBack").onclick=guard(()=>{if(storySession&&!storySession.firstDirect&&game.snapshot().phase==="deploy"&&!game.snapshot().busy){closeDeploySystem();deployBuildOpen=false;storyScreen="intermission"}});
 $("deploySystemOpen").onclick=guard(()=>{if(canDeploySystem()){deploySystemOpen=!deploySystemOpen;deploySlotMode=null;$("deploySystemStatus").textContent=""}});
 $("deploySystemClose").onclick=guard(closeDeploySystem);$("deploySave").onclick=guard(()=>showDeploySlots("save"));$("deployLoad").onclick=guard(()=>showDeploySlots("load"));
 const openGuide=()=>{$("playerGuide").open=true;$("playerGuide").scrollIntoView?.({block:"start"})};
 $("guideClose").onclick=()=>{$("playerGuide").open=false};
 $("deployGuide").onclick=guard(()=>{closeDeploySystem();openGuide()});$("mapSystemGuide").onclick=guard(()=>{systemOpen=false;openGuide()});
 $("deployOptions").onclick=guard(()=>{closeDeploySystem();$("playerOptions").open=true;$("playerOptions").scrollIntoView?.({block:"start"})});
 $("deploySystemBack").onclick=guard(()=>{if(storySession?.firstDirect)return;closeDeploySystem();deployBuildOpen=false;storyScreen="intermission"});
 $("deployTitle").onclick=guard(async()=>{if(!canDeploySystem())return;if(!window.confirm("タイトルへ戻りますか？ 未保存の出撃配置は失われます。育成・装備は自動保存済みです。"))return;closeDeploySystem();deployBuildOpen=false;storyScreen="intermission";await exitStory()});
 $("storyNewArt").onclick=guard(()=>{storyMenuMode="new";renderStorySlots();$("storySlots").hidden=false;$("storySlots").scrollIntoView?.({block:"start"})});$("storyLoadArt").onclick=guard(()=>{storyMenuMode="load";renderStorySlots();$("storySlots").hidden=false;$("storySlots").scrollIntoView?.({block:"start"})});$("storyOptionsArt").onclick=()=>{$("playerOptions").open=true;$("playerOptions").scrollIntoView?.({block:"start"})};
  $("storyRead").onclick=guard(readStoryRoute);$("storyExit").onclick=guard(()=>exitStory());$("storyOptions").onclick=()=>{$("playerOptions").open=true;$("playerOptions").scrollIntoView?.({block:"start"})};
 $("campaignCharacter").onchange=guard(()=>{});
 $("campaignRaise").onclick=guard(()=>editCampaign($("campaignCharacter").value,{type:"raise",key:$("campaignStat").value}));
 $("campaignRestore").onclick=guard(async()=>{if(developmentTest)throw Error("開発試験では保存の復元はできません");const s=game.snapshot();if(deployment||s.busy||!(s.phase==="deploy"||s.phase==="ended"&&!!campaignResult))throw Error("出撃前または戦闘精算後のみ復元できます");const file=$("campaignRestoreFile").files[0];if(!file||file.size>2000000)throw Error("2MB以下の保存JSONを選択してください");const target=campaign,expectedCurrent=target.exportJson(),json=await file.text(),p=target.previewImport(json);if(target!==campaign||game.snapshot().busy||game.snapshot().phase!==s.phase)throw Error("画面が変更されました。もう一度選択してください");if(!window.confirm("復元する保存："+p.campaignId+"／精算 "+p.completed+"件／全滅 "+p.playRecord.defeatCount+"回"+(p.playRecord.defeatCountExact?"":"以上")+"\n"+p.roster.map(r=>r.name+" Lv"+r.level+" EXP "+r.experience+" ／ 武器 "+r.weapons.join("・")).join("\n")+"\n現在の保存を上書きします。必要なら先に保存JSONを出力してください。復元しますか？"))return;target.restoreJson(json,{replace:true,expectedCurrent});$("campaignRestoreFile").value="";await reset();campaignNotice="バックアップから復元しました";status(campaignNotice)});
 $("campaignExport").onclick=guard(()=>{if(!campaign)throw Error("保存未選択");checkpointPlayClock(true);downloadSave(campaign.exportJson(),storySession?"valdia-slot-"+storySession.slot+".json":"valdia-campaign-trial.json")});
 $("authoredLoad").onclick=guard(importAuthored);$("deployCharacter").onchange=guard(()=>choosePlacementPerson($("deployCharacter").value));$("deployRemove").onclick=guard(()=>{const id=$("deployCharacter").value;if(deployment?.remove(id)){deployInspectCell=null;status(game.characters[id].name+"の配置を解除しました。")}});$("deployMode").onchange=guard(()=>{if($("deployMode").value==="place")choosePlacementPerson($("deployCharacter").value)});$("deployBuildOpen").onclick=guard(()=>{if(!deployment||game.snapshot().phase!=="deploy")return;deployBuildOpen=true;$("campaignCharacter").value=$("deployInspectPerson").value;draw();$("campaignPanel").scrollIntoView?.({block:"start"})});$("deployBuildClose").onclick=guard(()=>{deployBuildOpen=false;$("mapCommands").scrollIntoView?.({block:"start"})});$("deployRefresh").onclick=guard(()=>reset(retainedDeployment()));$("deployInspectAlly").onclick=guard(()=>{deployInspectId=$("deployInspectPerson").value;deployInspectCell=deployInspection.placements(deployment.list()).find(p=>p.side==="ally"&&p.characterId===deployInspectId)?.cell??null;$("deployUnitDetails").open=true});
 $("reset").onclick=guard(reset);$("mode").onchange=guard(reset);$("source").onchange=guard(reset);$("combatMode").onchange=guard(reset);$("trialLevel").onchange=guard(reset);$("trialPartner").onchange=guard(reset);$("trialDesignVersion").onchange=guard(reset);
 installMapPan();
 window.addEventListener("resize",()=>{if(cameraBusy)finishCamera();resizeMap();if(combatChoice.get())focusCombatChoice(combatChoice.get());positionActionMenu()});
 $("mapAnimation").onchange=()=>{const on=$("mapAnimation").checked;saveDisplayOption("valdia_option_map_animation_v1",on);if(!on)unitMotion?.stop?.();terrainAnimator.toggle(on);if(on&&!document.hidden&&!cameraIdleAt)$("mapTerrain").unpauseAnimations?.();else $("mapTerrain").pauseAnimations?.()};
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&viewportOptimized)scheduleMapViewport();terrainAnimator.refresh();if(document.hidden||!$("mapAnimation").checked||cameraIdleAt)$("mapTerrain").pauseAnimations?.();else $("mapTerrain").unpauseAnimations?.()});
 window.addEventListener("pagehide",()=>terrainAnimator.toggle(false));window.addEventListener("pageshow",()=>terrainAnimator.toggle($("mapAnimation").checked));
 $("mapZoomOut").onclick=()=>changeZoom(mapZoom-.1);$("mapZoomIn").onclick=()=>changeZoom(mapZoom+.1);$("mapZoomReset").onclick=()=>changeZoom(1);$("mapZoomFit").onclick=toggleOverview;
 let zoomFrame=0,sliderTarget=null;
 const mobileZoomSlider=matchMedia("(pointer:coarse), (max-width:760px)");
 function queuePlayerSliderZoom(value){
  const owner=game;
  cancelAnimationFrame(zoomFrame);
  zoomFrame=requestAnimationFrame(()=>{zoomFrame=0;if(owner!==game||cameraBusy||unitMotion){$("mapZoomRange").value=String(Math.round(mapZoom*100));$("mapZoomValue").textContent=Math.round(mapZoom*100)+"%";return}changeZoom(value)})
 }
 function commitPlayerSliderZoom(){if(!sliderTarget)return;const {value,owner}=sliderTarget;sliderTarget=null;if(owner===game)queuePlayerSliderZoom(value);else cancelPlayerSliderZoom()}
 function cancelPlayerSliderZoom(){sliderTarget=null;$("mapZoomRange").value=String(Math.round(mapZoom*100));$("mapZoomValue").textContent=Math.round(mapZoom*100)+"%"}
 $("mapZoomRange").oninput=e=>{
  const value=e.target.valueAsNumber/100;
  if(!mobileZoomSlider.matches){queuePlayerSliderZoom(value);return}
  sliderTarget={value,owner:game};$("mapZoomValue").textContent=Math.round(value*100)+"%（確定前）";
 };
 $("mapZoomRange").onchange=()=>{if(mobileZoomSlider.matches)commitPlayerSliderZoom()};
 $("mapZoomRange").onpointerup=()=>{if(mobileZoomSlider.matches)commitPlayerSliderZoom()};
 $("mapZoomRange").onpointercancel=()=>{if(mobileZoomSlider.matches)cancelPlayerSliderZoom()};
 $("mapFocus").onclick=()=>{if(!cameraBusy&&!unitMotion)centerCamera(game?.snapshot().phase==="deploy"?placementFocusCell():captainCell())};$("mapCancel").onclick=guard(cancelMap,true);$("mapConfirmMove").onclick=guard(()=>finishPending("move"),true);
 $("mapActionMove").onclick=guard(()=>{actionOpen=false;attackMode=false;status("青枠の移動先を選択")});
 $("mapActionAttack").onclick=guard(()=>{actionOpen=false;if(pendingMove){pendingMove.attackIds=[];moveAttackMode=true;moveTarget=null}else{$("attackSkill").value="";attackMode=true}status("赤枠の敵を選択")},true);
 $("mapActionWait").onclick=guard(async()=>{actionOpen=false;if(pendingMove)await finishPending("wait");else{game.wait(selected);clearMapSelection()}},true);
 $("mapActionSkills").onclick=guard(()=>openMoveSkills("skill"),true);
 $("mapActionItems").onclick=guard(()=>openMoveSkills("item"),true);
 $("mapSkillChoice").onchange=guard(chooseMapSkill,true);
 $("mapSkillPickAgain").onclick=guard(()=>{moveSkillTarget=null;moveSkillCommand=moveSkillPlan=null;$("mapSkillChoice").value="";$("mapSkillList").hidden=false;$("mapSkillPickAgain").hidden=true;renderMapSkillList();refreshMoveSkill(true)},true);
 for(const id of ["mapSkillOrder","mapSkillCover"])$(id).onchange=guard(()=>refreshMoveSkill(),true);
 $("mapSkillConfirm").onclick=guard(finishMoveSkill,true);
 $("mapSkillCancel").onclick=guard(backToAction,true);
 $("mapActionInfo").onclick=guard(()=>openUnitDetail(selected),true);
 $("unitCardDetail").onclick=guard(()=>openUnitDetail(infoOpen),true);
 $("unitDetailClose").onclick=()=>$("unitDetail").close();
 $("unitCardClose").onclick=()=>{infoOpen=false;draw()};
 $("mapActionCancel").onclick=guard(cancelMap,true);
 $("mapMoveAttackConfirm").onclick=guard(()=>{if(!attackConfirmationReady()||$("mapMoveAttackConfirm").disabled)return;return finishPending("attack")},true);
 $("mapMoveAttackCancel").onclick=$("mapActionBack").onclick=guard(backToAction,true);
 $("mapMoveOrder").onchange=$("mapMoveCover").onchange=guard(refreshMovePrediction,true);
 $("mapSystemTurn").onclick=guard(requestTurnEnd);
 $("mapSystemDevTest").onclick=guard(()=>{if(developmentTest){systemOpen=false;$("devTestPanel").scrollIntoView?.({block:"start"})}});
 $("mapTurnYes").onclick=guard(confirmTurnEnd);$("mapTurnNo").onclick=dismissTurnEnd;
 $("mapTurnConfirm").addEventListener("cancel",e=>{e.preventDefault();dismissTurnEnd()});
 $("mapSystemSuspend").onclick=guard(suspendBattle);
 $("optionHex").onchange=()=>{saveDisplayOption("valdia_option_hex_v1",$("optionHex").checked);draw()};
 $("mapSystemOptions").onclick=guard(()=>{systemOpen=false;$("playerOptions").open=true;$("playerOptions").scrollIntoView?.({block:"start"})});
 $("mapSystemClose").onclick=()=>{systemOpen=false;draw()};
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("unitDetail").open){e.preventDefault();$("unitDetail").close();return}if(e.key==="Escape"&&turnPrompt.isOpen()){e.preventDefault();dismissTurnEnd();return}if(e.key==="Escape"&&cameraBusy){e.preventDefault();finishCamera();return}if(e.key==="Escape"&&game&&!game.snapshot().busy&&game.snapshot().phase==="ally"&&!e.defaultPrevented){cancelMap();draw()}});
 $("canvas").onclick=guard(async ev=>{const s=game.snapshot();if(s.busy||loading)return;const k=pick(ev);if(infoOpen){terrainInspect=null;infoOpen=false;if(!s.units.some(x=>x.hp>0&&x.cell===k))return}if(systemOpen){terrainInspect=null;systemOpen=false;return}
 if(moveSkillsOpen){selectMapSkillTarget(k,s);return}if(pendingMove){if(moveAttackMode){const target=s.units.find(u=>u.hp>0&&u.side==="enemy"&&u.cell===k);if(target&&movedPreview()?.targets.includes(target.id)){if(moveTarget===target.id)return;holdAttackConfirmation();moveTarget=target.id;$("mapMoveOrder").replaceChildren();$("mapMoveCover").replaceChildren();refreshMovePrediction();return}cancelMap();return}if(k===pendingMove.cell){actionOpen=true;return}cancelMap();return}if(!k){if(s.phase==="ally")tapEmptyMap(s);return}if(s.phase==="deploy"){if(deployment&&deployInspectOwner===game){deployInspectCell=k;deployInspectId=null;if($("deployMode").value==="place"){placeOnHex(k);return}$("deployTerrainDetails").open=true;const inspected=deployInspection.placements(deployment.list()).find(x=>x.cell===k);if(inspected){$("deployUnitDetails").open=true;if(inspected.side==="ally")$("deployInspectPerson").value=inspected.characterId}return}if(game.stage.deployment.cells.includes(k)){if(deployment)deployment.select($("deployCharacter").value,k);else chosen=k}return}if(s.phase!=="ally")return;const u=s.units.find(u=>u.hp>0&&u.cell===k);if(u)terrainInspect=null;inspectedEnemy=u?.side==="enemy"?u.id:null;if(selected&&$("areaSkill").value&&game.areaAnchors(selected,$("areaSkill").value).includes(k)){if(pendingArea!==k){clearOffense();holdAttackConfirmation()}actionOpen=false;pendingArea=k;pendingTarget=null;refreshArea();return}if(u?.side==="ally"){if(u.acted&&!game.cantoRemaining(u.id)){clearMapSelection();selected=u.id;infoOpen=u.id;return}if(selected===u.id){pendingTarget=pendingArea=null;clearOffense();attackMode=false;actionOpen=true;return}actionOpen=false;infoOpen=false;attackMode=false;selected=u.id;pendingTarget=pendingArea=null;clearOffense();$("attackSkill").value=$("moveSkill").value=$("areaSkill").value="";return}if($("areaSkill").value){cancelMap();return}if(!selected){if(!u)tapEmptyMap(s,k);else if(u.side==="enemy")infoOpen=u.id;return}if(u?.side==="enemy"){if(game.targets(selected,selectedSkills()).includes(u.id)){if(pendingTarget===u.id)return;holdAttackConfirmation();clearOffense();actionOpen=false;pendingTarget=u.id;refreshPrediction()}else if(!attackMode&&!pendingTarget&&!pendingArea){clearMapSelection();inspectedEnemy=infoOpen=u.id}return}if(attackMode||pendingTarget||pendingArea){cancelMap();return}if(!u&&s.units.find(x=>x.id===selected)?.acted&&!game.cantoRemaining(selected)){tapEmptyMap(s,k);return}if(game.reachable(selected,selectedMoveSkills()).includes(k)&&s.units.find(u=>u.id===selected)?.cell!==k){pendingTarget=null;clearOffense();const route=game.previewMovePath(selected,k,selectedMoveSkills());const m={owner:game,id:selected,cell:k,ids:selectedMoveSkills(),attackIds:[],canto:game.cantoRemaining(selected)>0};pendingMove=m;actionOpen=false;await presentAllyMove(m,route);if(pendingMove===m&&game===m.owner){actionOpen=true;status("仮移動：行動を選択。空きマスで取消")}}else tapEmptyMap(s,k)},true);
 $("battleWeapon").onchange=guard(()=>{const id=$("battleWeapon").value;pendingTarget=pendingArea=null;clearOffense();miss=false;for(const k of ["attackSkill","moveSkill","areaSkill","recoveryChoice","fatigueSkill","fatigueTarget"])$(k).value="";game.switchWeapon(selected,id)});
 $("tauntTarget").onchange=guard(()=>{});$("tauntConfirm").onclick=guard(async()=>{const [actor,target]=JSON.parse($("tauntTarget").value);if(actor!==selected)throw Error("挑発対象を選び直してください");pendingTarget=pendingArea=null;clearOffense();$("tauntTarget").value="";await game.tauntAction(actor,target)});
 $("recoveryChoice").onchange=guard(()=>{});$("recoveryConfirm").onclick=guard(async()=>{const [actor,kind,k,target]=JSON.parse($("recoveryChoice").value);if(actor!==selected)throw Error("回復選択をやり直してください");pendingTarget=pendingArea=null;clearOffense();$("recoveryChoice").value="";await game.recoveryAction(selected,kind,k,target)});
 $("fatigueSkill").onchange=guard(()=>{$("fatigueTarget").value="";pendingTarget=pendingArea=null;clearOffense()});$("fatigueTarget").onchange=guard(()=>{});$("fatigueConfirm").onclick=guard(async()=>{const id=$("fatigueSkill").value,k=$("fatigueTarget").value;pendingTarget=pendingArea=null;clearOffense();await game.fatigueAction(selected,id,k)});$("start").onclick=guard(()=>{if(campaign&&campaignTicket&&campaign.read().revision!==campaignTicket.revision)throw Error("装備・育成の保存が更新されました。出撃画面を開き直してください");return game.start(deployment?deployment.list():[{characterId:partner,cell:chosen}]).then(()=>{draw();startCamera()})});$("wait").onclick=guard(()=>{pendingTarget=pendingArea=null;clearOffense();game.wait(selected)});$("miss").onclick=guard(()=>{miss=!miss;if(pendingTarget)refreshPrediction();if(pendingArea)refreshArea()});$("turn").onclick=guard(requestTurnEnd);$("confirmAttack").onclick=guard(async()=>{if(!attackConfirmationReady()||$("confirmAttack").disabled)return;if(pendingArea){const anchor=pendingArea,id=$("areaSkill").value,m=miss,sel=offenseSelection();pendingArea=null;clearOffense();miss=false;await game.areaAttack(selected,id,anchor,m,sel);return}if(!pendingTarget)return;const target=pendingTarget,m=miss,ids=selectedSkills(),sel=common?offenseSelection():null;pendingTarget=null;attackMode=false;clearOffense();miss=false;await game.allyAttack(selected,target,m,ids,sel)});$("orderChoice").onchange=$("coverChoice").onchange=guard(()=>pendingArea?refreshArea():refreshPrediction());$("attackSkill").onchange=guard(()=>{$("areaSkill").value="";if(pendingArea)clearOffense();pendingArea=null;refreshPrediction()});$("moveSkill").onchange=guard(()=>{$("areaSkill").value="";pendingTarget=pendingArea=null;clearOffense()});$("areaSkill").onchange=guard(()=>{pendingArea=pendingTarget=null;clearOffense();$("attackSkill").value=$("moveSkill").value=""});$("cancelAttack").onclick=guard(cancelMap,true);
 if(developmentTest){
  $("devStart").onclick=guard(()=>devQuickStart());
  $("devVictoryScene").onclick=guard(()=>devQuickStart(true));
  $("devEnemyHpOne").onclick=guard(()=>devAction("hp"));
  $("devImmortal").onclick=guard(()=>devAction("immortal"));
  $("devWin").onclick=guard(()=>devAction("win"));
  $("devGoRound").onclick=guard(()=>devAction("round"));
  $("devRestart").onclick=()=>{if(!devWorking&&!loading&&!game?.snapshot().busy&&window.confirm("この開発試験だけを破棄してやり直しますか？"))location.reload()};
 }
 if(draftTestToken!==null)await openDraftPlaytest();else await loadDefaultStoryRoute();
}catch(e){status("起動失敗: "+e.message);if(draftTestToken!==null){$("draftPlaytestStatus").textContent="編集中テスト起動失敗："+e.message;document.querySelector("main").inert=false}}
})();