(function(root){"use strict";
const clone=x=>JSON.parse(JSON.stringify(x)),need=(x,m)=>{if(!x)throw Error(m)},id=x=>typeof x==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(x),safe=x=>typeof x==="string"&&/^stages\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(x),phases={before:"戦闘前",start:"ステージ開始時",firstAttack:"味方の初回攻撃前",afterFirstBattle:"味方の初回攻撃後",zoneArrival:"指定区域への到達",round:"指定ターン",arrival:"増援出現時",event:"既存イベント連動",victory:"勝利後",defeat:"敗北後",unused:"使用先未設定"};
const musicModel=typeof module==="object"&&module.exports?require("../../workbench/stage-editor/model.js"):root.ValdiaStage;
const chapter1="stage-01-night-forest-ambush",prefix="stages/"+chapter1+"/";
const firstActors=[["mira","ミラ"],["gareth","ガレス"],["gina","ジーナ"],["lucas","ルーカス"],["felix","フェリックス"],["","共通会話（個別案がない場合）"]];
function initial(){return {version:1,designVersion:"chapter-one-roster-v7",selected:chapter1,chapters:[{id:chapter1,title:"第1章：ローデンの亡霊",stage:null}],scenes:[["pre","before","章前会話（未採用案）"],["victory","victory","勝利後会話（未採用案）"],["defeat","defeat","敗北後会話（未採用案）"]].map(([k,phase,title])=>({id:"ch1-"+k,chapter:chapter1,title,type:"dialogue",phase,round:1,adopted:false,source:prefix+"dialogue-"+k+"-draft.json"}))}}
function validate(x){need(x?.version===1&&id(x.designVersion)&&Array.isArray(x.chapters)&&x.chapters.length>0&&Array.isArray(x.scenes),"管理データ形式不正");const ids=new Set();for(const c of x.chapters){need(id(c.id)&&typeof c.title==="string"&&c.title.trim()&&!ids.has(c.id),"章ID・名称不正");ids.add(c.id);if(c.stage){need(c.stage.schema==="valdia-stage-draft"&&c.stage.version===1&&c.stage.id===c.id&&Array.isArray(c.stage.events)&&c.stage.map,"ステージ形式・章ID不一致");musicModel.validateFactionBgm(c.stage)}}need(ids.has(x.selected),"選択章不正");x=clone(x);const seen=new Set();for(const s of x.scenes){const sample={ "ch1-pre":"before","ch1-victory":"victory","ch1-defeat":"defeat"}[s.id];if(s.adopted===undefined){s.adopted=!(sample&&s.source===prefix+"dialogue-"+s.id.slice(4)+"-draft.json");if(!s.adopted&&s.chapter===chapter1&&s.phase==="unused")s.phase=sample}need(typeof s.adopted==="boolean","採用状態不正");if(s.phase==="round"){s.timing??="round";need(["round","factionStart","factionEnd"].includes(s.timing)&&(s.timing==="round"||id(s.factionId)),"ターン設定不正")}if(s.phase==="zoneArrival"){s.actorId??="";need(id(s.zoneId)&&["any","specific","count","all"].includes(s.mode)&&(s.actorId===""||id(s.actorId))&&(s.mode!=="specific"||id(s.requiredActorId))&&(s.mode!=="count"||Number.isInteger(s.count)&&s.count>=1&&s.count<=50),"区域到達条件不正")}if(s.phase==="firstAttack"){s.actorId??="";need(s.actorId===""||id(s.actorId),"初回攻撃者指定不正")}if(s.phase==="arrival")need(typeof s.waveKey==="string"&&/^[a-zA-Z0-9_-]+\/\d+$/.test(s.waveKey),"増援指定不正");if(s.phase==="event")need(id(s.eventId),"イベント指定不正");need(id(s.id)&&!seen.has(s.id)&&ids.has(s.chapter)&&typeof s.title==="string"&&s.title.trim()&&["dialogue","movie"].includes(s.type)&&Object.hasOwn(phases,s.phase)&&Number.isInteger(s.round)&&s.round>=1&&s.round<=9999&&(!s.source||safe(s.source))&&(!s.type.includes("movie")||s.source),"シーン形式不正");seen.add(s.id)}return clone(x)}
function planStageImport(raw,chapter,designVersion,{allowDraftId=false}={}){
 need(raw?.schema==="valdia-stage-draft"&&raw.version===1&&raw.status==="draft"&&id(raw.id)&&raw.map?.format==="valdia-hex-map"&&raw.map.version===3&&Array.isArray(raw.events)&&Array.isArray(raw.placements)&&raw.deployment,"ステージJSONではありません。「ステージJSON保存」で出力したファイルを選んでください。");
 need(raw.designVersion===designVersion,"人物制作版が不一致です。必要："+designVersion+" ／ ファイル："+(raw.designVersion??"なし"));
 need(raw.id===chapter||(allowDraftId&&raw.id==="stage-draft"),"ステージIDが不一致です。必要："+chapter+" ／ ファイル："+raw.id);
 const stage=clone(raw);stage.id=chapter;musicModel.validateFactionBgm(stage);return stage
}
function mergeFactionMusic(stage,previous){
 if(!previous)return stage;
 const priorIds=new Set(musicModel.turnFactions(previous).map(f=>f.id));
 for(const f of musicModel.turnFactions(stage)){
  if(priorIds.has(f.id))stage=musicModel.setFactionBgm(stage,f.id,previous.factionBgmIds?.[f.id]??"auto");
 }
 return stage
}
function musicRegistration(c){
 need(c?.stage&&c.stage.id===c.id,"先にステージを取り込んでください");
 musicModel.validateFactionBgm(c.stage);
 return {schema:"valdia-faction-bgm-registration-request",version:1,operation:"review-before-register",stageId:c.id,factionIds:musicModel.turnFactions(c.stage).map(f=>f.id),factionBgmIds:clone(c.stage.factionBgmIds??{})};
}
function addSharedMovie(x,s){need(s?.type==="movie"&&s.adopted===true&&s.phase==="before"&&safe(s.source),"共有映像の形式不正");need(x.chapters.some(c=>c.id===s.chapter),"対象章がありません");const existing=x.scenes.find(v=>v.chapter===s.chapter&&v.source===s.source);if(existing)return false;need(!x.scenes.some(v=>v.id===s.id),"シーンID重複");const i=x.scenes.findIndex(v=>v.chapter===s.chapter&&v.phase==="before");x.scenes.splice(i<0?x.scenes.length:i,0,clone(s));return true}
function planFirstAttackImport(x,b,validateProject){const next=validate(x);need(b?.schema==="valdia-first-attack-bundle"&&b.version===1&&id(b.bundleId)&&b.chapter===next.selected&&Array.isArray(b.entries)&&b.entries.length>0&&b.entries.length<=5,"初回攻撃一括JSONまたは対象章が不正");const seen=new Set(),writes=[];let skipped=0;for(const e of b.entries){need(e&&firstActors.some(([k])=>k&&k===e.actorId)&&!seen.has(e.actorId),"攻撃者指定が不正または重複");seen.add(e.actorId);const p=validateProject(e.project);need(p.lines?.length>0,"会話が空です");const sceneId="batch-"+next.selected+"-"+b.bundleId+"-"+e.actorId;need(id(sceneId),"一括登録IDが長すぎます");const old=next.scenes.find(s=>s.id===sceneId);if(old){need(old.chapter===next.selected&&old.phase==="firstAttack"&&old.actorId===e.actorId,"一括登録IDが競合しています");skipped++;continue}const s={id:sceneId,chapter:next.selected,title:p.title||firstActors.find(([k])=>k===e.actorId)[1]+" 初回攻撃",type:"dialogue",phase:"firstAttack",actorId:e.actorId,round:1,source:"",adopted:!next.scenes.some(v=>included(v)&&v.type==="dialogue"&&v.chapter===next.selected&&v.phase==="firstAttack"&&(v.actorId??"")===e.actorId)};next.scenes.push(s);writes.push({s,p})}return {next:validate(next),writes,skipped}}
function included(s){return s.phase!=="unused"&&s.adopted===true}
function adopt(x,sceneId,exclusive=true){const s=x.scenes.find(v=>v.id===sceneId);need(s&&s.phase!=="unused","使用場所を指定してください");if(exclusive&&s.type==="dialogue")for(const v of x.scenes){if(v.id!==s.id&&v.type==="dialogue"&&samePlace(v,s))v.adopted=false} s.adopted=true}
function removeScene(x,sceneId){const next=validate(x),i=next.scenes.findIndex(v=>v.id===sceneId);need(i>=0,"対象の会話案がありません");need(next.scenes[i].type==="dialogue","会話案だけ削除できます");next.scenes.splice(i,1);return next}
function roundGroups(rows){const groups=new Map();for(const s of rows)if(s.phase==="round"){if(!groups.has(s.round))groups.set(s.round,[]);groups.get(s.round).push(s)}return [...groups].sort((a,b)=>a[0]-b[0])}
function zoneKey(s){return [s.zoneId,s.mode,s.mode==="count"?s.count:s.mode==="specific"?s.requiredActorId:"",s.actorId??""].join("/")}
function samePlace(a,b){return a.chapter===b.chapter&&a.phase===b.phase&&(a.phase!=="round"||a.round===b.round&&(a.timing??"round")===(b.timing??"round")&&((a.timing??"round")==="round"||a.factionId===b.factionId))&&(a.phase!=="zoneArrival"||zoneKey(a)===zoneKey(b))&&(a.phase!=="firstAttack"||(a.actorId??"")===(b.actorId??""))&&(a.phase!=="arrival"||a.waveKey===b.waveKey)&&(a.phase!=="event"||a.eventId===b.eventId)}
function triggerFor(s){if(s.phase==="afterFirstBattle")return {type:"afterFirstAllyBattle"};return s.phase==="start"?{type:"stageStart"}:s.phase==="zoneArrival"?{type:"zoneArrival",zoneId:s.zoneId,mode:s.mode,...(s.mode==="specific"?{requiredActorId:s.requiredActorId}:{}),...(s.mode==="count"?{count:s.count}:{}),...(s.actorId?{actorId:s.actorId}:{})}:s.phase==="firstAttack"?{type:"firstAllyAttack",...(s.actorId?{actorId:s.actorId}:{})}:s.phase==="arrival"?{type:"reinforcementArrival",waveKey:s.waveKey}:s.timing&&s.timing!=="round"?{type:s.timing,round:s.round,factionId:s.factionId}:{type:"round",round:s.round}}
function wavesFor(stage){return (stage?.events??[]).flatMap(e=>e.actions.flatMap((a,i)=>a.type==="reinforcement"&&Array.isArray(a.units)?[[e.id+"/"+i,e.name+" / 増援 "+(i+1)]]:[]))}
function scenePath(s){return "stages/"+s.chapter+"/scenes/"+s.id+".json"}
function buildRequest(x,projects,validateStory,validateDialogue){x=validate(x);const files={},manifest={id:"valdia-main",designVersion:x.designVersion,stageIds:x.chapters.map(c=>c.id),stageFiles:{},stageScenes:{}};
 for(const c of x.chapters){need(c.stage,c.title+"：ステージJSONが未登録");need(c.stage.designVersion===x.designVersion,c.title+"：人物制作版が不一致");const stage=clone(c.stage),path="stages/"+c.id+"/stage.json";if(c.id===chapter1&&x.alarmListed&&!x.scenes.some(s=>s.chapter===chapter1&&s.id==="ch1-enemy-alarm"&&s.phase==="afterFirstBattle"&&s.source===alarmPath&&included(s))){
   // Replace only the managed alarm, retaining any extra actions attached to it.
   for(const e of stage.events)if(e.id==="ch1-enemy-alarm"&&e.trigger.type==="afterFirstAllyBattle")e.actions=e.actions.filter(a=>a.path!==alarmPath);
   stage.events=stage.events.filter(e=>e.id!=="ch1-enemy-alarm"||e.actions.length)
  }
  manifest.stageFiles[c.id]=path;const lists={before:[],victory:[],defeat:[]};
  for(const s of x.scenes.filter(s=>s.chapter===c.id&&included(s))){const project=projects[s.id],ref=project?(s.id==="ch1-enemy-alarm"&&s.source===alarmPath?alarmPath:scenePath(s)):s.source;need(ref,s.title+"：会話を保存してください");if(project){need(s.type==="dialogue","会話以外の端末データ不正");files[ref]=clone(validateDialogue(project))}const action={type:s.type,path:ref};
   if(s.id==="ch1-enemy-alarm"&&s.phase==="afterFirstBattle"&&ref===alarmPath&&stage.events.some(e=>e.id===s.id&&e.trigger.type==="afterFirstAllyBattle"&&e.actions.some(a=>a.path===ref)))continue;
   if(Object.hasOwn(lists,s.phase))lists[s.phase].push(action);else if(s.phase==="event"){const target=stage.events.find(e=>e.id===s.eventId);need(target,s.title+"：連動イベントがありません");need(target.actions.length<20,s.title+"：イベント実行内容上限");target.actions.push(action)}else{if(s.phase==="zoneArrival")need((stage.zones??[]).some(z=>z.id===s.zoneId),s.title+"：到達区域がありません");if(s.phase==="arrival")need(wavesFor(stage).some(([k])=>k===s.waveKey),s.title+"：連動増援がありません");if(s.phase==="round"&&s.timing!=="round")need((stage.factionConfig?.factions??[{id:"ally"},{id:"enemy"}]).some(f=>f.id===s.factionId),s.title+"：陣営がありません");const eid=s.id==="ch1-enemy-alarm"&&s.source===alarmPath?"ch1-enemy-alarm":"scenario-"+s.id.slice(-55);need(!stage.events.some(e=>e.id===eid),"既存イベントID重複："+eid);stage.events.push({id:eid,name:s.title,once:true,trigger:triggerFor(s),actions:[action]})}}
  manifest.stageScenes[c.id]=lists;files[path]=stage;
 }files["stages/story-manifest.json"]=validateStory(manifest);return {schema:"valdia-scenario-registration-request",version:1,operation:"review-before-register",files};
}
const alarmPath=prefix+"scenes/ch1-alarm.json";
function withAlarm(raw){
 const x=validate(raw);
 if(x.alarmListed||!x.chapters.some(c=>c.id===chapter1))return x;
 if(!x.scenes.some(s=>s.source===alarmPath||s.id==="ch1-enemy-alarm")){
  const adopted=!x.scenes.some(s=>s.chapter===chapter1&&s.phase==="afterFirstBattle"&&s.type==="dialogue"&&included(s));
  x.scenes.push({id:"ch1-enemy-alarm",chapter:chapter1,title:"第1章・敵襲",phase:"afterFirstBattle",type:"dialogue",round:1,source:alarmPath,adopted})
 }
 x.alarmListed=true;
 return validate(x)
}
function registeredRows(story,stage){
 const chapter=stage.id,lists=story.stageScenes[chapter]??{},rows=[],counts=new Map();
 function add(actions,place,label){
  (actions??[]).forEach((a,i)=>{
   if(!["dialogue","movie"].includes(a.type))return;
   const key=chapter+"/"+place+"/"+i;
   const base=String(a.path).split("/").pop().replace(/\.json$/,"");
   const scene=a.path===alarmPath?"ch1-enemy-alarm":base;
   rows.push({key,scene,source:a.path,type:a.type,label});
   counts.set(a.path,(counts.get(a.path)??0)+1)
  })
 }
 add(lists.before,"before","戦闘前");
 for(const e of stage.events){
  const t=e.trigger,who=firstActors.find(([k])=>k===t.actorId)?.[1];
  const label=t.type==="firstAllyAttack"?"初回攻撃前・"+(who||t.actorId||"共通"):t.type==="afterFirstAllyBattle"?"初回攻撃後":t.type==="stageStart"?"ステージ開始":e.name||e.id;
  add(e.actions,"event/"+e.id,label)
 }
 add(lists.victory,"victory","勝利後");add(lists.defeat,"defeat","敗北後");
 return rows.map(r=>({...r,uses:counts.get(r.source)}))
}
function mount(){const $=id=>document.getElementById(id),runtime=root.ValdiaDialogue.create({baseUrl:new URL("../../",location.href).href});let data=withAlarm(initial()),generation=0,stageImportBusy=false;const firstAttackOpen=new Set();const msg=t=>$("message").textContent=t,selected=()=>data.chapters.find(c=>c.id===data.selected),key=s=>"adv-dialogue:scenario:"+s.id;
 const make=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e},button=(t,fn)=>{const b=make("button",t);b.type="button";b.onclick=fn;return b},opt=(v,t)=>{const o=make("option",t);o.value=v;return o},download=(x,name)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:"application/json"})),a=make("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 const draft=root.ValdiaEditorDraft.create({key:"scenario-manager-v1",snapshot:()=>data,restore:x=>{data=withAlarm(x)},notice:t=>$("draftStatus").textContent=t,reset:()=>{}});
 async function persist(){data=validate(data);return draft.save()}async function change(fn){try{const next=clone(data);fn(next);data=validate(next);if(!await persist())msg("端末保存できません。バックアップを出力してください。");render()}catch(e){msg(e.message)}}
 const mapBridge=root.ValdiaScenarioMap,mapToken=()=>new URLSearchParams(location.search).get("scenarioMap");
 async function publishedStage(chapter){const get=async path=>{need(safe(path),"本編ステージのパス不正");const r=await fetch(new URL("../../"+path,location.href),{cache:"no-store"});need(r.ok,"本編データを取得できません");return r.json()};const manifest=await get("stages/story-manifest.json"),path=manifest.stageFiles?.[chapter];need(path,"この章はまだ本編に登録されていません。先にステージを取り込んでください");return get(path)}
 async function openChapterMap(){const main=document.querySelector("main");main.inert=true;try{const c=selected();need(await persist(),"管理データを仮保存できません");let token=mapToken();if(token){const old=await mapBridge.read(token);if(old.chapter===c.id&&!old.resultMap){location.assign("../hex-map-editor/?scenarioMap="+encodeURIComponent(token));return}need(!old.resultMap,"前回のマップ反映が保留中です。元データを確認してください。")}const stage=c.stage||planStageImport(await publishedStage(c.id),c.id,data.designVersion);token=uid();await mapBridge.create(token,{version:1,chapter:c.id,local:!!c.stage,stage:clone(stage)});history.replaceState(null,"","?scenarioMap="+encodeURIComponent(token));location.assign("../hex-map-editor/?scenarioMap="+encodeURIComponent(token))}catch(e){stageImportNotice("マップ編集を開けません："+e.message,true)}finally{main.inert=false}}
 async function receiveChapterMap(){const token=mapToken();if(!token)return;const prior=data,main=document.querySelector("main");main.inert=true;try{const s=await mapBridge.read(token);if(!s.resultMap){stageImportNotice("マップ編集中です。「この章のマップを編集」で再開できます。");return}const c=data.chapters.find(x=>x.id===s.chapter);need(c,"対象の章がありません");const current=c.stage||planStageImport(await publishedStage(c.id),c.id,data.designVersion);const work=await root.ValdiaDraftPlaytest.scenarioWork(s.stage,{scenarioToken:token});const updated=mapBridge.replaceMap(work?.stage||s.stage,s.resultMap);if(!mapBridge.same(current,updated)){need(mapBridge.same(current,s.stage),"編集元のステージが別画面で変更されました。上書きせず保護しました。");const next=clone(data);next.selected=c.id;next.chapters.find(x=>x.id===c.id).stage=updated;data=validate(next);need(await persist(),"端末保存に失敗しました。マップ編集画面に戻ってJSONも保存できます。")}history.replaceState(null,"",location.pathname);render();stageImportNotice("マップを端末に仮保存しました。配置・イベントの仮保存も反映。本編・共同保管庫は未変更。")}catch(e){data=prior;render();stageImportNotice("マップ反映を保留："+e.message,true)}finally{main.inert=false}}
 $("chapterMapEdit").onclick=openChapterMap;
 $("chapterPlaytest").onclick=async()=>{const main=document.querySelector("main");main.inert=true;try{const c=selected();need(!mapToken(),"編集中のマップはマップエディタの「編集中のマップでテスト」から開いてください");need(await persist(),"管理データを仮保存できません");const original=c.stage||planStageImport(await publishedStage(c.id),c.id,data.designVersion),base=new URL("../../",location.href),play=root.ValdiaDraftPlaytest;const work=await play.scenarioWork(original);const stage=work?.stage||original,tiles=work?.tiles||await play.readLocalTiles(stage.map,base);const url=await play.launch({stage,tiles,from:"scenario",base});location.assign(url)}catch(e){stageImportNotice("テスト開始できません："+e.message,true)}finally{main.inert=false}};
 async function deleteScene(s){if(!data.scenes.some(v=>v.id===s.id))return;const warning=included(s)?"本採用中の会話です。今後の登録対象からも外れます。\n":"";if(!confirm(warning+"「"+s.title+"」を会話一覧から削除しますか？\n他の会話・画像・GitHub原本は変更しません。"))return;const main=document.querySelector("main"),previous=data;main.inert=true;try{data=removeScene(data,s.id);if(!await persist())throw Error("削除を保存できませんでした。元の一覧を保持しました。");render();$("draftStatus").textContent="会話案を削除しました："+s.title}catch(e){data=previous;render();alert(e.message)}finally{main.inert=false}}
 function uid(){return "s-"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2))}
 function link(s){const p=new URLSearchParams({scene:s.id,title:s.title});if(s.source)p.set("source",s.source);return "../dialogue-editor/?"+p}
 function open(s){location.href=link(s)}
 function newScene(type="dialogue",source=""){const title=$("sceneTitle").value.trim();need(title,"シーン名を入力してください");const phase=$("phase").value,round=phase==="round"?Number($("round").value):1;return {id:uid(),chapter:data.selected,title,type,phase,round,source,adopted:type==="movie"}}
 async function createAt(phase,fixedRound,settings={}){let round=1;if(phase==="round"){if(fixedRound!==undefined)round=fixedRound;else{const answer=prompt("何ターン目？","3");if(answer===null)return;round=Number(answer)}if(!Number.isInteger(round)||round<1||round>9999){alert("1〜9999の整数を入力してください");return}}const label=phase==="round"?"第"+round+"ターン":phases[phase];const title=prompt(label+"の会話案の名前",label+" 案 "+(data.scenes.filter(v=>v.chapter===data.selected&&v.phase===phase&&(phase!=="round"||v.round===round)).length+1));if(!title?.trim())return;try{const s={id:uid(),chapter:data.selected,title:title.trim(),type:"dialogue",phase,round,source:"",adopted:false,...settings},next=clone(data);next.scenes.push(s);data=validate(next);if(await persist())open(s);else msg("端末保存に失敗しました。")}catch(e){msg(e.message);alert(e.message)}}
 async function importFirstAttack(f){if(!f)return;const main=document.querySelector("main"),previous=data;main.inert=true;try{const plan=planFirstAttackImport(data,JSON.parse(await f.text()),p=>runtime.validate(p));if(!plan.writes.length){msg("すでに登録済みです。既存会話は変更しません。");return}if(!confirm(plan.writes.length+"件の会話を初回攻撃時に追加します。既存の本採用案は保持し、競合する新案は候補になります。よろしいですか？"))return;for(const {s,p} of plan.writes){const d=root.ValdiaEditorDraft.create({key:key(s),snapshot:()=>({project:p,index:0}),restore:()=>{},notice:msg,reset:()=>{},rootNode:null});await d.start();need(await d.save(),"会話保存失敗")}data=plan.next;need(await persist(),"章一覧の保存失敗");firstAttackOpen.add(data.selected);render();msg(plan.writes.length+"件追加・"+plan.skipped+"件登録済み。既存会話は保持しました。")}catch(e){data=previous;render();msg(e.message);alert(e.message)}finally{main.inert=false}}
 async function readProject(s){const d=await root.ValdiaEditorDraft.readWorking(key(s));return d?.project?runtime.validate(d.project):null}
 function factionOptions(c){return c.stage?.factionConfig?.factions?.map(f=>[f.id,f.name])??[["ally","味方"],["enemy","敵"]]}function timingLabel(s){if(s.phase==="round"&&s.timing&&s.timing!=="round"){const c=data.chapters.find(c=>c.id===s.chapter);return " / "+(factionOptions(c).find(([k])=>k===s.factionId)?.[1]??s.factionId)+(s.timing==="factionStart"?"開始時":"終了時")}if(s.phase==="zoneArrival")return " / "+s.zoneId+" / "+({any:"誰か1人",specific:"特定人物 "+s.requiredActorId,count:s.count+"人",all:"生存味方全員"}[s.mode])+" / "+(firstActors.find(([k])=>k===(s.actorId??""))?.[1]??s.actorId);if(s.phase==="firstAttack")return " / "+(firstActors.find(([k])=>k===(s.actorId??""))?.[1]??s.actorId);if(s.phase==="arrival")return " / "+s.waveKey;if(s.phase==="event")return " / "+s.eventId;return ""}
 function timingControls(box,c,n){const line=make("div");line.className="row";const t=make("select"),f=make("select");for(const [k,v] of [["round","全体ターン開始"],["factionStart","陣営のターン開始"],["factionEnd","陣営のターン終了"]])t.append(opt(k,v));for(const [k,v] of factionOptions(c))f.append(opt(k,v));f.hidden=true;t.onchange=()=>f.hidden=t.value==="round";line.append(t,f,button(n===undefined?"＋ 指定ターンを追加":"＋ 会話案を作る",()=>createAt("round",n,{timing:t.value,...(t.value==="round"?{}:{factionId:f.value})})));box.append(line)}
 function zoneControls(box,c){const zones=c.stage?.zones??[];if(!zones.length){box.append(make("p","ステージ制作エディタで区域を作成し、ステージJSONを取り込むと選べます。"));return}const grid=make("div");grid.className="grid";const z=make("select"),mode=make("select"),required=make("select"),actor=make("select"),n=make("input");for(const a of zones)z.append(opt(a.id,a.name+"（"+a.id+"）"));for(const [k,v] of [["any","誰か1人"],["specific","特定人物"],["count","指定人数"],["all","生存味方全員"]])mode.append(opt(k,v));for(const [k,v] of firstActors){actor.append(opt(k,v));if(k)required.append(opt(k,v))}actor.value="";n.type="number";n.min="1";n.max="50";n.value="2";const label=(t,el)=>{const l=make("label",t);l.append(el);return l},rl=label("到達する人物",required),nl=label("必要人数",n);const sync=()=>{rl.hidden=mode.value!=="specific";nl.hidden=mode.value!=="count"};mode.onchange=sync;sync();grid.append(label("到達区域",z),label("到達条件",mode),rl,nl,label("最後に到達した人物の会話分岐",actor));box.append(grid,button("＋ 区域到達の会話案を作る",()=>createAt("zoneArrival",undefined,{zoneId:z.value,mode:mode.value,actorId:actor.value,...(mode.value==="specific"?{requiredActorId:required.value}:{}),...(mode.value==="count"?{count:Number(n.value)}:{})}))) }
 function eventControls(box,c,phase){const opts=phase==="arrival"?wavesFor(c.stage):(c.stage?.events??[]).map(e=>[e.id,e.name]);if(!opts.length){box.append(make("p","ステージ制作でイベントを登録し、ステージJSONを取り込むと選べます。"));return}const select=make("select");for(const [k,v] of opts)select.append(opt(k,v));box.append(select,button("＋ 連動する会話案を作る",()=>createAt(phase,undefined,phase==="arrival"?{waveKey:select.value}:{eventId:select.value})))}
 function sceneRow(s,box,token){const row=make("div");row.className="scene";const head=make("strong",s.title);const mark=make("span",included(s)?"本採用":"候補・未採用");mark.className=included(s)?"adoptedTag":"candidateTag";row.append(head,mark,make("p",phases[s.phase]+(s.phase==="round"?" "+s.round+"ターン":"")+timingLabel(s)+" ｜ "+(s.type==="movie"?"映像":"会話")));const status=make("p","保存状況確認中…");status.className="status";row.append(status);if(s.type==="dialogue")readProject(s).then(p=>{if(token===generation)status.textContent=p?"端末保存済み（未登録の編集版）・"+p.lines.length+"台詞":s.source?"GitHub参照あり（元データ）":"未制作"}).catch(e=>{status.textContent="保存確認失敗："+e.message});else status.textContent="登録済み参照（内容未検証）";
 const controls=make("div");controls.className="row";controls.append(button("名称変更",()=>{const title=prompt("シーン名",s.title);if(title?.trim())change(x=>x.scenes.find(v=>v.id===s.id).title=title.trim())}));if(s.type==="dialogue")controls.append(button("会話を開く",()=>open(s)));else{const a=make("a","映像エディタ");a.href="../movie-editor/";a.className="btn";controls.append(a)}controls.append(button("↑",()=>change(x=>{const i=x.scenes.findIndex(v=>v.id===s.id);const j=x.scenes.slice(0,i).findLastIndex(v=>samePlace(v,s));if(j>=0)[x.scenes[j],x.scenes[i]]=[x.scenes[i],x.scenes[j]]})),button("↓",()=>change(x=>{const i=x.scenes.findIndex(v=>v.id===s.id);const j=x.scenes.findIndex((v,k)=>k>i&&samePlace(v,s));if(j>=0)[x.scenes[j],x.scenes[i]]=[x.scenes[i],x.scenes[j]]})));row.append(controls);if(s.phase!=="unused"){const actions=make("div");actions.className="row adoption";if(included(s))actions.append(button("採用を取り消す",()=>change(x=>x.scenes.find(v=>v.id===s.id).adopted=false)));else{const b=button("この案を本採用",()=>{const other=data.scenes.filter(v=>included(v)&&v.type==="dialogue"&&s.type==="dialogue"&&samePlace(v,s));if(other.length&&!confirm("現在の採用会話を候補に戻して、この案に切り替えますか？"))return;change(x=>adopt(x,s.id))});b.className="primary";actions.append(b)}row.append(actions)}
 const details=make("details");details.append(make("summary","使用場所・詳細設定"));if(s.phase!=="unused"&&!included(s)&&s.type==="dialogue")details.append(button("連続再生の会話として追加採用",()=>change(x=>adopt(x,s.id,false))));
 const grid=make("div");grid.className="grid";const ch=make("select"),phase=make("select"),r=make("input");for(const c of data.chapters)ch.append(opt(c.id,c.title));for(const [k,v] of Object.entries(phases))if(!["arrival","event","firstAttack","zoneArrival"].includes(k)||s.phase===k)phase.append(opt(k,v));ch.value=s.chapter;phase.value=s.phase;r.type="number";r.min="1";r.max="9999";r.value=s.round;const t=make("select"),f=make("select");for(const [k,v] of [["round","全体ターン開始"],["factionStart","陣営のターン開始"],["factionEnd","陣営のターン終了"]])t.append(opt(k,v));t.value=s.timing??"round";function refreshPlace(){const cc=data.chapters.find(v=>v.id===ch.value),old=f.value||s.factionId;f.replaceChildren(...factionOptions(cc).map(([k,v])=>opt(k,v)));if(Array.from(f.options).some(o=>o.value===old))f.value=old;r.hidden=t.hidden=phase.value!=="round";f.hidden=phase.value!=="round"||t.value==="round"}ch.onchange=phase.onchange=t.onchange=refreshPlace;refreshPlace();grid.append(ch,phase,r,t,f,button("使用場所を変更",()=>change(x=>{const v=x.scenes.find(v=>v.id===s.id);v.chapter=ch.value;v.phase=phase.value;v.round=phase.value==="round"?Number(r.value):1;if(v.phase!==s.phase){delete v.timing;delete v.factionId;delete v.waveKey;delete v.eventId;delete v.actorId;delete v.zoneId;delete v.mode;delete v.count;delete v.requiredActorId}if(v.phase==="round"){v.timing=t.value;if(t.value==="round")delete v.factionId;else v.factionId=f.value}if(v.phase==="unused"||!samePlace(v,s))v.adopted=false})));details.append(grid);if(s.type==="dialogue"){const del=button("会話案を削除",()=>deleteScene(s));del.className="danger";const area=make("div");area.className="row deletion";area.append(del);details.append(area)}row.append(details);box.append(row)}
 function renderFactionMusic(c,registeredOnly=false){
  const rows=$("factionMusicRows");rows.replaceChildren();$("factionMusicStatus").textContent="";$("musicRequest").disabled=!c.stage||registeredOnly;
  if(!c.stage){rows.append(make("p","本編の軍を確認中…"));publishedStage(c.id).then(stage=>{if(selected().id===c.id&&!selected().stage)renderFactionMusic({...c,stage},true)}).catch(()=>{if(selected().id===c.id&&!selected().stage)rows.replaceChildren(make("p","先にステージを取り込んでください。"))});return}
  if(registeredOnly)rows.append(make("p","本編の軍を参照中。既定曲の変更にはステージ取り込みが必要ですが、端末曲は指定できます。"));
  for(const f of musicModel.turnFactions(c.stage)){
   const label=make("label",f.name),select=make("select"),active=c.stage.factionBgmIds?.[f.id]??"auto";
   select.append(opt("auto","既定："+musicModel.turnBattleBgm({...c.stage,factionBgmIds:{}},f.id).name),opt("stage","ステージ共通曲"));
   for(const t of musicModel.battleBgmOptions())select.append(opt(t.id,t.name));
   select.value=active;select.disabled=registeredOnly;select.onchange=async()=>{
    const track=select.value,prior=data,main=document.querySelector("main");main.inert=true;
    try{const next=clone(data),ch=next.chapters.find(ch=>ch.id===c.id);ch.stage=musicModel.setFactionBgm(ch.stage,f.id,track);data=validate(next);need(await persist(),"BGM設定を保存できませんでした");render();$("factionMusicStatus").textContent=f.name+"の曲を端末に保存しました。"}
    catch(e){data=prior;render();$("factionMusicStatus").textContent=e.message}finally{main.inert=false}
   };
   label.append(select);const card=make("div"),fileLabel=make("label","端末のBGMファイル（試験用）"),input=make("input"),fileStatus=make("p","端末曲：確認中…"),remove=button("端末曲を外す",()=>saveFile(null));input.type="file";input.accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac";remove.disabled=true;
   function showFile(record){fileStatus.textContent=record?"端末曲："+record.name+"（テスト時はこちらを優先）":"端末曲：なし";remove.disabled=!record}
   async function saveFile(file){input.disabled=remove.disabled=true;try{const record=await root.ValdiaDraftPlaytest.setMusic(c.id,f.id,file);showFile(record);if(card.isConnected)$("factionMusicStatus").textContent=f.name+"："+(record?"端末曲を保存しました":"端末曲を解除しました")}catch(e){$("factionMusicStatus").textContent=e.message;try{showFile(await root.ValdiaDraftPlaytest.readMusic(c.id,f.id))}catch(_){fileStatus.textContent="端末曲の確認に失敗"}}finally{input.disabled=false;input.value=""}}
   input.disabled=true;input.onchange=()=>{if(input.files[0])void saveFile(input.files[0])};
   root.ValdiaDraftPlaytest.readMusic(c.id,f.id).then(showFile).catch(e=>{fileStatus.textContent=e.message}).finally(()=>{input.disabled=false});
   fileLabel.append(input);card.append(label,fileLabel,fileStatus,remove);rows.append(card)
  }
 }
 function render(){const token=++generation,c=selected();renderFactionMusic(c);$("chapters").replaceChildren();for(const ch of data.chapters){const b=button(ch.title,()=>change(x=>x.selected=ch.id));if(ch.id===c.id)b.className="active";$("chapters").append(b)}$("chapterTitle").textContent=c.title;$("stageStatus").textContent=c.stage?"ステージ：端末取り込み済み（未登録）・"+c.stage.events.length+"既存イベント":"ステージ：未取り込み";$("designVersion").value=data.designVersion;$("existingEvents").replaceChildren();for(const e of c.stage?.events??[]){$("existingEvents").append(make("p",(e.name||e.id)+" ｜ "+(e.trigger?.type||"")+" ｜ "+(e.actions||[]).map(a=>a.path||a.type).join(" / ")))}$("existingEvents").hidden=!c.stage?.events?.length;$("sceneList").replaceChildren();$("unusedList").replaceChildren();for(const [p,label] of Object.entries(phases)){if(p==="unused")continue;const box=make(p==="firstAttack"?"details":"section");box.className=p==="firstAttack"?"panel firstAttackPanel":"panel";if(p==="firstAttack"){const key=c.id,items=data.scenes.filter(s=>s.chapter===key&&s.phase===p),count=items.filter(included).length,summary=make("summary"),name=make("strong",label),stats=make("span",count+"件 本採用 ／ "+(items.length-count)+"件 候補");stats.className="firstAttackStats";summary.append(name,stats);box.append(summary);box.open=firstAttackOpen.has(key);box.ontoggle=()=>{if(!box.isConnected)return;if(box.open)firstAttackOpen.add(key);else firstAttackOpen.delete(key)}}const heading=make("div");heading.className="row phaseHeading";const add=button(p==="round"?"＋ 指定ターンを追加":label+" ＋ 会話案を作る",()=>createAt(p));if(p==="round")box.append(make("h3",label));add.className="primary";if(p==="zoneArrival"){box.append(make("h3",label),make("p","確定移動で条件を満たした人物の会話。個別がなければ共通。"));zoneControls(box,c)}else if(p==="firstAttack"){box.append(make("p","最初に攻撃した人物の本採用案のみ再生。個別案がなければ共通会話。"));const label=make("label","初回攻撃会話を一括取り込み（JSON）"),input=make("input");input.type="file";input.accept=".json,application/json";input.onchange=()=>{const f=input.files[0];input.value="";importFirstAttack(f)};label.append(input);box.append(label,make("p","人物ごとに自動振り分け。既存の採用会話は上書きしません。"))}else if(["arrival","event"].includes(p)){box.append(make("h3",label));eventControls(box,c,p)}else if(p==="round"){timingControls(box,c,undefined)}else{heading.append(add);box.append(heading)}const rows=data.scenes.filter(s=>s.chapter===c.id&&s.phase===p);if(!rows.length&&p!=="firstAttack")box.append(make("p","会話案なし"));if(p==="firstAttack"){const actors=[...firstActors,...[...new Set(rows.map(v=>v.actorId??""))].filter(k=>!firstActors.some(([id])=>id===k)).map(k=>[k,k])];for(const [actorId,name] of actors){const section=make("section");section.className="roundGroup";const group=rows.filter(v=>(v.actorId??"")===actorId);section.append(make("h3",name),make("p",group.filter(included).length+"件 本採用 ／ "+group.filter(v=>!included(v)).length+"件 候補"));const b=button("＋ 会話案を作る",()=>createAt("firstAttack",undefined,{actorId}));b.className="primary";section.append(b);for(const v of group)sceneRow(v,section,token);box.append(section)}}else if(p==="round"){for(const [n,group] of roundGroups(rows)){const section=make("section");section.className="roundGroup";section.append(make("h3","第"+n+"ターン"),make("p",group.filter(included).length+"件 本採用 ／ "+group.filter(s=>!included(s)).length+"件 候補"));timingControls(section,c,n);for(const s of group)sceneRow(s,section,token);box.append(section)}}else{if(rows.length)box.append(make("p",rows.filter(included).length+"件 本採用 ／ "+rows.filter(s=>!included(s)).length+"件 候補"));for(const s of rows)sceneRow(s,box,token)}$("sceneList").append(box)}const unused=data.scenes.filter(s=>s.phase==="unused");if(!unused.length)$("unusedList").append(make("p","なし"));for(const s of unused)sceneRow(s,$("unusedList"),token)}
 $("save").onclick=()=>persist();$("phase").onchange=()=>$("roundField").hidden=$("phase").value!=="round";$("designVersion").onchange=()=>change(x=>x.designVersion=$("designVersion").value.trim());
 $("chapterAdd").onclick=()=>change(x=>{const k=$("chapterId").value.trim(),title=$("chapterName").value.trim();need(id(k)&&title&&!x.chapters.some(c=>c.id===k),"章ID・名称を確認してください");x.chapters.push({id:k,title,stage:null});x.selected=k});
 for(const [el,d] of [["chapterUp",-1],["chapterDown",1]])$(el).onclick=()=>change(x=>{const i=x.chapters.findIndex(c=>c.id===x.selected),j=i+d;if(j>=0&&j<x.chapters.length)[x.chapters[i],x.chapters[j]]=[x.chapters[j],x.chapters[i]]});
 function stageImportNotice(t,error=false){$("stageImportStatus").textContent=t;$("stageImportStatus").style.color=error?"#ffb4a8":"#9ed8b1";msg(t)}
 async function importStage(read,label){
  if(stageImportBusy)return;stageImportBusy=true;
  const chapter=data.selected,designVersion=data.designVersion,main=document.querySelector("main");let previous=null;
  main.inert=true;stageImportNotice("読み込み中："+label);
  try{
   const raw=await read();need(raw,"ステージ制作エディタの仮保存がありません。先に端末に仮保存してください。");
   const generic=raw.id==="stage-draft"&&raw.schema==="valdia-stage-draft";
   const stage=mergeFactionMusic(planStageImport(raw,chapter,designVersion,{allowDraftId:generic}),selected().stage);
   if(generic&&!confirm("ステージIDが初期値のままです。取り込み先「"+selected().title+"」のIDに変更してコピーしますか？ 元の仮保存・JSONは変更しません。")){stageImportNotice("取り込みを取り消しました。");return}
   if(selected().stage&&!confirm("この章のステージを更新しますか？ シナリオ管理の会話・映像・同じ陣営のBGM設定は保持します。")){stageImportNotice("取り込みを取り消しました。");return}
   previous=data;const next=clone(data);next.chapters.find(c=>c.id===chapter).stage=stage;data=validate(next);
   need(await persist(),"端末保存に失敗しました。既存の管理データは変更しません。");
   render();stageImportNotice("取り込み・端末保存完了："+label+" ／ "+stage.placements.length+"人固定配置・"+stage.deployment.cells.length+"マス自由出撃");
  }catch(e){if(previous){data=previous;render()}stageImportNotice("取り込み失敗："+e.message,true)}finally{stageImportBusy=false;main.inert=false}
 }
 $("stagePublishedImport").onclick=()=>importStage(async()=>{
  const get=async path=>{need(safe(path),"本編ステージのパス不正");const r=await fetch(new URL("../../"+path,location.href),{cache:"no-store"});need(r.ok,"本編データを取得できません");return r.json()};
  const story=await get("stages/story-manifest.json"),path=story.stageFiles?.[data.selected];need(path,"この章はまだ本編に登録されていません");return get(path)
 },"本編ステージ");
 $("musicRequest").onclick=()=>{try{download(musicRegistration(selected()),"valdia-faction-bgm-"+selected().id+".json");$("factionMusicStatus").textContent="登録依頼JSONを出力しました。ChatGPTに渡して本編へ登録してください。"}catch(e){$("factionMusicStatus").textContent=e.message}};
 $("stageFile").onchange=()=>{const f=$("stageFile").files[0];$("stageFile").value="";if(f)importStage(async()=>JSON.parse(await f.text()),f.name)};
 $("stageMapWorkImport").onclick=()=>importStage(async()=>{need(!mapToken(),"章のマップ編集中です。先にマップから戻ってください");const c=selected(),stage=c.stage||planStageImport(await publishedStage(c.id),c.id,data.designVersion);const w=await root.ValdiaDraftPlaytest.scenarioWork(stage,{required:true});return w.stage},"現在のマップ・兵士配置の仮保存");
 $("stageDraftImport").onclick=()=>importStage(async()=>{const d=await root.ValdiaEditorDraft.readWorking("stage-authoring-v2");need(!d?.deploymentFormDraft,"ステージ制作側で自由出撃の人数入力が未反映です。確認してから仮保存してください。");return d?.stage},"ステージ制作の仮保存");

 $("create").onclick=async()=>{try{const s=newScene();const next=clone(data);next.scenes.push(s);data=validate(next);if(await persist())open(s);else msg("端末保存に失敗しました。")}catch(e){msg(e.message)}};
 async function loadSharedMovies(){const select=$("sharedMovie"),add=$("sharedMovieAdd");add.disabled=true;select.replaceChildren();try{const response=await fetch(new URL("../../stages/movie-library.json",location.href),{cache:"no-store"});need(response.ok,"共同保管庫を取得できません");const library=await response.json();need(library.version===1&&Array.isArray(library.scenes),"共同保管庫形式不正");for(const s of library.scenes){need(s.type==="movie"&&safe(s.source)&&id(s.id)&&id(s.chapter)&&typeof s.title==="string","共有映像形式不正");select.append(opt(s.id,s.title))}add.disabled=!library.scenes.length;add.onclick=async()=>{try{const s=library.scenes.find(v=>v.id===select.value);need(s,"映像を選択してください");const response=await fetch(new URL("../../"+s.source,location.href),{cache:"no-store"});need(response.ok,"映像データ取得失敗");const project=await response.json();need(project.version===1&&Array.isArray(project.scenes)&&project.scenes.length>0,"映像形式不正");if(data.scenes.some(v=>v.chapter===s.chapter&&v.source===s.source)){msg("すでに一覧にあります。重複登録しません。");return}await change(x=>{addSharedMovie(x,s);x.selected=s.chapter})}catch(e){msg(e.message)}}}catch(e){select.append(opt("",e.message))}}
 $("refAdd").onclick=async()=>{try{const s=newScene($("refType").value,$("refPath").value.trim());need(safe(s.source),"登録済みJSONの参照パスを指定してください");const r=await fetch(new URL("../../"+s.source,location.href),{cache:"no-store"});need(r.ok,"参照先を取得できません");const j=await r.json();if(s.type==="dialogue")runtime.validate(j);else need(j.version===1&&Array.isArray(j.scenes),"映像JSON形式不正");await change(x=>x.scenes.push(s))}catch(e){msg(e.message)}};
 // Import into a new isolated key, never overwrite the standalone ADV draft.
 $("dialogueFile").onchange=async()=>{const f=$("dialogueFile").files[0];try{if(!f)return;const p=runtime.validate(JSON.parse(await f.text()));if(!$("sceneTitle").value.trim())$("sceneTitle").value=p.title||"会話";const s=newScene(),draftScene=root.ValdiaEditorDraft.create({key:key(s),snapshot:()=>({project:p,index:0}),restore:()=>{},notice:msg,reset:()=>{},rootNode:null});await draftScene.start();need(await draftScene.save(),"会話保存失敗");await change(x=>x.scenes.push(s))}catch(e){msg(e.message)}finally{$("dialogueFile").value=""}};
 async function projects(){const all={};for(const s of data.scenes)if(s.type==="dialogue"){const p=await readProject(s);if(p)all[s.id]=p}return all}
 $("backup").onclick=async()=>{try{download({schema:"valdia-scenario-backup",version:1,data,projects:await projects()},"valdia-scenario-backup.json");msg("管理データ・端末会話をバックアップしました")}catch(e){msg(e.message)}};
 $("restore").onchange=async()=>{const f=$("restore").files[0];try{if(!f)return;const b=JSON.parse(await f.text());need(b.schema==="valdia-scenario-backup"&&b.version===1,"バックアップ形式不正");const next=validate(b.data);need(confirm("現在の章一覧をバックアップに置き換えますか？ 会話の保存先は新規IDに変更して既存会話を保護します。"),"復元を取消しました");for(const s of next.scenes){const p=b.projects?.[s.id];s.id=uid();if(!p)continue;runtime.validate(p);const d=root.ValdiaEditorDraft.create({key:key(s),snapshot:()=>({project:p,index:0}),restore:()=>{},notice:msg,reset:()=>{},rootNode:null});await d.start();need(await d.save(),"会話復元失敗")}data=withAlarm(next);await persist();render();msg("バックアップ復元完了")}catch(e){msg(e.message)}finally{$("restore").value=""}};
 $("request").onclick=async()=>{try{need(!mapToken(),"マップ編集中です。先にシナリオ管理へ戻ってください");const rawWork=await root.ValdiaEditorDraft.readWorking(root.ValdiaDraftPlaytest.stageWorkKey);if(rawWork&&!rawWork.scenarioToken){const c=data.chapters.find(v=>v.id===rawWork.stage?.id);if(c){const origin=c.stage||planStageImport(await publishedStage(c.id),c.id,data.designVersion);const w=await root.ValdiaDraftPlaytest.scenarioWork(origin);need(!w||mapBridge.same(c.stage,w.stage),"最新のマップ・兵士配置を先に取り込んでください（対象章："+c.title+"）")}}const p=await projects(),req=buildRequest(data,p,root.ValdiaCampaignTrial.validateStory,runtime.validate);for(const s of data.scenes.filter(s=>included(s)&&!p[s.id]&&s.source)){const r=await fetch(new URL("../../"+s.source,location.href),{cache:"no-store"});need(r.ok,s.title+"：参照先取得失敗");const j=await r.json();if(s.type==="dialogue")runtime.validate(j);else need(j.version===1&&Array.isArray(j.scenes),"映像形式不正")}download(req,"valdia-scenario-registration-request.json");msg("登録依頼を出力しました。ChatGPTに添付してください。まだ公開されていません。")}catch(e){msg(e.message)}};
 let listRun=0;
 async function published(){
  const run=++listRun,box=$("publishedRows"),info=$("publishedStatus");
  box.replaceChildren();info.textContent="本編を照合中…";
  async function get(path){
   need(safe(path),"参照先が不正です");
   const res=await fetch(new URL("../../"+path,location.href),{cache:"no-store"});
   need(res.ok,"読込失敗 "+res.status);return res.json()
  }
  try{
   const story=await get("stages/story-manifest.json");
   let count=0,issues=0;
   for(const chapter of story.stageIds){
    if(run!==listRun)return;
    const section=make("details");section.open=chapter===data.selected;
    const heading=make("summary",chapter);section.append(heading);box.append(section);
    try{
     const stage=await get(story.stageFiles[chapter]);need(stage.id===chapter,"章IDが一致しません");
     const rows=registeredRows(story,stage);heading.textContent=stage.title+"（"+rows.length+"件）";
     for(const r of rows){
      if(run!==listRun)return;
      const line=make("div");line.className="panel";section.append(line);
      line.append(make("strong",r.label+" ／ "+(r.type==="movie"?"映像":"会話")));
      const detail=make("div","照合中…");line.append(detail);count++;
      try{
       const p=await get(r.source),movie=r.type==="movie";
       if(movie)need(Array.isArray(p.scenes)&&p.scenes.length,"映像データ不正");else runtime.validate(p);
       const title=movie?p.scenes[0].name:p.title.replace(/（未採用案）$/,"");
       const matches=data.scenes.filter(s=>s.chapter===chapter&&s.type===r.type&&(s.source===r.source||(!s.source&&scenePath(s)===r.source)));
       const local=matches.find(included)??matches[0];
       const scene=local?.id??r.scene;
       need(id(scene),"シーンID不正");
       const conflict=!local&&data.scenes.some(s=>s.id===scene);
       const draftId=conflict?"registered-"+chapter+"-"+scene:scene;
       need(id(draftId),"編集IDが長すぎます");
       let state="本編登録済み",edited=null;
       try{
        const saved=await root.ValdiaEditorDraft.readWorking(movie?"movie:source:"+r.source:key({id:draftId}));
        if(saved){
         const localData=movie?[saved.scenes,saved.bgm??null]:saved.project;
         const original=movie?[p.scenes,p.bgm??null]:p;
         if(JSON.stringify(localData)===JSON.stringify(original))state+=" ・ 端末と一致";
         else{
          state+=" ・ 端末版に差分あり";
          edited=movie?{version:1,scenes:saved.scenes,bgm:saved.bgm??null}:runtime.validate(saved.project)
         }
        }
       }catch(_){state+=" ・ 端末版の確認失敗";issues++}
       if(r.uses>1){state+=" ・ 同じ素材を"+r.uses+"か所で使用";issues++}
       if(matches.length>1){state+=" ・ 端末に複数候補";issues++}
       detail.textContent=(title||r.scene)+"　"+state;
       const a=make("a",movie?"映像を開く":"会話を開く");a.className="btn";
       a.href=movie?"../movie-editor/?"+new URLSearchParams({source:r.source}):link({id:draftId,title:title||r.scene,source:r.source});
       const more=make("details");more.append(make("summary","登録先"),make("small",r.key+"　"+r.source));more.style.overflowWrap="anywhere";
       line.append(a);
       if(edited)line.append(button("編集版を書き出す",()=>download(edited,r.source.split("/").pop())));
       line.append(more)
      }catch(e){issues++;detail.textContent="要確認　"+r.source+"　"+e.message}
     }
    }catch(e){issues++;section.append(make("p",e.message))}
   }
   if(run===listRun)info.textContent="本編 "+count+"件 ／ 要確認 "+issues+"件"
  }catch(e){if(run===listRun)info.textContent="照合できませんでした。"+e.message}
 }
 $("publishedRefresh").onclick=published;
 draft.start().then(async()=>{render();await receiveChapterMap();loadSharedMovies();published()});window.addEventListener("pageshow",e=>{if(e.persisted&&mapToken()){location.reload();return}render();if(e.persisted)published()});
}
const api={musicRegistration,mergeFactionMusic,registeredRows,withAlarm,initial,validate,planStageImport,planFirstAttackImport,addSharedMovie,buildRequest,scenePath,included,adopt,removeScene,roundGroups,samePlace,triggerFor,wavesFor};if(typeof module==="object"&&module.exports)module.exports=api;else mount();
})(typeof globalThis!=="undefined"?globalThis:this);
