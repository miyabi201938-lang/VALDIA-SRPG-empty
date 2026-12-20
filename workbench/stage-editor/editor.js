// 作業中／未採用／公開機能から未接続。
"use strict";
(async function(){
const $=id=>document.getElementById(id),M=window.ValdiaStage,S=window.ValdiaSquadAI,copy=x=>JSON.parse(JSON.stringify(x)),ctx=$("board").getContext("2d"),key="valdia-stage-authoring-draft-v1";
const stageEditToken=new URLSearchParams(location.search).get("stageEdit"),Play=window.ValdiaDraftPlaytest,baseUrl=new URL("../../",location.href);let stageWork=null;
let rules,versions=[],chars={},data,opened,zoneCells=new Set(),selected=null,dirty=false,serial=1,playerChoices=[],waveDraft=[];
let stageDraft=null,draftTimer=null,draftEditSerial=0,draftPending=false,draftStarted=false,deploymentFormDraft=null;
const msg=s=>$("status").textContent=s,option=(id,name)=>{const o=document.createElement("option");o.value=id;o.textContent=name;return o},node=(tag,s)=>{const n=document.createElement(tag);n.textContent=s;return n},btn=(s,fn)=>{const n=node("button",s);n.onclick=guard(fn);return n};
const movement=root=>({ "heavy-armor":"heavy",cavalry:"cavalry",mage:"mage"}[root]||"infantry");
function roster(version){const v=versions.find(x=>x.id===version);return Object.fromEntries(Object.entries(v?.design?.characters??{}).map(([id,p])=>[id,{name:p.name,faction:p.faction??"ally",movementClass:movement(p.rootClassId)}]))}
function guard(fn){return async()=>{try{await fn()}catch(e){msg(e.message)}}}
const sharedBridgeBindings=Object.create(null),sharedBridgeMasters=Object.create(null),masterBindings=Object.create(null);
const MapView=window.ValdiaStageMapView;
let stageTiles=new Map(),stageMapSignature="",stageMapArtReady=false,stageZoom=1;
async function readLocalMapMasters(){
 if(!window.indexedDB)return [];
 return new Promise(resolve=>{
  const q=indexedDB.open("valdia-hex-editor-v1");
  q.onupgradeneeded=()=>{q.transaction.abort()};
  q.onerror=()=>resolve([]);q.onblocked=()=>resolve([]);
  q.onsuccess=()=>{const db=q.result;if(!db.objectStoreNames.contains("tiles")){db.close();resolve([]);return}
   try{const tx=db.transaction("tiles","readonly"),get=tx.objectStore("tiles").getAll();get.onsuccess=()=>resolve(get.result||[]);get.onerror=()=>resolve([]);tx.oncomplete=()=>db.close();tx.onabort=()=>db.close()}catch(_){db.close();resolve([])}
  };
 })
}
function localMasterSource(v){
 if(typeof v!=="string"||!v)return "";
 if(/^data:image\/(png|jpeg|webp);base64,/i.test(v))return v;
 try{const u=new URL(v,new URL("../../tools/hex-map-editor/",document.baseURI));return u.origin===location.origin?u.href:""}catch(_){return ""}
}
async function loadLocalMasters(){
 for(const t of await readLocalMapMasters()){
  if(!t?.id||!["ground","decal","object"].includes(t.kind||"ground"))continue;
  if(!stageTiles.has(t.id)){const image=localMasterSource(t.dataUrl||t.src);if(image)stageTiles.set(t.id,{...t,kind:t.kind||"ground",image,...(t.animation?{animation:{...t.animation,frame2Src:localMasterSource(t.animation.frame2DataUrl||t.animation.frame2Src)}}:{}),...(t.destruction?{destruction:{...t.destruction,image:localMasterSource(t.destruction.dataUrl||t.destruction.src)}}:{})})}
  if((!Object.hasOwn(masterBindings,t.id)||t.terrainEffectEdited)&&Object.hasOwn(t,"terrainEffectId"))masterBindings[t.id]=t.terrainEffectId;
 }
}
async function loadSharedBridges(){
 const base=new URL("../../maps/terrain/masters/",document.baseURI),res=await fetch(new URL("library-index.json",base),{cache:"no-cache"});if(!res.ok)throw Error("素材索引取得失敗");
 const raw=await res.json();if(raw?.format!=="valdia-hex-tile-library"||raw.version!==3||!Array.isArray(raw.tiles))throw Error("素材索引形式不正");
 stageTiles=MapView.masterTiles(raw,base);for(const t of stageTiles.values())if(Object.hasOwn(t,"terrainEffectId"))masterBindings[t.id]=t.terrainEffectId;
 const size=src=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve([im.naturalWidth,im.naturalHeight]);im.onerror=()=>reject(Error("橋画像取得失敗"));im.src=new URL(src,base).href});
 const path=x=>typeof x==="string"&&/^objects\/[a-z0-9-]+\.png$/.test(x);
 for(const t of [...raw.tiles,...(raw.archivedTiles??[])]){
  if(t?.kind!=="object"||t.type!=="bridge"||t.terrainEffectId!=="bridge"||typeof t.id!=="string")continue;
  sharedBridgeBindings[t.id]="bridge";
  if(t.destruction?.kind!=="bridge"||t.destruction.repairable!==true||t.animation||t.compositeParts||t.lightSource||!path(t.image)||!path(t.destruction.image)||t.image===t.destruction.image)continue;
  try{const [a,b]=await Promise.all([size(t.image),size(t.destruction.image)]);if(a[0]===t.width&&a[1]===t.height&&a[0]===b[0]&&a[1]===b[1])sharedBridgeMasters[t.id]={kind:t.kind,type:t.type,name:t.name,destruction:{...t.destruction}}}catch(e){console.warn("破損橋画像を確認できない",t.id,e)}
 }
}
function withSharedBridges(base){const bindings={...base.bindings};for(const [id,effect] of Object.entries(masterBindings))if(effect===null||Object.hasOwn(base.definitions,effect))bindings[id]=effect;return {...base,bindings:{...bindings,...sharedBridgeBindings},bridgeMasters:{...sharedBridgeMasters}}}
function check(next,nextRules=rules,strict=false){return M.open(next,nextRules,roster(next.designVersion),{repairTerrain:!!stageWork&&!strict})}
function install(next,nextRules=rules,changed=true){const result=check(next,nextRules);data=result.data;opened=result;rules=nextRules;chars=roster(data.designVersion);dirty=changed;playerChoices=[];render();msg(data.factionConfig!==undefined?"多陣営データを反映しました（正式出撃は未接続）":"反映しました");if(changed)queueStageDraft();updatePlacementGuide()}
function updatePlacementGuide(){const n=$("placementGuide");if(!n||!data)return;const allies=data.placements.filter(p=>p.side==="ally").length,enemies=data.placements.filter(p=>p.side==="enemy").length;n.textContent="配置済み：味方 "+allies+" 人 ／ 敵 "+enemies+" 人";if(stageWork){const warnings=[...opened.terrainIssues,...stageWork.tiles.map(t=>t.draftVisualWarning).filter(Boolean)];$("stageWorkWarnings").textContent=warnings.length?warnings.join("\n"):"配置の地形チェックOK";$("stageWorkWarnings").style.color=warnings.length?"#ffba9a":"#9ed8b1"}}
function resetTransient(){deploymentFormDraft=null;zoneCells.clear();selected=null;waveDraft=[];playerChoices=[];$("waveSharedCells").value="";$("waveShared").checked=true;$("mode").value="inspect";$("eventId").value=""}
function queueStageDraft(){if(!draftStarted)return;draftEditSerial++;draftPending=true;clearTimeout(draftTimer);$("draftStatus").textContent="変更あり・自動仮保存待ち…";draftTimer=setTimeout(()=>flushStageDraft(),350)}
async function flushStageDraft(force=false){clearTimeout(draftTimer);draftTimer=null;if(!stageDraft||!draftStarted||(!draftPending&&!force))return false;const seq=draftEditSerial;const ok=await stageDraft.save();if(ok&&seq===draftEditSerial){draftPending=false;dirty=false}return ok}
function draftSnapshot(){return stageWork?{...stageWork,stage:data,deploymentFormDraft}: {stage:data,rules,deploymentFormDraft}}
async function restoreStageDraft(snapshot){if(stageEditToken){stageWork=Play.validateStageWork(snapshot);if(stageWork.token!==stageEditToken)throw Error("別の配置編集が始まりました");}else if(!snapshot?.stage||!snapshot?.rules)throw Error("ステージ仮保存形式不正");const nextRules=withSharedBridges(stageWork?rules:snapshot.rules);check(snapshot.stage,nextRules);resetTransient();deploymentFormDraft=normalizeDeploymentFormDraft(snapshot.deploymentFormDraft);install(snapshot.stage,nextRules,false);draftPending=false;dirty=false}
async function startStageDraft(){
 const api=window.ValdiaEditorDraft;
 if(!api){$("draftStatus").textContent="自動仮保存を利用できません。JSON保存を使ってください。";return}
 let restored=false;
 stageDraft=api.create({key:stageEditToken?Play.stageWorkKey:"stage-authoring-v2",snapshot:draftSnapshot,restore:async x=>{await restoreStageDraft(x);restored=true},notice:s=>{$("draftStatus").textContent=s},reset:()=>{}});
 await stageDraft.start();draftStarted=true;
 if(stageEditToken){if(!restored){draftStarted=false;throw Error("配置の仮保存を開けません。マップエディタから開き直してください")}return}
 if(!restored&&$("draftStatus").textContent.startsWith("新規")){
  // Preserve legacy manual draft; migrate only after successful validation.
  try{const legacy=localStorage.getItem(key);if(legacy){await restoreStageDraft({stage:JSON.parse(legacy),rules});draftPending=true;const ok=await flushStageDraft();if(ok)$("draftStatus").textContent="以前の仮保存を復元・移行しました";}}catch(e){$("draftStatus").textContent="旧仮保存の復元失敗："+e.message+"。旧データは保持しています。";draftStarted=false}
 }
}

function edit(fn){const d=copy(data);fn(d);install(d)}
function replaceAllowed(){return !dirty||confirm("未保存のステージ編集を置き換えますか？")}
function sample(){const cells={};for(let y=0;y<6;y++)for(let x=0;x<10;x++)cells[x+","+y]="plain-grass-day-master-no-tufts-560x440";return {format:"valdia-hex-map",version:3,name:"配置確認用",cols:10,rows:6,geometry:{type:"regular-hex-flat-side",oddRowOffsetX:256.7},cells,objects:[]}}
function setOptions(id,items,preferred){const e=$(id),old=preferred??e.value;e.replaceChildren(...items.map(([k,n])=>option(k,n)));if(items.some(x=>x[0]===old))e.value=old;else if(items.length)e.value=items[0][0]}
function charOptions(){return Object.entries(chars).map(([id,p])=>[id,p.name+" / "+id])}
function item(parent,text,actions){const row=node("div","");row.className="item";row.append(node("span",text),...actions);$(parent).append(row)}
const factionColors=["#3679be","#b64e4e","#b78a36","#34885d","#8060b2","#b3659c","#4a9297","#c66c3b","#737e91","#9b784e","#7d9850","#b15a73"];
const factionName=id=>data.factionConfig?.factions.find(f=>f.id===id)?.name??id;
const playerFaction=()=>data.factionConfig?.factions.find(f=>f.control==="player")?.id;
const factionColor=id=>factionColors[data.factionConfig?.factions.findIndex(f=>f.id===id)??-1]??"#9c884a";
const relName={hostile:"敵対",friendly:"友好",neutral:"中立"};
function enableFactions(){
 if(data.factionConfig)return;
 if(data.placements.some(u=>u.side==="neutral")||data.placements.some(u=>u.side==="enemy"&&!u.group))throw Error("中立固定配置と未所属の敵を整理してから多陣営へ切り替えてください");
 edit(d=>{if(d.factionBgmIds){const {ally,enemy}=d.factionBgmIds;d.factionBgmIds={...(ally!==undefined?{player:ally}:{}),...(enemy!==undefined?{enemy}: {})}}d.factionConfig={version:1,factions:[{id:"player",name:"主人公小隊",control:"player"},{id:"enemy",name:"敵軍",control:"ai"}],turnOrder:["player","enemy"],relations:[{a:"player",b:"enemy",relation:"hostile"}],sightRadius:3};for(const g of d.groups)g.factionId="enemy";for(const u of [...d.placements,...d.events.flatMap(e=>e.actions.flatMap(a=>a.units??[]))]){u.factionId=u.side==="ally"?"player":"enemy";u.persistent=u.side==="ally"}});
 waveDraft=[];renderWave();
}
function factionPlacementFields(){
 if(!data.factionConfig)return;const id=$("placementFaction").value,player=id===playerFaction();$("side").value=player?"ally":"enemy";
 setOptions("unitGroup",player?[["","未所属"]]:data.groups.filter(g=>g.factionId===id).map(g=>[g.id,g.id+"｜"+g.name]));enemyWeaponField();
}
function renderFactions(){
 const cfg=data.factionConfig,enabled=!!cfg;$("factionPanel").hidden=!enabled;$("factionEnable").disabled=enabled;
 for(const k of ["placementFactionLabel","groupFactionLabel","goalUnitLabel"])$(k).hidden=!enabled;
 $("side").disabled=enabled;for(const k of ["defeatFaction","defeatUnit"])$("goalType").querySelector('option[value="'+k+'"]').hidden=!enabled;
 $("action").querySelector('option[value="changeRelation"]').hidden=!enabled;
 if(!enabled){if(["defeatFaction","defeatUnit"].includes($("goalType").value))$("goalType").value="allEnemies";if($("action").value==="changeRelation")$("action").value="dialogue";setOptions("goalFaction",[["ally","味方"],["enemy","敵"]]);return}
 const opts=cfg.factions.map(f=>[f.id,f.name+"（"+f.id+"）"]);
 for(const k of ["placementFaction","relationA","relationB","eventRelationA","eventRelationB"])setOptions(k,opts);
 for(const [a,b] of [["relationA","relationB"],["eventRelationA","eventRelationB"]])if($(a).value===$(b).value)$(b).value=opts.find(([id])=>id!==$(a).value)[0];
 setOptions("groupFaction",opts.filter(([id])=>id!==playerFaction()));setOptions("goalFaction",opts);setOptions("goalUnit",[["","指定なし"],...[...data.placements,...data.events.flatMap(e=>e.actions.flatMap(a=>a.units??[]))].map(u=>[u.id,u.id+"｜"+factionName(u.factionId)+"｜"+(chars[u.characterId]?.name??u.characterId)])]);
 $("factionSight").value=cfg.sightRadius??3;$("factionList").replaceChildren();$("relationList").replaceChildren();
 cfg.turnOrder.forEach((id,i)=>{const f=cfg.factions.find(x=>x.id===id),move=n=>edit(d=>{const a=d.factionConfig.turnOrder;[a[i],a[i+n]]=[a[i+n],a[i]]}),up=btn("↑",()=>move(-1)),down=btn("↓",()=>move(1));up.disabled=i<=1;down.disabled=i===0||i===cfg.turnOrder.length-1;item("factionList",(i+1)+". "+f.name+"｜"+(f.control==="player"?"操作・育成":"AI・育成なし"),[up,down]);$("factionList").lastChild.style.borderLeft="6px solid "+factionColor(id)});
 for(const r of cfg.relations)item("relationList",factionName(r.a)+" ↔ "+factionName(r.b)+"｜"+relName[r.relation],[]);factionPlacementFields();
}
function renderRelief(){
 const opts=data.groups.map(g=>[g.id,g.id+"｜"+g.name]);setOptions("reliefActor",opts);
 const g=data.groups.find(g=>g.id===$("reliefActor").value);setOptions("reliefTarget",[["","救援先なし"],...opts.filter(([k])=>k!==g?.id&&(!data.factionConfig||data.groups.find(x=>x.id===k)?.factionId===g?.factionId))]);
 $("reliefTarget").value=g?.mission?.reliefGroupId??"";$("reliefRadius").value=g?.mission?.reliefRadius??2;$("reliefApply").disabled=!g;
}
function enemyWeaponField(){const enemy=$("side").value==="enemy",id=$("enemyWeaponTrait").value||"standard";$("enemyWeaponTrait").disabled=!enemy;$("enemySkillsEnabled").disabled=!enemy;$("enemyWeaponDescription").textContent=enemy?window.ValdiaCombat.describeWeapon(id):"味方の副武器はインターミッションで選択";}
function goalFormFields(){
 const type=$("goalType").value;
 $("goalUnit").disabled=!data.factionConfig||!["reachCell","defeatUnit"].includes(type);$("goalFaction").disabled=!["reachCell","reachZone","defeatFaction"].includes(type);
 $("goalPeople").disabled=!["defeatCharacter","reachCell","reachZone"].includes(type);
 $("goalPeople").multiple=type==="reachZone";
 $("goalCell").disabled=$("goalUseCell").disabled=type!=="reachCell";
 $("goalZone").disabled=type!=="reachZone";
 $("goalRounds").disabled=type!=="surviveRounds";
}
function formGoal(){
 const type=$("goalType").value,people=[...$("goalPeople").selectedOptions].map(o=>o.value).filter(Boolean);
 if(type==="defeatFaction")return {type,factionId:$("goalFaction").value};if(type==="defeatUnit"){if(!$("goalUnit").value)throw Error("個体を指定してください");return {type,unitId:$("goalUnit").value}}if(type==="defeatCharacter"){if(people.length!==1)throw Error("撃破対象を1人選択してください");return {type,characterId:people[0]}}
 if(type==="reachCell"){if(people.length>1)throw Error("単一ヘックスには1人まで");const unitId=data.factionConfig?$("goalUnit").value:"";return {type,...(data.factionConfig?{factionId:$("goalFaction").value}:{side:$("goalFaction").value}),cell:$("goalCell").value.trim(),...(unitId?{unitId}:people.length?{characterId:people[0]}:{})}}
 if(type==="reachZone")return {type,...(data.factionConfig?{factionId:$("goalFaction").value}:{side:$("goalFaction").value}),zoneId:$("goalZone").value,...(people.length?{characterIds:people}:{})};
 if(type==="surviveRounds")return {type,round:Number($("goalRounds").value)};
 return {type};
}
// Keep the persisted deployment.required ID array; display names instead of requiring typing.
function requiredPersonRows(roster,required){
 const chosen=new Set(required);
 const rows=Object.entries(roster).filter(([id,p])=>p.faction==="ally"||chosen.has(id)).map(([id,p])=>({id,name:p.name||id,knownAlly:p.faction==="ally",checked:chosen.has(id)}));
 for(const id of chosen)if(!rows.some(r=>r.id===id))rows.push({id,name:"未登録人物："+id,knownAlly:false,checked:true});
 return rows;
}
function normalizeDeploymentFormDraft(raw){
 if(!raw||typeof raw.min!=="string"||typeof raw.max!=="string"||raw.min.length>10||raw.max.length>10||!Array.isArray(raw.required)||raw.required.length>500||raw.required.some(id=>typeof id!=="string"||id.length>128||!id))return null;
 return {min:raw.min,max:raw.max,required:[...new Set(raw.required)]};
}
function updateDeploymentFormStatus(message){
 const n=$("deploymentFormStatus");if(n)n.textContent=message??(deploymentFormDraft?"入力途中を保持中・人数を確認してください":"反映済み：必須 "+data.deployment.required.length+" 人");
}
function captureDeploymentForm(){
 syncRequiredPeople();
 const form={min:$("min").value,max:$("max").value,required:$("required").value.trim().split(/\s+/).filter(Boolean)};
 deploymentFormDraft=form;dirty=true;queueStageDraft();updateDeploymentFormStatus();return form;
}
function commitDeploymentForm(){
 const form=captureDeploymentForm();
 try{
  const min=Number(form.min),max=Number(form.max);
  if(!form.min.trim()||!form.max.trim()||!Number.isInteger(min)||!Number.isInteger(max)||min<0||max<min||max>500)throw Error("最低・最大人数を確認してください");
  const next=copy(data);Object.assign(next.deployment,{min,max,required:form.required});
  // Validate before clearing the retained form, and never overwrite on failure.
  check(next);deploymentFormDraft=null;install(next);updateDeploymentFormStatus("反映済み・自動仮保存対象：必須 "+form.required.length+" 人");return true;
 }catch(e){deploymentFormDraft=form;updateDeploymentFormStatus("入力途中を保持中："+e.message);return false}
}
function renderRequiredPeople(){
 const host=$("requiredPeople");
 if(!host){$("required").value=data.deployment.required.join(" ");return}
 const rows=requiredPersonRows(chars,deploymentFormDraft?.required??data.deployment.required);
 host.replaceChildren(...rows.map(row=>{
  const label=document.createElement("label"),input=document.createElement("input"),name=document.createElement("span");
  input.type="checkbox";input.value=row.id;input.checked=row.checked;input.dataset.knownAlly=String(row.knownAlly);name.textContent=row.name+(row.knownAlly?"":chars[row.id]?"（味方以外・既存設定）":"");
  label.append(input,name);return label;
 }));
 if(!rows.length)host.append(node("small","味方人物が登録されていません。人物制作版を確認してください。"));
 syncRequiredPeople();
}
function syncRequiredPeople(){
 const host=$("requiredPeople");if(!host)return;
 const selected=[...host.querySelectorAll('input[type="checkbox"]:checked')].map(n=>n.value);
 $("required").value=selected.join(" ");$("requiredCount").textContent=selected.length+"人を選択中";
}
function setRequiredPeople(all){
 const host=$("requiredPeople");if(!host)return;
 for(const n of host.querySelectorAll('input[type="checkbox"]')){if(!all||n.dataset.knownAlly==="true")n.checked=all}
 commitDeploymentForm();
}
function render(){
 $("stageId").value=data.id;$("title").value=data.title;setOptions("stageBattleBgm",M.battleBgmOptions().map(t=>[t.id,t.name]),M.battleBgm(data.battleBgmId).id);
 setOptions("design",versions.map(v=>[v.id,v.name]),data.designVersion);
 if(!versions.some(v=>v.id===data.designVersion)){$("design").append(option(data.designVersion,"未登録版: "+data.designVersion));$("design").value=data.designVersion}
 const people=charOptions(),manual=[["","IDを入力する"],...people];const chosen=new Set([...$("goalPeople").selectedOptions].map(o=>o.value));$("goalPeople").replaceChildren(option("","指定なし"),...people.map(([k,n])=>option(k,n)));for(const o of $("goalPeople").options)o.selected=chosen.has(o.value);if(![...$("goalPeople").selectedOptions].length)$("goalPeople").options[0].selected=true;setOptions("goalZone",data.zones.map(z=>[z.id,z.name]));goalFormFields();$("goalSummary").textContent="勝利："+M.describeGoal(data.victory,data,chars)+" ／ 敗北："+M.describeGoal(data.defeat,data,chars);for(const id of ["person","first","second"])setOptions(id,manual);
 setOptions("class",Object.entries(rules.movementClasses));
 setOptions("playerPerson",Object.entries(chars).filter(([id,p])=>p.faction==="ally"&&!data.placements.some(u=>u.side==="ally"&&u.characterId===id)).map(([id,p])=>[id,p.name]));renderPlayer();
 setOptions("groupId",S.authoringGroupIds.map(x=>[x,x]));
 setOptions("unitGroup",[["","未所属"],...data.groups.map(g=>[g.id,g.name])]);renderFactions();setOptions("eventFaction",data.factionConfig?data.factionConfig.factions.map(f=>[f.id,f.name]):[["ally","味方"],["enemy","敵"]]);setOptions("eventWave",[["","増援を選択"],...data.events.flatMap(ev=>ev.actions.flatMap((a,i)=>a.type==="reinforcement"&&Array.isArray(a.units)?[[ev.id+"/"+i,ev.name+" / 増援 "+(i+1)]]:[]))]);goalFormFields();actionFields();
 $("min").value=deploymentFormDraft?.min??data.deployment.min;$("max").value=deploymentFormDraft?.max??data.deployment.max;renderRequiredPeople();updateDeploymentFormStatus();$("alert").value=data.alertMode;
 $("bridgeAllyEnabled").checked=data.bridgeSkills?.allyEnabled!==false;$("bridgeAllowedCells").value=(data.bridgeSkills?.allowedCells??[]).join(" ");renderRelief();$("groupJson").value=JSON.stringify(data.groups,null,2);$("eventJson").value=JSON.stringify(data.events,null,2);$("goals").value=JSON.stringify({victory:data.victory,defeat:data.defeat},null,2);
 setOptions("wavePerson",Object.entries(chars).filter(([id,p])=>p.faction==="enemy").map(([id,p])=>[id,p.name+" / "+id]));setOptions("waveClass",Object.entries(rules.movementClasses));setOptions("waveGroup",data.groups.map(g=>[g.id,g.name+(data.factionConfig?"｜"+factionName(g.factionId):"")]));setOptions("waveWeapon",Object.entries(window.ValdiaCombat.weaponTraits).map(([id,v])=>[id,v.name]),$("waveWeapon").value||"standard");renderWave();renderEventActions();
 enemyWeaponField();$("placements").replaceChildren();for(const p of data.placements)item("placements",p.id+"｜"+(chars[p.characterId]?.name??p.characterId)+"｜"+(data.factionConfig?factionName(p.factionId):p.side)+" Lv"+p.level+"｜"+p.cell+(p.group?"｜"+p.group:"")+(p.side==="enemy"&&p.medicineCount?"｜傷薬"+p.medicineCount:"")+(p.side==="enemy"?"｜武器："+window.ValdiaCombat.weaponTraits[p.enemyWeaponTrait??"standard"].name+(p.enemySkillsEnabled===false?"｜スキルなし":""):""),[btn("選択",()=>{$("mode").value="place";selected=p.cell;$("person").value=chars[p.characterId]?p.characterId:"";$("manualPerson").value=chars[p.characterId]?"":p.characterId;$("side").value=p.side;if(data.factionConfig){$("placementFaction").value=p.factionId;factionPlacementFields()}$("unitId").value=p.id;$("level").value=p.level;$("class").value=p.movementClass;$("unitGroup").value=p.group??"";$("enemyMedicine").value=p.medicineCount??0;$("enemyWeaponTrait").value=p.enemyWeaponTrait??"standard";$("enemySkillsEnabled").checked=p.enemySkillsEnabled!==false;enemyWeaponField();draw()}),btn("削除",()=>edit(d=>{d.placements=d.placements.filter(x=>x.id!==p.id)}))]);
 $("groups").replaceChildren();for(const g of data.groups)item("groups",g.id+"｜"+g.name+(data.factionConfig?"｜"+factionName(g.factionId):"")+"｜"+data.placements.filter(u=>u.group===g.id).length+"人｜"+g.start.conditions.map(c=>c.type).join(g.start.mode==="any"?" / ":" + ")+(g.mission?.reliefGroupId?"｜救援→"+g.mission.reliefGroupId:""),[btn("削除",()=>edit(d=>{d.groups=d.groups.filter(x=>x.id!==g.id)}))]);
 $("zones").replaceChildren();for(const z of data.zones)item("zones",z.id+"｜"+z.name+"｜"+z.cells.length+"マス",[btn("編集",()=>{$("zoneId").value=z.id;$("zoneName").value=z.name;zoneCells=new Set(z.cells);$("mode").value="zone";draw()}),btn("削除",()=>edit(d=>{d.zones=d.zones.filter(x=>x.id!==z.id)}))]);
 $("events").replaceChildren();for(const e of data.events)item("events",e.id+"｜"+e.name+"｜"+e.trigger.type+"｜"+(e.once?"一度":"毎回")+"｜"+e.actions.map(a=>a.type).join(" / "),[btn("選択",()=>loadEvent(e)),btn("削除",()=>{if(confirm("イベントと全実行内容を削除しますか？"))edit(d=>{d.events=d.events.filter(x=>x.id!==e.id)})})]);
 $("deployCount").textContent="固定味方 "+data.placements.filter(p=>p.side==="ally").length+"人 ／ 自由出撃 "+data.deployment.cells.length+"マス";
 $("warnings").textContent=opened.warnings.length?opened.warnings.join("\n"):"データ形式の検証OK（正式実行・参照ファイル存在は未確認）";draw()
}
function renderPlayer(){ $("playerList").replaceChildren();for(const p of playerChoices)item("playerList",(chars[p.characterId]?.name??p.characterId)+"｜"+p.cell,[btn("解除",()=>{playerChoices=playerChoices.filter(x=>x.characterId!==p.characterId);renderPlayer();draw()})]);$("playerStatus").textContent="固定 "+data.placements.filter(u=>u.side==="ally").length+"人 ＋ 自由配置 "+playerChoices.length+"人"; }
function geometry(){return {r:36,w:Math.sqrt(3)*36}}
function center(k){return MapView.center(k)}
function path(k){const pts=MapView.vertices(k);ctx.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath()}
function mapViewportSize(){const d=MapView.size(opened.map.cols,opened.map.rows);return {w:d.width,h:d.height}}
function setStageZoom(z,centered=true){
 const wrap=$("boardwrap"),surface=$("stageMapSurface"),{w,h}=mapViewportSize(),old=stageZoom;
 const x=(wrap.scrollLeft+wrap.clientWidth/2)/old,y=(wrap.scrollTop+wrap.clientHeight/2)/old;
 stageZoom=Math.max(.03,Math.min(2,z));surface.style.width=w*stageZoom+"px";surface.style.height=h*stageZoom+"px";
 $("stageZoomValue").textContent=Math.round(stageZoom*100)+"%";
 if(centered){wrap.scrollLeft=x*stageZoom-wrap.clientWidth/2;wrap.scrollTop=y*stageZoom-wrap.clientHeight/2}
}
function fitStageMap(){if(!opened)return;const wrap=$("boardwrap"),{w,h}=mapViewportSize();if(!wrap.clientWidth||!wrap.clientHeight)return;setStageZoom(Math.min(1,wrap.clientWidth/w,wrap.clientHeight/h),false);wrap.scrollLeft=0;wrap.scrollTop=0}
function refreshStageMapArt(){
 const signature=JSON.stringify(data.map);
 if(signature===stageMapSignature)return false;
 stageMapSignature=signature;stageMapArtReady=false;
 const svg=$("stageMapArt"),{w,h}=mapViewportSize();svg.replaceChildren();
 try{const result=MapView.renderTerrain(svg,data.map,stageTiles,window.ValdiaHexConnectionRuntime,w,h,{firefly:window.ValdiaFireflyLayout,depth:window.ValdiaDepthOrder});stageMapArtReady=stageTiles.size>0;svg.pauseAnimations?.();$("stageMapAssetStatus").textContent=result.missing.length?"未取得素材 "+result.missing.length+"種類："+result.missing.slice(0,5).join("、")+"。マップ素材の共有登録・地形設定を確認してください。":"マップ画像表示（配置用・アニメーション停止）";}catch(e){svg.replaceChildren();$("stageMapAssetStatus").textContent="マップ画像表示失敗："+e.message+"（簡易表示）"}
 return true
}
function draw(){
 if(!data)return;const {r}=geometry(),map=opened.map;const canvas=$("board"),{w,h}=mapViewportSize(),changed=refreshStageMapArt();if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;ctx.clearRect(0,0,w,h);if(changed)fitStageMap();
 const sharedCells=new Set($("waveShared").checked?sharedWaveCells():[]),deploy=new Set(data.deployment.cells),occupied=new Map([...data.placements,...playerChoices.map(p=>({...p,id:"試験配置",side:"ally",factionId:playerFaction()}))].map(p=>[p.cell,p]));
 for(let y=0;y<map.rows;y++)for(let x=0;x<map.cols;x++){const k=x+","+y,e=map.effect(k,$("class").value||"infantry");path(k);if(!stageMapArtReady){ctx.fillStyle=!e.canEnter?"#59616b":e.moveCost>1?"#586a48":"#394e43";ctx.fill()}else if($("stageTerrainCheck").checked&&!e.canEnter){ctx.fillStyle="#d1545466";ctx.fill()}if($("stageGrid").checked){ctx.lineWidth=1;ctx.strokeStyle=stageMapArtReady?"#d3ddcf99":"#87948a";ctx.stroke()}if(deploy.has(k)){ctx.fillStyle="#3c7cbd77";ctx.fill();ctx.strokeStyle="#6cb1ff";ctx.lineWidth=2;ctx.stroke()}if(sharedCells.has(k)){ctx.fillStyle="#b38b3c66";ctx.fill();ctx.strokeStyle="#f5c967";ctx.lineWidth=3;ctx.stroke()}if(zoneCells.has(k)){ctx.strokeStyle="#c191fa";ctx.lineWidth=3;ctx.stroke()}if(selected===k){ctx.strokeStyle="#efca77";ctx.lineWidth=3;ctx.stroke()}const p=occupied.get(k);if(p){const [cx,cy]=center(k);ctx.beginPath();ctx.arc(cx,cy,r*.68,0,Math.PI*2);ctx.fillStyle=data.factionConfig?factionColor(p.factionId):p.side==="enemy"?"#b64e4e":p.side==="ally"?"#3679be":"#9c884a";ctx.fill();if(p.movementClass&&!map.effect(k,p.movementClass).canEnter){ctx.strokeStyle="#ffba57";ctx.lineWidth=3;ctx.stroke()}let sprite=null;try{sprite=window.ValdiaDialoguePlaceholders?.previewCanvas(p.characterId,chars[p.characterId]?.name,p.classId??p.movementClass??chars[p.characterId]?.movementClass,p.side,"field")}catch(_){}if(sprite)ctx.drawImage(sprite,cx-r*.48,cy-r*.91,r*.96,r*1.2);ctx.fillStyle="#fff";ctx.font="bold "+Math.max(9,r*.38)+"px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";const label=(p.group??(chars[p.characterId]?.name??p.characterId).slice(0,3));if(sprite){ctx.save();ctx.strokeStyle="#202a34";ctx.lineWidth=3;ctx.strokeText(label,cx,cy+r*.46);ctx.restore()}ctx.fillText(label,cx,sprite?cy+r*.46:cy)}}
 if(selected){const e=map.effect(selected,$("class").value||"infantry");$("cellInfo").textContent=selected+" ｜ "+(e.canEnter?"移動コスト "+e.moveCost:"進入不可")+" ｜ "+(occupied.get(selected)?.id??"未配置")+(e.warnings.length?" ｜ "+e.warnings.join(" / "):"")}
}
function cellAt(ev){const b=$("board"),rect=b.getBoundingClientRect(),x=(ev.clientX-rect.left)*b.width/rect.width,y=(ev.clientY-rect.top)*b.height/rect.height;return MapView.pick(opened.map.cols,opened.map.rows,x,y)}
function bindStageNavigation(){
 const board=$("board"),wrap=$("boardwrap");let active=null;
 board.addEventListener("contextmenu",e=>e.preventDefault());
 board.addEventListener("pointerdown",e=>{if(active||!([0,2].includes(e.button)))return;active={id:e.pointerId,x:e.clientX,y:e.clientY,left:wrap.scrollLeft,top:wrap.scrollTop,pan:e.button===2,allowPan:e.pointerType==="touch"||e.button===2};board.setPointerCapture?.(e.pointerId);e.preventDefault()});
 board.addEventListener("pointermove",e=>{const a=active;if(!a||a.id!==e.pointerId)return;const dx=e.clientX-a.x,dy=e.clientY-a.y;if(Math.hypot(dx,dy)>7){a.moved=true;if(a.allowPan)a.pan=true}if(a.pan){wrap.scrollLeft=a.left-dx;wrap.scrollTop=a.top-dy;e.preventDefault()}});
 function finish(e,cancel){const a=active;if(!a||a.id!==e.pointerId)return;active=null;if(cancel||a.pan||a.moved||e.button===2)return;try{const k=cellAt(e);if(k)place(k)}catch(err){msg(err.message);draw()}}
 board.addEventListener("pointerup",e=>finish(e,false));board.addEventListener("pointercancel",e=>finish(e,true));board.addEventListener("lostpointercapture",e=>finish(e,true));
 $("stageZoomOut").onclick=()=>setStageZoom(stageZoom-.01);$("stageZoomIn").onclick=()=>setStageZoom(stageZoom+.01);$("stageFit").onclick=fitStageMap;
 $("stageGrid").onchange=$("stageTerrainCheck").onchange=draw;
}

const person=(select,manual)=>$(manual).value.trim()||$(select).value;
function place(k){selected=k;const mode=$("mode").value;if(mode==="waveShared"){const cells=new Set(sharedWaveCells());if(cells.has(k))cells.delete(k);else{if(cells.size>=200)throw Error("共通候補は200マスまで");cells.add(k)}$("waveSharedCells").value=[...cells].join(" ");waveSharedFields();draw();return}if(mode==="inspect"){draw();return}if(mode==="player"){const cid=$("playerPerson").value;if(!cid||!chars[cid])throw Error("出撃人物を選択してください");if(!data.deployment.cells.includes(k)||data.placements.some(p=>p.cell===k)||playerChoices.some(p=>p.cell===k&&p.characterId!==cid))throw Error("出撃範囲外または配置済み");if(!opened.map.effect(k,chars[cid].movementClass).canEnter)throw Error("この兵種は進入できません");const next=[...playerChoices.filter(p=>p.characterId!==cid),{characterId:cid,cell:k}];if(next.length+data.placements.filter(p=>p.side==="ally").length>data.deployment.max)throw Error("最大出撃人数を超えています");playerChoices=next;renderPlayer();draw();return}if(mode==="zone"){zoneCells.has(k)?zoneCells.delete(k):zoneCells.add(k);draw();return}if(mode==="deploy"){if(stageWork&&!data.deployment.cells.includes(k)&&(data.placements.some(p=>p.cell===k)||!Object.keys(rules.movementClasses).some(cls=>opened.map.effect(k,cls).canEnter)))throw Error("固定配置または進入不可のマスです");edit(d=>{d.deployment.cells=d.deployment.cells.includes(k)?d.deployment.cells.filter(x=>x!==k):[...d.deployment.cells,k]});return}if(mode==="erase"){edit(d=>{d.placements=d.placements.filter(p=>p.cell!==k)});return}
 const cid=person("person","manualPerson");if(!cid)throw Error("配置する人物IDを選んでください");let id=$("unitId").value.trim();if(!id){do{id="unit-"+serial++}while(data.placements.some(p=>p.id===id))}
 const factionId=data.factionConfig?$("placementFaction").value:null,side=data.factionConfig?(factionId===playerFaction()?"ally":"enemy"):$("side").value,p={id,characterId:cid,side,...(data.factionConfig?{factionId,persistent:side==="ally"}:{}),cell:k,level:Number($("level").value),movementClass:$("class").value,group:side==="enemy"?$("unitGroup").value||null:null,...(side==="enemy"?{medicineCount:Number($("enemyMedicine").value),...(!$("enemySkillsEnabled").checked?{enemySkillsEnabled:false}:{}),...($("enemyWeaponTrait").value!=="standard"?{enemyWeaponTrait:$("enemyWeaponTrait").value}:{})}:{})};
 if(stageWork&&(!opened.map.effect(k,p.movementClass).canEnter||data.deployment.cells.includes(k)))throw Error("進入不可または自由出撃範囲です");
 edit(d=>{d.placements=[...d.placements.filter(x=>x.id!==id),p]});$("unitId").value="";$("enemyWeaponTrait").value="standard";$("enemySkillsEnabled").checked=true;enemyWeaponField();
}
function condition(){const type=$("groupCondition").value,ref=$("groupRef").value.trim(),n=Number($("groupValue").value);return {type,...(type==="zoneArrival"?{zoneId:$("eventZone").value.trim(),mode:$("arrivalMode").value,...($("arrivalMode").value==="count"?{count:Number($("arrivalCount").value)}:{}),...($("arrivalMode").value==="specific"?{requiredActorId:second}:{}),...(first?{actorId:first}:{})}:type==="firstAllyAttack"?(first?{actorId:first}:{}):type==="round"?{round:n}:type==="groupLoss"?{groupId:ref,percent:n}:["groupEngaged","commanderDefeated"].includes(type)?{groupId:ref}:type==="proximity"?{zoneId:ref}:type==="signal"?{signalId:ref}:{})}}
function trigger(){const type=$("trigger").value,first=person("first","manualFirst"),second=person("second","manualSecond"),n=Number($("eventValue").value);return {type,...(type==="round"?{round:n}:["factionStart","factionEnd"].includes(type)?{round:n,factionId:$("eventFaction").value}:type==="reinforcementArrival"?{waveKey:$("eventWave").value}:type==="enterZone"?{zoneId:$("eventZone").value.trim(),side:$("eventSide").value}:["beforeBattle","adjacent"].includes(type)?{first,second,directional:$("direction").checked}:type==="defeated"?{characterId:first}:type==="hpBelow"?{characterId:first,percent:n}:{})}}
const sharedWaveCells=()=>$("waveSharedCells").value.trim().split(/\s+/).filter(Boolean);
function waveSharedFields(){const shared=$("waveShared").checked;$("waveSharedForm").hidden=!shared;$("waveIndividualForm").hidden=shared;if(!shared&&$("mode").value==="waveShared")$("mode").value="inspect";$("waveSharedCount").textContent=sharedWaveCells().length+"候補マス / "+waveDraft.length+"人";}
function action(){const type=$("action").value,ref=$("actionRef").value.trim();if(type==="changeRelation")return {type,a:$("eventRelationA").value,b:$("eventRelationB").value,relation:$("eventRelationValue").value};if(type==="reinforcement"){if(!waveDraft.length)throw Error("増援個体を登録してください");return {type,required:$("waveRequired").checked,retryRounds:Number($("waveRetry").value),units:waveDraft.map(u=>{const v=copy(u);if($("waveShared").checked)delete v.cells;return v}),...($("waveShared").checked?{spawnCells:sharedWaveCells()}: {})}}if(type==="changeGoals"){const g=formGoal();if(g.type==="surviveRounds"&&$("relativeGoal").checked)g.from="event";return {type,[$("goalSide").value]:g}}return {type,...(type==="signal"?{signalId:ref}:type==="recruit"?{characterId:ref}:{path:ref})}}
function renderWave(){
 waveSharedFields();$("waveUnits").replaceChildren();for(const u of waveDraft)item("waveUnits",u.id+"｜"+(chars[u.characterId]?.name??u.characterId)+" Lv"+u.level+"｜"+u.group+"｜"+(u.cells??[]).join(" → "),[btn("編集",()=>{for(const [id,v] of Object.entries({wavePerson:u.characterId,waveId:u.id,waveLevel:u.level,waveClass:u.movementClass,waveGroup:u.group,waveCells:(u.cells??[]).join(" "),waveMedicine:u.medicineCount??0,waveWeapon:u.enemyWeaponTrait??"standard"}))$(id).value=v;$("waveSkills").checked=u.enemySkillsEnabled!==false}),btn("削除",()=>{waveDraft=waveDraft.filter(x=>x.id!==u.id);renderWave()})]);
}
function actionFields(){const t=$("action").value;$("waveForm").hidden=t!=="reinforcement";$("relationEventForm").hidden=t!=="changeRelation";$("actionRef").disabled=["reinforcement","changeGoals","changeRelation"].includes(t);if(t==="changeGoals")$("goalType").closest("details").open=true}
function loadEvent(e){
 $("eventId").value=e.id;$("eventName").value=e.name;$("trigger").value=e.trigger.type;$("once").value=e.once?"once":"repeat";const t=e.trigger;
 for(const [k,c] of [["first",t.first??t.characterId??t.actorId],["second",t.second??t.requiredActorId]]){$(k).value=chars[c]?c:"";$("manual"+k[0].toUpperCase()+k.slice(1)).value=chars[c]?"":c??""}
 $("direction").checked=!!t.directional;$("eventValue").value=t.round??t.percent??3;$("eventZone").value=t.zoneId??"";$("eventSide").value=t.side??"ally";$("arrivalMode").value=t.mode??"any";$("arrivalCount").value=t.count??2;if(t.factionId)$("eventFaction").value=t.factionId;if(t.waveKey)$("eventWave").value=t.waveKey;renderEventActions();
}
function loadWave(a){$("action").value="reinforcement";$("waveRequired").checked=a.required;$("waveRetry").value=a.retryRounds;waveDraft=copy(a.units);$("waveShared").checked=Array.isArray(a.spawnCells);$("waveSharedCells").value=(a.spawnCells??[]).join(" ");actionFields();renderWave();draw()}
function renderEventActions(){
 const id=$("eventId").value.trim(),e=data.events.find(x=>x.id===id);$("eventSelection").textContent=e?"選択中："+e.name:"新規イベント（既存イベントは一覧から選択）";$("eventMetaApply").disabled=$("eventAppend").disabled=!e;$("eventActions").replaceChildren();if(!e)return;
 const labels={dialogue:"会話",movie:"MV",signal:"合図",changeGoals:"勝敗条件変更",reinforcement:"敵増援",recruit:"人物加入（未接続）"};
 e.actions.forEach((a,i)=>{const detail=a.type==="reinforcement"&&a.units?a.units.length+"人・"+(a.required?"必須":"任意"):a.type==="changeRelation"?factionName(a.a)+" ↔ "+factionName(a.b)+" → "+relName[a.relation]:a.type==="changeGoals"?[a.victory&&"勝利",a.defeat&&"敗北"].filter(Boolean).join("・"):a.path??a.signalId??a.characterId??"";
 const move=n=>edit(d=>{const list=d.events.find(x=>x.id===id).actions;[list[i],list[i+n]]=[list[i+n],list[i]]});
 const up=btn("↑",()=>move(-1)),down=btn("↓",()=>move(1)),del=btn("削除",()=>{if(confirm("この実行内容を削除しますか？"))edit(d=>{d.events.find(x=>x.id===id).actions.splice(i,1)})});up.disabled=i===0;down.disabled=i===e.actions.length-1;del.disabled=e.actions.length===1;
 item("eventActions",(i+1)+". "+(labels[a.type]??a.type)+"｜"+detail,[up,down,...(a.type==="reinforcement"&&a.units?[btn("増援を編集",()=>loadWave(a))]:a.type==="changeRelation"?[btn("関係変更を編集",()=>{$("action").value="changeRelation";$("eventRelationA").value=a.a;$("eventRelationB").value=a.b;$("eventRelationValue").value=a.relation;actionFields()})]:[]),btn("現在の設定で置換",()=>{if(confirm("この実行内容を現在のフォーム設定で置換しますか？"))edit(d=>{d.events.find(x=>x.id===id).actions[i]=action()})}),del]);
 });
}
function addWaveUnit(){
 const id=$("waveId").value.trim(),characterId=$("wavePerson").value,level=Number($("waveLevel").value),movementClass=$("waveClass").value,group=$("waveGroup").value,cells=$("waveCells").value.trim().split(/\s+/).filter(Boolean);
 if(!/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(id)||["constructor","prototype","__proto__"].includes(id)||chars[characterId]?.faction!=="enemy"||!data.groups.some(g=>g.id===group)||!Number.isInteger(level)||level<1||level>50)throw Error("個体ID・敵人物・部隊・Lvを確認してください");
 if(!$("waveShared").checked&&(!cells.length||cells.length>20||new Set(cells).size!==cells.length||cells.some(k=>!/^\d+,\d+$/.test(k)||!opened.map.effect(k,movementClass).canEnter)))throw Error("出現候補は重複しない通行可能な1〜20マス");
 if(data.placements.some(p=>p.id===id))throw Error("初期配置と個体IDが重複");
 const medicineCount=Number($("waveMedicine").value);if(!Number.isInteger(medicineCount)||medicineCount<0||medicineCount>9)throw Error("傷薬は0〜9個");const u={id,characterId,side:"enemy",...(data.factionConfig?{factionId:data.groups.find(g=>g.id===group).factionId,persistent:false}:{}),level,movementClass,group,cells,medicineCount,enemySkillsEnabled:$("waveSkills").checked,enemyWeaponTrait:$("waveWeapon").value};const i=waveDraft.findIndex(v=>v.id===id);if(i<0&&waveDraft.length>=50)throw Error("1波50人まで");if(i<0)waveDraft.push(u);else waveDraft[i]=u;renderWave();
}
function download(x,name){const u=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function file(id,fn){$(id).onchange=guard(async()=>{const f=$(id).files[0];if(!f)return;try{if(f.size>4000000)throw Error("ファイルが大きすぎます");await fn(JSON.parse(await f.text()))}finally{$(id).value=""}})}
try{
 const [r,c]=await Promise.all([fetch("../terrain-effects/terrain-draft.json"),fetch("../../tools/character-build-v2/design-library.json")]);if(!r.ok||!c.ok)throw Error("共通データ取得失敗");await loadSharedBridges().catch(e=>console.warn("共有素材情報未取得",e));await loadLocalMasters().catch(e=>console.warn("端末素材情報未取得",e));if(stageEditToken){stageWork=await Play.readStageWork(stageEditToken);for(const t of stageWork.tiles){stageTiles.set(t.id,t);if(Object.hasOwn(t,"terrainEffectId"))masterBindings[t.id]=t.terrainEffectId}}rules=withSharedBridges(await r.json());versions=(await c.json()).entries;if(!versions.length)throw Error("人物制作版なし");
 for(const [select,id] of [["person","manualPerson"],["first","manualFirst"],["second","manualSecond"]]){const input=document.createElement("input");input.id=id;input.placeholder="未登録IDを仮指定";input.setAttribute("aria-label","未登録人物ID");$(select).parentElement.append(input);$(select).onchange=()=>{input.value="";if(select==="person"&&chars[$(select).value]){$("side").value=chars[$(select).value].faction;if(data.factionConfig){const side=$("side").value;if(side==="ally")$("placementFaction").value=playerFaction();else if($("placementFaction").value===playerFaction())$("placementFaction").value=data.factionConfig.factions.find(f=>f.control==="ai").id;factionPlacementFields()}$("class").value=chars[$(select).value].movementClass;$("enemyWeaponTrait").value="standard";$("enemySkillsEnabled").checked=true;enemyWeaponField();draw()}}}
 setOptions("enemyWeaponTrait",Object.entries(window.ValdiaCombat.weaponTraits).map(([id,v])=>[id,v.name]),"standard");$("enemyWeaponTrait").onchange=enemyWeaponField;$("side").onchange=enemyWeaponField;$("placementFaction").onchange=factionPlacementFields;
 if(stageWork){install(stageWork.stage,rules,false);$("stageWorkBar").hidden=false;for(const id of ["demo","mapFile","stageFile","ruleFile","meta"])$(id).disabled=true}else install(M.fresh(sample(),versions.find(v=>v.id==="chapter-one-roster-v7")?.id??versions.find(v=>v.id==="initial-five-v2")?.id??versions[0].id),rules,false);
 $("factionEnable").onclick=guard(enableFactions);
 $("factionAdd").onclick=guard(()=>edit(d=>{const id=$("factionId").value.trim(),name=$("factionName").value.trim(),cfg=d.factionConfig,existing=cfg.factions.find(f=>f.id===id);if(existing){existing.name=name;return}for(const f of cfg.factions)cfg.relations.push({a:f.id,b:id,relation:"neutral"});cfg.factions.push({id,name,control:"ai"});cfg.turnOrder.push(id)}));
 $("relationApply").onclick=guard(()=>edit(d=>{const a=$("relationA").value,b=$("relationB").value,r=d.factionConfig.relations.find(r=>r.a===a&&r.b===b||r.a===b&&r.b===a);if(!r)throw Error("異なる2陣営を選択してください");r.relation=$("relationValue").value}));
 $("factionSightApply").onclick=guard(()=>edit(d=>{d.factionConfig.sightRadius=Number($("factionSight").value)}));
 $("demo").onclick=guard(()=>{if(replaceAllowed()){resetTransient();install(M.fresh(sample(),$("design").value))}});
 file("mapFile",x=>{if(replaceAllowed()){resetTransient();install(M.fresh(x,$("design").value))}});file("stageFile",x=>{if(replaceAllowed()){resetTransient();install(x)}});file("ruleFile",x=>install(data,withSharedBridges(x)));
 $("meta").onclick=guard(()=>edit(d=>{d.id=$("stageId").value.trim();d.title=$("title").value.trim();d.designVersion=$("design").value;const music=$("stageBattleBgm").value;M.battleBgm(music);if(music==="default")delete d.battleBgmId;else d.battleBgmId=music}));
 $("save").onclick=guard(()=>{if(deploymentFormDraft&&!commitDeploymentForm())throw Error("自由出撃の人数を確認してからJSON保存してください");check(data,rules,true);download(data,data.id+".json");dirty=false;msg("ステージJSONを出力しました")});
 $("localSave").onclick=guard(async()=>{check(data);if(!await flushStageDraft(true))throw Error("仮保存できません。ステージJSON保存で保護してください。");msg("このブラウザに仮保存しました")});
 $("localLoad").onclick=guard(async()=>{if(!stageDraft)throw Error("仮保存を利用できません");if(!confirm("最後に保存したステージを復元しますか？"))return;clearTimeout(draftTimer);draftTimer=null;const saved=await window.ValdiaEditorDraft.readWorking(stageEditToken?Play.stageWorkKey:"stage-authoring-v2");if(!saved)throw Error("仮保存なし");await stageDraft.start();if(!$("draftStatus").textContent.includes("復元しました"))throw Error("復元できません。元データは保持しています");msg("最後の仮保存を復元しました")});
 bindStageNavigation();
 $("class").onchange=draw;
 $("playerMode").onclick=guard(()=>{$("mode").value="player";msg("青い出撃範囲をタップしてください")});$("playerClear").onclick=guard(()=>{playerChoices=[];renderPlayer();draw()});$("playerCheck").onclick=guard(()=>{try{M.validateDeployment(data,playerChoices,rules,chars,Object.keys(chars).filter(k=>chars[k].faction==="ally"));$("playerStatus").textContent="出撃決定可能（試験）"}catch(e){$("playerStatus").textContent="出撃不可: "+e.message}});
 if($("requiredPeople")){
  $("requiredPeople").addEventListener("change",commitDeploymentForm);
  $("requiredAll").onclick=()=>setRequiredPeople(true);$("requiredClear").onclick=()=>setRequiredPeople(false);
 }
 for(const id of ["min","max"]){$(id).addEventListener("input",captureDeploymentForm);$(id).addEventListener("change",commitDeploymentForm)}
 $("deployApply").onclick=guard(()=>{if(!commitDeploymentForm())throw Error("出撃人数の入力を確認してください")});
 $("alertApply").onclick=guard(()=>edit(d=>{d.alertMode=$("alert").value}));
 $("groupApply").onclick=guard(()=>edit(d=>{const id=$("groupId").value,p=$("profile").value,g={id,name:$("groupName").value.trim()||id+"部隊",...(d.factionConfig?{factionId:$("groupFaction").value}:{}),start:{mode:"all",delayRounds:Number($("delay").value),conditions:[condition()]},mission:{...(d.groups.find(x=>x.id===id)?.mission??{})}};if(p)g.mission.profile=p;else delete g.mission.profile;d.groups=[...d.groups.filter(x=>x.id!==id),g]}));
 $("reliefActor").onchange=renderRelief;$("reliefApply").onclick=guard(()=>edit(d=>{const g=d.groups.find(g=>g.id===$("reliefActor").value);if(!g)throw Error("救援する部隊を選択");g.mission??={};const target=$("reliefTarget").value;if(target){g.mission.reliefGroupId=target;g.mission.reliefRadius=Number($("reliefRadius").value)}else{delete g.mission.reliefGroupId;delete g.mission.reliefRadius}}));
 $("groupJsonApply").onclick=guard(()=>edit(d=>{d.groups=JSON.parse($("groupJson").value)}));
 $("zoneApply").onclick=guard(()=>{const z={id:$("zoneId").value.trim(),name:$("zoneName").value.trim(),cells:[...zoneCells]};edit(d=>{d.zones=[...d.zones.filter(x=>x.id!==z.id),z]});zoneCells.clear();draw()});
 $("bridgeSettingsApply").onclick=guard(()=>edit(d=>{const cells=$("bridgeAllowedCells").value.trim().split(/\s+/).filter(Boolean);d.bridgeSkills={allyEnabled:$("bridgeAllyEnabled").checked,...(cells.length?{allowedCells:cells}:{})}}));
 $("goalType").onchange=goalFormFields;
 $("goalUseCell").onclick=guard(()=>{if(!selected)throw Error("マップで地点を選択してください");$("goalCell").value=selected});
 $("goalFormApply").onclick=guard(()=>{const next=formGoal(),side=$("goalSide").value,join=$("goalJoin").value;edit(d=>{d[side]=join==="replace"?next:d[side].type===join?{type:join,goals:[...d[side].goals,next]}:{type:join,goals:[d[side],next]}})});
 $("goalApply").onclick=guard(()=>{const g=JSON.parse($("goals").value);edit(d=>{d.victory=g.victory;d.defeat=g.defeat})});
 $("action").onchange=actionFields;actionFields();$("eventId").oninput=renderEventActions;
 $("wavePerson").onchange=()=>{if(chars[$("wavePerson").value])$("waveClass").value=chars[$("wavePerson").value].movementClass};
 $("wavePick").onclick=guard(()=>{$("mode").value="inspect";msg("マップをタップして候補地点を選択してください（配置変更なし）")});
 $("waveUseCell").onclick=guard(()=>{if(!selected)throw Error("マップで地点を選択してください");const cells=$("waveCells").value.trim().split(/\s+/).filter(Boolean);if(!cells.includes(selected))cells.push(selected);$("waveCells").value=cells.join(" ")});
 $("waveShared").onchange=()=>{waveSharedFields();draw()};$("waveSharedCells").oninput=()=>{waveSharedFields();draw()};$("waveSharedPick").onclick=guard(()=>{$("mode").value="waveShared";msg("マップをタップして共通候補地を追加・解除。金色のマスが候補です");draw();$("board").scrollIntoView({block:"center"})});$("waveSharedDone").onclick=guard(()=>{$("mode").value="inspect";$("waveForm").scrollIntoView({block:"start"})});$("waveSharedClear").onclick=guard(()=>{$("waveSharedCells").value="";waveSharedFields();draw()});$("waveAddUnit").onclick=guard(addWaveUnit);$("waveClear").onclick=guard(()=>{waveDraft=[];$("waveSharedCells").value="";renderWave();draw()});
 $("eventApply").onclick=guard(()=>{const id=$("eventId").value.trim()||"event-"+Date.now();if(data.events.some(x=>x.id===id))throw Error("既存IDです。実行内容の追加・置換または詳細JSONを使ってください");edit(d=>{d.events.push({id,name:$("eventName").value.trim(),once:$("once").value==="once",trigger:trigger(),actions:[action()]})});$("eventId").value=id;renderEventActions()});
 $("eventMetaApply").onclick=guard(()=>edit(d=>{const e=d.events.find(x=>x.id===$("eventId").value.trim());if(!e)throw Error("イベントを選択してください");e.name=$("eventName").value.trim();e.once=$("once").value==="once";e.trigger=trigger()}));
 $("eventAppend").onclick=guard(()=>edit(d=>{const e=d.events.find(x=>x.id===$("eventId").value.trim());if(!e)throw Error("追加先イベントIDを入力してください");e.actions.push(action())}));
 $("eventJsonApply").onclick=guard(()=>edit(d=>{d.events=JSON.parse($("eventJson").value)}));$("check").onclick=guard(()=>{const v=check(data,rules,true);msg("検証完了：警告 "+v.warnings.length+" 件")});
 await startStageDraft();
 if(stageWork){const navigate=async(test)=>{if(deploymentFormDraft&&!commitDeploymentForm())throw Error("出撃人数を確認してください");if(test)check(data,rules,true);document.body.inert=true;try{if(!await flushStageDraft(true))throw Error("配置の仮保存に失敗しました");const opts={stage:data,tiles:stageWork.tiles,scenarioToken:stageWork.scenarioToken,stageEditToken,base:baseUrl,animatedGpu:stageWork.animatedGpu,from:"stage"};const url=test?await Play.launch(opts):Play.returnUrl({...opts,from:"editor"},baseUrl);location.assign(url)}catch(e){document.body.inert=false;throw e}};const go=async test=>{try{await navigate(test)}catch(e){msg(e.message);alert(e.message)}};$("stageWorkTest").onclick=()=>go(true);$("stageWorkBack").onclick=()=>go(false);window.addEventListener("pageshow",()=>{document.body.inert=false});$("mode").value="place";draw()}
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&draftPending)flushStageDraft()});
 window.addEventListener("pagehide",()=>{if(draftPending)flushStageDraft()});
 window.addEventListener("beforeunload",e=>{if(draftPending||dirty){e.preventDefault();e.returnValue=""}});
}catch(e){msg("起動失敗: "+e.message)}
})();
