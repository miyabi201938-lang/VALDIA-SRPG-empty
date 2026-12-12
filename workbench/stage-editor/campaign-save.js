// v0.26 independent campaign trial save; no formal game save keys touched.
(function(root){const api=(function(){
"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(v,m)=>{if(!v)throw Error(m)},own=(o,k)=>Object.hasOwn(o,k),id=x=>typeof x==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(x),int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const key="valdia-campaign-trial-v1",schema="valdia-campaign-trial",storyKey="valdia-story-save-v1",storySchema="valdia-story-save";
function validateChapterScenes(scenes){
 need(scenes&&typeof scenes==="object"&&!Array.isArray(scenes)&&Object.keys(scenes).every(k=>["before","victory","defeat"].includes(k)),"章演出の区分不正");
 for(const list of Object.values(scenes))need(Array.isArray(list)&&list.length<=100&&list.every(a=>a&&["dialogue","movie"].includes(a.type)&&typeof a.path==="string"&&/^stages\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(a.path)),"章演出の参照不正");return clone(scenes)
}
function validateStory(story){
 need(story&&id(story.id)&&id(story.designVersion)&&Array.isArray(story.stageIds)&&story.stageIds.length>0&&story.stageIds.length<=10000&&story.stageIds.every(id)&&new Set(story.stageIds).size===story.stageIds.length,"章進行定義が不正");
 if(own(story,"stageFiles"))need(story.stageFiles&&typeof story.stageFiles==="object"&&!Array.isArray(story.stageFiles)&&Object.keys(story.stageFiles).length===story.stageIds.length&&story.stageIds.every(k=>own(story.stageFiles,k)&&typeof story.stageFiles[k]==="string"&&/^stages\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(story.stageFiles[k])),"章ファイル参照不正");
 if(own(story,"stageScenes")){need(story.stageScenes&&typeof story.stageScenes==="object"&&!Array.isArray(story.stageScenes)&&Object.keys(story.stageScenes).every(k=>story.stageIds.includes(k)),"章演出の章ID不正");for(const scenes of Object.values(story.stageScenes))validateChapterScenes(scenes)}return clone(story)
}
const itemStock=v=>{const x=v??{};need(x&&typeof x==="object"&&!Array.isArray(x)&&Object.entries(x).every(([k,n])=>k==="medicine"&&int(n,0,999)),"保存アイテム不正");return clone(x)};
// Earlier saves only retained the most recent defeat; never invent a historical total.
const playRecord=s=>({defeatCount:s.defeatCount??(s.lastDefeat?1:0),defeatCountExact:s.defeatCountExact??(s.defeatCount!==undefined||!s.lastDefeat),playTimeMs:s.playTimeMs??0,playTimeExact:s.playTimeExact??(s.playTimeMs!==undefined)});
const record=u=>clone({state:u.state??u.characterState,growthLedger:u.growthLedger,seed:u.seed,experience:u.experience??0});
function create({bridge,storage,slot="default",story=null}){
 need(bridge&&typeof bridge.inspectSaved==="function"&&typeof bridge.settle==="function"&&typeof bridge.raise==="function"&&storage&&typeof storage.getItem==="function"&&typeof storage.setItem==="function"&&id(slot),"保存ホスト不正");
 const route=story===null?null:validateStory(story);
 if(route)need(route.designVersion===bridge.designVersion&&/^[1-5]$/.test(slot),"物語の人物制作版・保存スロット不正");
 const format=route?storySchema:schema,storageKey=route?storyKey+":"+slot:key+":"+slot;
 function progress(s){return route?{storyId:route.id,completed:s.completed.length,total:route.stageIds.length,nextStageId:route.stageIds[s.completed.length]??null,cleared:s.completed.length===route.stageIds.length}:null}
 const ticketFor=(s,stageId,ids)=>({campaignId:s.campaignId,revision:s.revision,stageId,designVersion:s.designVersion,token:s.campaignId+":"+s.revision+":"+stageId,availableIds:[...ids]});
 function validTicket(s,t){
  return t&&t.campaignId===s.campaignId&&t.revision===s.revision&&t.designVersion===s.designVersion&&id(t.stageId)&&t.token===s.campaignId+":"+s.revision+":"+t.stageId&&Array.isArray(t.availableIds)&&t.availableIds.length>0&&new Set(t.availableIds).size===t.availableIds.length&&t.availableIds.every(k=>own(s.roster,k))&&(!route||progress(s).nextStageId===t.stageId)
 }
 function validateSuspend(s,d){
  need(route&&d&&d.version===1&&validTicket(s,d.ticket),"中断保存の章・人物・保存版不一致");
  const c=d.checkpoint,t=d.ticket;
  need(c&&c.version===1&&typeof c.inputId==="string"&&/^\d+:[0-9a-f]{1,8}:[0-9a-f]{1,8}$/.test(c.inputId)&&int(c.completedRounds,0,9998)&&int(c.serial,2,1000000)&&int(c.xpSerial,0,1000000)&&int(c.rngState,0,4294967295)&&Array.isArray(c.choices)&&c.choices.length<=500&&Array.isArray(c.units)&&c.units.length>0&&c.units.length<=1000&&new Set(c.units.map(u=>u?.id)).size===c.units.length,"中断戦闘データ形式不正");
  const cell=k=>typeof k==="string"&&/^\d{1,5},\d{1,5}$/.test(k);
  need(c.choices.every(p=>p&&t.availableIds.includes(p.characterId)&&cell(p.cell))&&new Set(c.choices.map(p=>p.characterId)).size===c.choices.length&&new Set(c.choices.map(p=>p.cell)).size===c.choices.length,"中断出撃配置不正");
  need(c.units.every(u=>u&&id(u.id)&&id(u.characterId)&&["ally","enemy","neutral"].includes(u.side)&&cell(u.cell)&&int(u.maxHp,1,Number.MAX_SAFE_INTEGER)&&int(u.hp,0,u.maxHp)&&int(u.maxSp,0,Number.MAX_SAFE_INTEGER)&&int(u.sp,0,u.maxSp)&&typeof u.acted==="boolean"&&typeof u.moved==="boolean")&&new Set(c.units.filter(u=>u.hp>0).map(u=>u.cell)).size===c.units.filter(u=>u.hp>0).length,"中断戦闘個体不正");
  const allies=c.units.filter(u=>u.side==="ally"),rows=c.experience?.snapshot?.units;
  need(allies.length>0&&new Set(allies.map(u=>u.characterId)).size===allies.length&&Array.isArray(rows)&&rows.length===allies.length&&new Set(rows.map(r=>r?.id)).size===rows.length&&c.choices.every(p=>allies.some(u=>u.characterId===p.characterId)),"中断味方・経験値記録不正");
  for(const u of allies){const prev=s.roster[u.characterId],row=rows.find(r=>r.id===u.id);need(t.availableIds.includes(u.characterId)&&prev&&row&&row.characterId===u.characterId&&row.startExp===prev.experience&&row.startLevel===prev.state.lv&&JSON.stringify(u.characterState)===JSON.stringify(prev.state)&&JSON.stringify(u.growthLedger)===JSON.stringify(prev.growthLedger)&&u.seed===prev.seed,"中断出撃元の人物状態不一致")}
  need(c.enemy?.version===1&&c.enemy.phase==="ally"&&c.enemy.state?.ended===false&&c.enemy.state.round===c.completedRounds+1&&c.events?.version===1&&Array.isArray(c.events.done)&&c.events.done.length===c.serial&&Array.isArray(c.events.once)&&c.experience?.version===1&&Array.isArray(c.experience.seen)&&Array.isArray(c.experience.snapshot.events)&&Array.isArray(c.bridgeHistory)&&Array.isArray(c.defeated)&&Array.isArray(c.logs)&&(c.support===null||c.support?.version===1),"中断内部履歴不正");
  // Full terrain, skill, and event validation belongs to the fresh battle host on resume.
  return d
 }
 const suspendSummary=s=>s.suspend?{stageId:s.suspend.ticket.stageId,round:s.suspend.checkpoint.completedRounds+1}:null;
 function validate(s){
  need(s&&s.schema===format&&s.version===1&&s.designVersion===bridge.designVersion&&id(s.campaignId)&&int(s.revision,0,Number.MAX_SAFE_INTEGER)&&s.roster&&typeof s.roster==="object"&&!Array.isArray(s.roster)&&Object.keys(s.roster).length>0&&Object.keys(s.roster).length<=500&&Array.isArray(s.completed)&&new Set(s.completed.map(x=>x?.token)).size===s.completed.length,"キャンペーン保存形式不正");
  need(s.completed.every(x=>x&&typeof x.token==="string"&&id(x.stageId)&&int(x.revision,1,s.revision)),"戦闘精算履歴不正");
  if(route)need(s.storyId===route.id&&s.completed.length<=route.stageIds.length&&s.completed.every((x,i)=>x.stageId===route.stageIds[i]&&x.token===s.campaignId+":"+(x.revision-1)+":"+x.stageId&&(i===0||x.revision>s.completed[i-1].revision)),"物語の章進行・保存版不一致");
  // Only the latest defeat receipt is needed; older tickets are rejected by revision.
  if(own(s,"lastDefeat")){const d=s.lastDefeat;need(d&&id(d.stageId)&&int(d.revision,1,s.revision)&&d.token===s.campaignId+":"+(d.revision-1)+":"+d.stageId&&!s.completed.some(x=>x.revision===d.revision||x.token===d.token),"敗北精算履歴不正");if(route)need(route.stageIds.indexOf(d.stageId)>=0&&route.stageIds.indexOf(d.stageId)<=s.completed.length,"敗北章不正");}
  if(own(s,"defeatCount"))need(int(s.defeatCount,s.lastDefeat?1:0,s.revision),"全滅回数不正");
  if(own(s,"defeatCountExact"))need(own(s,"defeatCount")&&typeof s.defeatCountExact==="boolean","全滅記録形式不正");
  if(own(s,"playTimeMs"))need(int(s.playTimeMs,0,Number.MAX_SAFE_INTEGER),"プレイ時間不正");
  if(own(s,"playTimeExact"))need(own(s,"playTimeMs")&&typeof s.playTimeExact==="boolean","プレイ時間記録形式不正");
  if(own(s,"deployment")){const d=s.deployment;need(d&&id(d.stageId)&&Array.isArray(d.choices)&&d.choices.length<=500&&d.choices.every(p=>p&&id(p.characterId)&&own(s.roster,p.characterId)&&typeof p.cell==="string"&&/^\d{1,5},\d{1,5}$/.test(p.cell))&&new Set(d.choices.map(p=>p.characterId)).size===d.choices.length&&new Set(d.choices.map(p=>p.cell)).size===d.choices.length,"出撃配置保存不正");if(route)need(progress(s).nextStageId===d.stageId,"保存配置の章不一致");}
  itemStock(s.items);for(const [k,v] of Object.entries(s.roster))bridge.inspectSaved(k,v);
  if(own(s,"suspend"))validateSuspend(s,s.suspend);
  return s
 }
 function read(){const raw=storage.getItem(storageKey);return raw===null?null:validate(JSON.parse(raw))}
 function write(s,expectedRaw=undefined){validate(s);const raw=JSON.stringify(s);if(s.suspend)need(JSON.stringify(s,null,2).length<=2000000,"中断保存が2MBの上限を超えています");if(expectedRaw!==undefined)need(storage.getItem(storageKey)===expectedRaw,"確認後に保存が変更されました");storage.setItem(storageKey,raw);return clone(s)}
 function initialize({campaignId,levels}){
  need(read()===null,"既存保存があります");need(id(campaignId)&&levels&&typeof levels==="object"&&!Array.isArray(levels)&&Object.keys(levels).length>0,"初期編成不正");
  const roster=Object.fromEntries(Object.entries(levels).map(([k,level])=>{const c=bridge.characters[k];need(c?.faction==="ally"&&int(level,1,50),"初期人物不正");return [k,record(bridge.spawn({id:"campaign-"+k,characterId:k,side:"ally",level,movementClass:c.movementClass}))]}));
  return write({schema:format,version:1,designVersion:bridge.designVersion,campaignId,revision:0,roster,completed:[],defeatCount:0,defeatCountExact:true,playTimeMs:0,playTimeExact:true,...(route?{storyId:route.id}:{})})
 }
 function parseBackup(json){
  need(typeof json==="string"&&json.length>0&&json.length<=2000000,"保存JSONのサイズ不正");
  const s=validate(JSON.parse(json));
  need(s.revision<Number.MAX_SAFE_INTEGER&&s.completed.length<=10000&&new Set(s.completed.map(x=>x.revision)).size===s.completed.length&&s.completed.every(x=>x.token===s.campaignId+":"+(x.revision-1)+":"+x.stageId),"精算履歴・保存版不正");
  return s
 }
 function previewImport(json){
  const s=parseBackup(json);
  return {campaignId:s.campaignId,designVersion:s.designVersion,revision:s.revision,completed:s.completed.length,progress:progress(s),playRecord:playRecord(s),suspend:suspendSummary(s),roster:Object.entries(s.roster).map(([id,v])=>({id,name:bridge.characters[id]?.name??id,level:v.state.lv,experience:v.experience,weapons:[...v.state.weapons],activeWeapon:v.state.activeWeapon}))}
 }
 function restoreJson(json,{replace=false,expectedCurrent=null}={}){
  const s=parseBackup(json),raw=storage.getItem(storageKey),prior=raw===null?null:validate(JSON.parse(raw));
  if(prior){
   need(replace&&expectedCurrent===JSON.stringify(prior,null,2),"既存保存があります／確認後に保存が変更されました");
   const revision=Math.max(prior.revision,s.revision)+1;need(Number.isSafeInteger(revision)&&revision<Number.MAX_SAFE_INTEGER,"保存版上限");s.revision=revision;if(s.suspend)s.suspend.ticket=ticketFor(s,s.suspend.ticket.stageId,s.suspend.ticket.availableIds)
  }
  return write(s,raw)
 }
 // Slot management uses the exact stored bytes, even for unreadable old data.
 // No other key or slot may be touched. UI must not call these while a story is active.
 function managementSnapshot(){
  need(route,"物語保存専用");const raw=storage.getItem(storageKey);if(raw===null)return {raw:null,occupied:false};
  try{const s=validate(JSON.parse(raw));return {raw,occupied:true,valid:true,campaignId:s.campaignId,revision:s.revision,progress:progress(s),playRecord:playRecord(s),suspend:suspendSummary(s)}}
  catch(e){return {raw,occupied:true,valid:false,error:e.message}}
 }
 function deleteSlot(expectedRaw){
  need(route&&typeof storage.removeItem==="function","物語保存削除未接続");
  need(typeof expectedRaw==="string"&&storage.getItem(storageKey)===expectedRaw,"確認後に保存が変更されました");
  storage.removeItem(storageKey);need(storage.getItem(storageKey)===null,"削除できませんでした");return true
 }
 function restoreSlot(json,expectedRaw){
  need(route,"物語保存専用");const before=managementSnapshot();need(before.raw===expectedRaw,"確認後に保存が変更されました");
  need(!before.occupied||before.valid,"読込不可の保存は退避してから削除してください");
  return restoreJson(json,{replace:before.occupied,expectedCurrent:before.occupied?JSON.stringify(JSON.parse(before.raw),null,2):null})
 }
 function current(){const s=read();need(s,"保存がありません");return s}
 // Time is metadata: never change the battle revision or invalidate an issued ticket.
 function addPlayTime(ms,expected){
  need(route&&int(ms,0,Number.MAX_SAFE_INTEGER),"プレイ時間加算不正");const s=current();
  need(expected===JSON.stringify(s),"プレイ時間保存元が変更されました");
  const p=playRecord(s);need(Number.isSafeInteger(p.playTimeMs+ms),"プレイ時間上限");
  if(!ms)return clone(s);s.playTimeMs=p.playTimeMs+ms;s.playTimeExact=p.playTimeExact;return write(s)
 }
 function slotSummary(){const s=read();return s?{occupied:true,revision:s.revision,campaignId:s.campaignId,progress:progress(s),playRecord:playRecord(s),suspend:suspendSummary(s)}:{occupied:false}}
 function chapterFile(){need(route&&route.stageFiles,"章ファイル参照未登録");const s=read(),next=route.stageIds[s?.completed.length??0];return next?{stageId:next,path:route.stageFiles[next]}:null}

 function prepare(stage,rules,availableIds=null,{resume=false}={}){
  const s=current();need(resume===!!s.suspend,"中断データを再開するか、明示的に破棄してください");const ids=availableIds??(resume?s.suspend.ticket.availableIds:Object.keys(s.roster));if(resume)need(stage.id===s.suspend.ticket.stageId&&JSON.stringify(ids)===JSON.stringify(s.suspend.ticket.availableIds),"中断出撃編成不一致");need(id(stage.id)&&Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length&&ids.every(k=>own(s.roster,k)),"出撃編成不正");
  if(route)need(progress(s).nextStageId===stage.id,"次の章ではありません／全章クリア済み");
  const levels=Object.fromEntries(ids.map(k=>[k,s.roster[k].state.lv]));
  const input=bridge.prepare(stage,rules,ids,levels);
  const ticket=ticketFor(s,stage.id,ids);
  return {input,ticket,...(resume?{checkpoint:clone(s.suspend.checkpoint)}:{}),spawn:p=>{const live=current();need(live.campaignId===s.campaignId&&live.revision===s.revision,"出撃準備後に保存が変更されました。出撃画面を開き直してね");return bridge.spawn(p,p.side==="ally"?s.roster[p.characterId]:null)}}
 }
 function saveDeployment(ticket,choices){const s=current();need(!s.suspend,"中断データを先に破棄してください");need(ticket&&ticket.campaignId===s.campaignId&&ticket.revision===s.revision&&ticket.designVersion===s.designVersion&&id(ticket.stageId)&&ticket.token===s.campaignId+":"+s.revision+":"+ticket.stageId,"出撃準備の保存版不一致");need(Array.isArray(choices),"出撃配置不正");s.deployment={stageId:ticket.stageId,choices:choices.map(p=>({characterId:p.characterId,cell:p.cell}))};return write(s)}
 function saveSuspend(ticket,checkpoint,expectedRaw){
  need(route&&typeof expectedRaw==="string"&&storage.getItem(storageKey)===expectedRaw,"中断保存元が変更されました");const s=current();need(validTicket(s,ticket),"中断保存の出撃版不一致");
  const next=clone(s);need(next.revision<Number.MAX_SAFE_INTEGER-1,"保存版上限");next.revision++;const nextTicket=ticketFor(next,ticket.stageId,ticket.availableIds);next.suspend={version:1,ticket:nextTicket,checkpoint:clone(checkpoint)};const save=write(next,expectedRaw);return {save,ticket:clone(nextTicket)}
 }
 function discardSuspend(expectedRaw){
  need(route&&typeof expectedRaw==="string"&&storage.getItem(storageKey)===expectedRaw,"中断保存元が変更されました");const s=current();need(s.suspend&&s.revision<Number.MAX_SAFE_INTEGER-1,"中断保存なし／保存版上限");delete s.suspend;s.revision++;return write(s,expectedRaw)
 }
 function finish(ticket,snapshot){
  const raw=storage.getItem(storageKey),s=current();need(ticket&&ticket.campaignId===s.campaignId&&ticket.designVersion===s.designVersion&&id(ticket.stageId)&&int(ticket.revision,0,s.revision)&&ticket.token===s.campaignId+":"+ticket.revision+":"+ticket.stageId,"戦闘識別不正");
  if(s.completed.some(x=>x.token===ticket.token)||s.lastDefeat?.token===ticket.token)return {status:"already-settled",save:clone(s)};
  need(ticket.revision===s.revision,"出撃後に保存が変更されています");
  if(route)need(progress(s).nextStageId===ticket.stageId,"次の章ではありません");
  need(snapshot&&snapshot.stageId===ticket.stageId&&snapshot.designVersion===ticket.designVersion&&snapshot.phase==="ended"&&!snapshot.busy&&!snapshot.fault&&["victory","defeat"].includes(snapshot.result),"未確定の戦闘");
  const victory=snapshot.result==="victory";
  need(Array.isArray(snapshot.units)&&Array.isArray(snapshot.experience?.units)&&Array.isArray(ticket.availableIds),"戦闘精算情報不足");
  const allies=snapshot.units.filter(u=>u.side==="ally"),rows=snapshot.experience.units;
  need(allies.length>0&&new Set(allies.map(u=>u.characterId)).size===allies.length&&new Set(allies.map(u=>u.id)).size===allies.length&&rows.length===allies.length&&new Set(rows.map(r=>r.id)).size===rows.length,"味方・経験値記録重複");
  const next=clone(s),summary=[];delete next.items; // Legacy shared stock is obsolete; fresh personal kits at every deployment.
  for(const u of allies){
   const prev=s.roster[u.characterId],row=rows.find(r=>r.id===u.id);
   need(own(s.roster,u.characterId)&&ticket.availableIds.includes(u.characterId)&&row&&row.startExp===prev.experience&&JSON.stringify(u.characterState)===JSON.stringify(prev.state)&&JSON.stringify(u.growthLedger)===JSON.stringify(prev.growthLedger)&&u.seed===prev.seed,"出撃元の人物状態不一致");
   const settled=bridge.settle(u,row);const savedRecord=record(settled);
   need(JSON.stringify(savedRecord.state.weapons)===JSON.stringify(prev.state.weapons)&&savedRecord.state.activeWeapon===prev.state.activeWeapon&&JSON.stringify(savedRecord.state.armor)===JSON.stringify(prev.state.armor),"戦闘精算で恒久装備が変化しました");
   next.roster[u.characterId]=savedRecord;
   summary.push({characterId:u.characterId,earned:row.earned,levelBefore:row.startLevel,levelAfter:row.level,experience:row.exp,freePoints:settled.freePoints,steps:settled.steps,knockedOut:u.hp<=0});
  }
  delete next.deployment;delete next.suspend;next.revision++;const receipt={token:ticket.token,stageId:ticket.stageId,revision:next.revision};
  if(victory)next.completed.push(receipt);else {const p=playRecord(s);next.lastDefeat=receipt;next.defeatCount=p.defeatCount+1;next.defeatCountExact=p.defeatCountExact;}
  return {status:"settled",outcome:snapshot.result,save:write(next,raw),summary}
 }
 function previewEdit(characterId,op,revision){const s=current();need(!s.suspend,"中断データを先に破棄してください");need(revision===s.revision&&own(s.roster,characterId),"育成対象または保存版不正");return clone(bridge.edit(characterId,s.roster[characterId],op))}
 function edit(characterId,op,revision){
  const s=current();need(!s.suspend,"中断データを先に破棄してください");need(revision===s.revision&&own(s.roster,characterId),"育成対象または保存版不正");
  const next=clone(s);next.roster[characterId]=record(bridge.edit(characterId,s.roster[characterId],op));next.revision++;return write(next)
 }
 const raise=(characterId,stat,revision)=>edit(characterId,{type:"raise",key:stat},revision);
 function equipmentOptions(characterId){const s=current();need(own(s.roster,characterId),"人物ID不正");return bridge.equipmentOptions(characterId,s.roster[characterId])}
 function inspect(){const s=current();return Object.entries(s.roster).map(([id,v])=>({characterId:id,...bridge.inspectSaved(id,v)}))}
 return {storageKey,initialize,read,addPlayTime,managementSnapshot,deleteSlot,restoreSlot,slotSummary,chapterFile,prepare,saveDeployment,saveSuspend,discardSuspend,finish,raise,edit,previewEdit,equipmentOptions,inspect,previewImport,restoreJson,progress:()=>progress(current()),playRecord:()=>playRecord(current()),exportJson:()=>JSON.stringify(current(),null,2)}
}
return {create,key,schema,storyKey,storySchema,validateStory,validateChapterScenes}
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaCampaignTrial=api;})(typeof globalThis!=="undefined"?globalThis:this);
