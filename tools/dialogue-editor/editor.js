(()=>{"use strict";
const $=id=>document.getElementById(id),root=new URL("../../",location.href),positions=["left","center","right"],labels={left:"左",center:"中央",right:"右"},copy=o=>JSON.parse(JSON.stringify(o));
const blankActor=()=>({asset:"",zoom:1,x:0,y:0,flip:false});
const blankLine=()=>({name:"",position:"",text:"",bg:"",actors:Object.fromEntries(positions.map(p=>[p,blankActor()]))});
const blank=()=>({schema:"valdia-adv-dialogue",version:1,title:"新規会話シーン",assets:{},lines:[blankLine()]});
let pageIndex=0,pages=[""];let project=blank(),index=0,library={},managed=Object.create(null),imageTarget=null;const urls=new Map();
const current=()=>project.lines[index],status=t=>$("status").textContent=t;
const rawRoot="https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/main/";
const runtime=window.ValdiaDialogue.create({baseUrl:root.href}),{safePath,safeData,validate}=runtime;
function readData(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});}
function newId(){return "asset-"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2));}
function asset(id){return project.assets[id]||managed[id]||library[id];}
function src(id){const a=asset(id);if(!a)return "";if(a.path){const u=safePath(a.path);return /^git-adv-[0-9a-f]{64}$/.test(id)?new URL(new URL(u).pathname.slice(root.pathname.length),rawRoot).href:u;}if(a.data&&safeData(a.data))return a.data;if(a.blob){if(!urls.has(id))urls.set(id,URL.createObjectURL(a.blob));return urls.get(id);}return "";}
function setImage(el,id){const s=src(id);if(!s){el.hidden=true;el.removeAttribute("src");return;}el.hidden=false;if(el.getAttribute("src")!==s)el.src=s;}
const writer=runtime.createTypewriter($("dialogtext"),{onState:syncPageControls});
function syncPageControls(writing){$("pageMark").textContent=writing?"…":pages.length>1?(pageIndex+1)+"/"+pages.length+" ▼":"▼";$("count").textContent=(index+1)+" / "+project.lines.length;$("prev").disabled=index===0&&pageIndex===0;$("next").disabled=!writing&&index===project.lines.length-1&&pageIndex===pages.length-1;$("next").setAttribute("aria-label",writing?"全文表示":"次へ");$("up").disabled=index===0;$("down").disabled=index===project.lines.length-1}
function updatePage(animate=false){writer.start(pages[pageIndex]??"",animate)}
function renderPreview(animate=false){writer.cancel();flushTypingSave();const l=current();runtime.renderLine(l,{background:$("bg"),actors:Object.fromEntries(positions.map(p=>[p,$(p)])),speaker:$("speaker"),text:$("dialogtext")},src);pages=runtime.textPages(l.text||"（台詞を入力してください）",$("dialogtext"));pageIndex=Math.min(pageIndex,pages.length-1);updatePage(animate===true)}
function btn(t,fn){const b=document.createElement("button");b.textContent=t;b.onclick=fn;return b;}
function opt(s,t,v){const o=document.createElement("option");o.textContent=t;o.value=v;s.append(o);}
function options(s,kind,value){s.replaceChildren();opt(s,"なし","");const entries={...window.ValdiaDialoguePlaceholders?.entries,...window.ValdiaDialoguePlaceholders?.customEntries(),...library,...managed,...project.assets};for(const [id,a] of Object.entries(entries)){if(a.kind===kind)opt(s,a.name,id);}if(value&&!entries[value])opt(s,"素材未取得: "+value,value);s.value=value;}
async function use(id){if(!id)return "";if(Object.hasOwn(project.assets,id))return id;const builtins=window.ValdiaDialoguePlaceholders,all={...builtins?.entries,...builtins?.customEntries()};if(builtins&&Object.hasOwn(all,id)){const data=builtins.draw(id);if(!safeData(data))throw Error("仮素材のPNG変換に失敗");project.assets[id]={name:all[id].name,kind:"portrait",data};return id;}const a=managed[id]||library[id],target=project;if(!a)throw Error("素材が見つかりません");const snapshot={name:a.name,kind:a.kind,...(a.path?{path:a.path}:{data:a.data||await readData(a.blob)})};if(target!==project)throw Error("プロジェクトが切り替わりました");target.assets[id]=snapshot;return id;}
function renderList(){const box=$("lines");if(box.children.length!==project.lines.length){box.replaceChildren();project.lines.forEach((_,i)=>box.append(btn("",()=>go(i))))}project.lines.forEach((l,i)=>{const b=box.children[i],label=(i+1)+". "+(l.name?l.name+"：":"")+(l.text||"（空欄）").slice(0,75);if(b.textContent!==label)b.textContent=label;b.setAttribute("aria-current",String(i===index))})}
function field(title,input){const l=document.createElement("label");l.append(title,input);return l;}
function syncSpeakerChoice(){const name=$("name").value,select=$("speakerChoice");select.value=Array.from(select.options).some(o=>o.value===name)?name:"";}
const cameraHelp={
 "":"画面を動かしません。クローズアップする場合は対象を選んでください。",
 enemy:"生きている敵から、直前の攻撃を受けた兵以外で攻撃地点に近い兵を優先。残り1人ならその兵を映します。",
 ally:"生きている味方から、直前の攻撃を受けた人物以外で攻撃地点に近い人物を優先します。",
 character:"一覧から選択するか人物IDを入力します。例：mira。生存者が同じIDで複数いる場合は配置IDで指定してください。",
 unit:"ステージの配置IDを入力します。例：unit-2。死亡・未配置の場合は画面を維持します。"
};
function cameraFields(l){
 const field=l.layout==="battlefield",mode=l.focusMode??(l.focusCharacter?"character":"");
 $("focusMode").value=mode;$("focusMode").disabled=!field;
 $("focusPick").hidden=mode!=="character";
 $("focusInput").hidden=!["character","unit"].includes(mode);
 $("focusLabel").textContent=mode==="unit"?"配置ID":"人物ID";
 $("focusCharacter").value=l.focusCharacter||"";
 $("focusPreset").value=Array.from($("focusPreset").options).some(o=>o.value===l.focusCharacter)?l.focusCharacter:"";
 $("focusZoom").value=String(l.focusZoom||0);$("focusAlert").checked=!!l.focusAlert;
 for(const id of ["focusZoom","focusAlert","focusCharacter","focusPreset"])$(id).disabled=!field||!mode;
 $("focusHelp").textContent=!field?"上の表示形式を「戦場会話」にすると設定できます。":mode&&["character","unit"].includes(mode)&&!l.focusCharacter?"対象のIDを指定してください。"+cameraHelp[mode]:cameraHelp[mode];
}
function renderFields(){const l=current();renderCommonFacePanel(l);$("title").value=project.title;$("name").value=l.name;syncSpeakerChoice();$("position").value=l.position;
 $("lineLayout").value=l.layout||"adv";$("faceSide").value=l.faceSide||"auto";
 cameraFields(l);$("faceSide").disabled=l.layout!=="battlefield";$("text").value=l.text;options($("bgselect"),"background",l.bg);const box=$("actorfields");box.replaceChildren();for(const p of positions){const a=l.actors[p],d=document.createElement("div");d.className="actorfields";const head=document.createElement("strong");head.textContent=labels[p]+"のキャラクター";d.append(head);const s=document.createElement("select");options(s,"portrait",a.asset);s.onchange=async()=>{try{a.asset=await use(s.value);renderPreview();}catch(e){status(e.message);}};d.append(field("バストアップ・表情",s));const bar=document.createElement("div");bar.className="bar";bar.append(btn("画像を取り込む",()=>pick("portrait",p)),btn("画像パスを指定",()=>pathPick("portrait",p)));d.append(bar);const pair=document.createElement("div");pair.className="pair";for(const [key,label,min,max,step] of [["zoom","倍率",0.2,3,0.05],["x","横位置 (%)",-100,100,1],["y","縦位置 (%)",-100,100,1]]){const n=document.createElement("input");n.type="number";n.min=min;n.max=max;n.step=step;n.value=a[key];n.onchange=()=>{a[key]=Math.min(max,Math.max(min,Number(n.value)||0));n.value=a[key];renderPreview();};pair.append(field(label,n));}const flip=document.createElement("input");flip.type="checkbox";flip.checked=a.flip;flip.onchange=()=>{a.flip=flip.checked;renderPreview();};pair.append(field("左右反転",flip));d.append(pair);box.append(d);}}
function render(animate=false){renderFields();renderList();renderPreview(animate===true);}
function go(i,animate=false){index=Math.max(0,Math.min(project.lines.length-1,i));pageIndex=0;render(animate)}
function nextPage(){if(writer.finish())return;if(pageIndex+1<pages.length){pageIndex++;updatePage(true);return}if(index+1<project.lines.length)go(index+1,true)}
function prevPage(){if(writer.finish())return;if(pageIndex>0){pageIndex--;updatePage();return}if(index>0){go(index-1);pageIndex=pages.length-1;updatePage()}}
function add(duplicate){const l=copy(current());if(!duplicate)l.text="";project.lines.splice(index+1,0,l);go(index+1);}
function move(d){const j=index+d;if(j<0||j>=project.lines.length)return;[project.lines[index],project.lines[j]]=[project.lines[j],project.lines[index]];go(j);}
function pick(kind,pos){imageTarget={kind,pos,line:current(),project};$("image").click();}
function assign(target,id){if(target.kind==="background")target.line.bg=id;else target.line.actors[target.pos].asset=id;}
function pathPick(kind,pos){const path=prompt("GitHubリポジトリのルートからの画像パス");if(!path)return;try{safePath(path);const id=newId();project.assets[id]={kind,name:path.split("/").pop(),path};assign({kind,pos,line:current()},id);render();}catch(e){status(e.message);}}
$("image").onchange=async()=>{const target=imageTarget,f=$("image").files[0];try{if(!f||!target)return;if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)||f.size>15*1024*1024)throw Error("PNG/JPEG/WebP/GIF、15MB以内の画像を選んでください");const data=await readData(f);if(!safeData(data))throw Error("画像形式が不正");if(project!==target.project||!project.lines.includes(target.line))return;const id=newId();project.assets[id]={kind:target.kind,name:f.name,data};assign(target,id);render();status("画像を取り込みました");}catch(e){status(e.message);}finally{$("image").value="";}};
$("bgadd").onclick=()=>pick("background");$("bgpath").onclick=()=>pathPick("background");$("bgselect").onchange=async()=>{const l=current(),v=$("bgselect").value;try{l.bg=await use(v);renderPreview();}catch(e){status(e.message);}};
const typingFields=["title","name","text"];let typingTimer=null,typingDirty=false,pendingDraftNotice=null,pendingLibraryUpdates=[];
const typingActive=()=>typingFields.some(id=>document.activeElement===$(id));
function typingSave(){typingDirty=true;if(typingTimer!==null)clearTimeout(typingTimer);typingTimer=setTimeout(()=>{typingTimer=null;typingDirty=false;draft.save()},300)}
function flushTypingSave(){if(typingTimer!==null){clearTimeout(typingTimer);typingTimer=null}typingDirty=false;return draft.save()}
function draftNotice(value){if(typingActive()){pendingDraftNotice=value;return}pendingDraftNotice=null;$("draftStatus").textContent=value}
function renderAfterLibraryRefresh(update){if(typingActive()){pendingLibraryUpdates.push(update);return}update();render()}
function finishTyping(){if(typingActive())return;if(pendingDraftNotice!==null){$("draftStatus").textContent=pendingDraftNotice;pendingDraftNotice=null}if(pendingLibraryUpdates.length){for(const update of pendingLibraryUpdates.splice(0))update();render()}else{renderList();renderPreview()}}
for(const id of typingFields){$(id).addEventListener("focus",()=>writer.finish());$(id).addEventListener("blur",()=>setTimeout(finishTyping,0))}
window.addEventListener("pagehide",()=>{if(typingDirty)flushTypingSave()});
$("title").oninput=()=>{project.title=$("title").value;typingSave()};$("name").oninput=()=>{current().name=$("name").value;typingSave()};$("speakerChoice").onchange=()=>{$("name").value=$("speakerChoice").value;current().name=$("name").value;renderCommonFacePanel(current());renderList();renderPreview()};$("lineLayout").onchange=()=>{current().layout=$("lineLayout").value;render()};
 opt($("focusPreset"),"一覧から選ぶ／IDを直接入力","");
 for(const person of window.ValdiaDialoguePlaceholders.people.filter(p=>!p.enemy))opt($("focusPreset"),person.name,person.id);
 function saveCamera(){cameraFields(current());renderPreview();typingSave()}
 $("focusMode").onchange=()=>{
  const l=current();l.focusMode=$("focusMode").value;delete l.focusCharacter;
  if(!l.focusMode){delete l.focusZoom;delete l.focusAlert}
  else if(!l.focusZoom)l.focusZoom=1.5;
  saveCamera();
 };
 $("focusPreset").onchange=()=>{current().focusCharacter=$("focusPreset").value;saveCamera()};
 $("focusCharacter").onchange=()=>{current().focusCharacter=$("focusCharacter").value.trim();saveCamera()};
 $("focusZoom").onchange=()=>{current().focusZoom=Number($("focusZoom").value);saveCamera()};
 $("focusAlert").onchange=()=>{current().focusAlert=$("focusAlert").checked;saveCamera()};
 $("faceSide").onchange=()=>{current().faceSide=$("faceSide").value;renderPreview()};
 $("position").onchange=()=>{current().position=$("position").value;renderPreview()};$("text").oninput=()=>{current().text=$("text").value;typingSave()};
$("name").addEventListener("blur",syncSpeakerChoice);
$("first").onclick=()=>go(0,true);$("prev").onclick=prevPage;$("next").onclick=nextPage;$("add").onclick=()=>add(false);$("dup").onclick=()=>add(true);$("up").onclick=()=>move(-1);$("down").onclick=()=>move(1);$("delete").onclick=()=>{if(project.lines.length===1){if(confirm("最後の台詞を空にしますか？")){project.lines[0]=blankLine();go(0);}return;}project.lines.splice(index,1);go(index);};$("stage").onclick=e=>{if(!e.target.closest(".dialogtext")||!window.getSelection()?.toString())nextPage();};
const params=new URLSearchParams(location.search),scenarioId=params.get("scene"),scenarioMode=!!scenarioId&&/^[a-zA-Z0-9_-]{1,128}$/.test(scenarioId),scenarioKey=scenarioMode?"adv-dialogue:scenario:"+scenarioId:"adv-dialogue";
const draft=ValdiaEditorDraft.create({key:scenarioKey,snapshot:()=>({project,index}),restore:d=>{project=validate(d.project);index=Math.max(0,Math.min(project.lines.length-1,Math.trunc(Number(d.index)||0)));render()},notice:draftNotice,reset:()=>{project=blank();go(0)}});
draft.bind({saveButton:$("draftSave"),restoreButton:$("draftRestore"),resetButton:$("draftReset")});
$("save").onclick=()=>{const b=new Blob([JSON.stringify(project,null,2)],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=(project.title.replace(/[\\/:*?"<>|]/g,"_")||"valdia-dialogue")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);status("JSONの保存を開始しました");};

$("load").onclick=()=>$("file").click();$("file").onchange=async()=>{try{const f=$("file").files[0];if(!f)return;const d=validate(JSON.parse(await f.text()));if(!confirm("現在の編集内容を読み込んだJSONで置き換えますか？"))return;project=d;go(0);status("読み込み完了");}catch(e){status(e.message);}finally{$("file").value="";}};
function localRecords(){return new Promise((resolve,reject)=>{if(!window.indexedDB){resolve([]);return;}const q=indexedDB.open("valdia-character-graphics-v2");q.onupgradeneeded=()=>q.transaction.abort();q.onerror=()=>resolve([]);q.onsuccess=()=>{const db=q.result;try{if(!db.objectStoreNames.contains("images")){db.close();resolve([]);return;}const r=db.transaction("images","readonly").objectStore("images").getAll();r.onsuccess=()=>{db.close();resolve(r.result);};r.onerror=()=>{db.close();reject(r.error);};}catch(e){db.close();reject(e);}};});}
async function refresh(){status("画像庫を確認中…");let remote=0,local=0,errors=[];const found=Object.create(null);try{const response=await fetch(rawRoot+"assets/character-library/index.json",{cache:"no-cache"});if(!response.ok)throw Error("GitHub画像庫を取得できません");const d=await response.json();for(const a of d.assets||[]){if(!["bustup","personality_reference"].includes(a.category))continue;safePath(a.path);found["git-"+a.id]={name:(a.characterName||a.character)+" / "+(a.angle||a.name)+(a.category==="personality_reference"?"（参考）":""),kind:"portrait",path:a.path,sharedId:/^adv-[0-9a-f]{64}$/.test(a.id)?a.id:""};remote++;}}catch(e){errors.push(e.message);}
try{for(const a of await localRecords()){if(a.category!=="bustup"||!(a.blob instanceof Blob))continue;found["local-"+a.id]={name:(a.character||"")+" / "+a.name+"（端末）",kind:"portrait",blob:a.blob};local++;}}catch(e){errors.push("端末画像庫: "+e.message);}library=found;renderAfterLibraryRefresh(()=>{renderSharedPortraits();status("GitHub画像 "+remote+"件 / 端末バストアップ "+local+"件"+(errors.length?" / "+errors.join("、"):""))});}
for(const id of ["bg",...positions])$(id).onerror=()=>status("画像を表示できません。素材パスを確認してください。");

const portraitStatus=t=>$("portraitStatus").textContent=t;
function portraitDB(){return new Promise((resolve,reject)=>{const q=indexedDB.open("valdia-adv-portrait-library-v1",1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains("portraits"))q.result.createObjectStore("portraits",{keyPath:"id"});};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error("素材庫が他のタブで使用中です"));});}
async function portraitTransaction(mode,operation){const db=await portraitDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction("portraits",mode),req=operation(tx.objectStore("portraits"));tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error("素材庫の処理が中断されました"));tx.onerror=()=>reject(tx.error||Error("素材庫の処理に失敗しました"));});}finally{db.close();}}
function portraitPreview(){const id=$("portraitList").value,a=managed[id];$("portraitRemove").disabled=!a||portraitBusy;$("portraitShare").disabled=!a||portraitBusy;const img=$("portraitThumb");img.hidden=!a;if(a)img.src=a.data;else img.removeAttribute("src");}
function portraitList(preferred){const s=$("portraitList"),prior=preferred||s.value;s.replaceChildren();opt(s,"登録画像を選択","");for(const [id,a] of Object.entries(managed).sort((x,y)=>x[1].name.localeCompare(y[1].name,"ja")))opt(s,a.name,id);s.value=Object.hasOwn(managed,prior)?prior:"";portraitPreview();}
let portraitBusy=false;
function busy(v){portraitBusy=v;$("portraitRegister").disabled=v;$("portraitRemove").disabled=v||!managed[$("portraitList").value];$("portraitCleanup").disabled=v;$("portraitShare").disabled=v||!managed[$("portraitList").value];}
function referencedPortrait(id){return project.lines.some(l=>positions.some(p=>l.actors[p].asset===id));}
async function refreshPortraits(){if(portraitBusy)return;busy(true);try{const records=await portraitTransaction("readonly",s=>s.getAll());managed=Object.create(null);for(const a of records){if(/^adv-asset-[a-zA-Z0-9_-]+$/.test(a.id)&&a.kind==="portrait"&&safeData(a.data))managed[a.id]=a;}renderAfterLibraryRefresh(()=>{portraitList();portraitStatus("登録済み "+Object.keys(managed).length+" 件")});}catch(e){portraitStatus("素材庫を開けません: "+e.message);}finally{busy(false);}}
$("portraitList").onchange=()=>{portraitPreview();if(portraitBusy)$("portraitRemove").disabled=true;};
$("portraitRegister").onclick=()=>{if(!$("portraitCharacter").value.trim()||!$("portraitExpression").value.trim()){portraitStatus("キャラクター名と表情・素材名を入力してください");return;}$("portraitFile").click();};
$("portraitFile").onchange=async()=>{const f=$("portraitFile").files[0],character=$("portraitCharacter").value.trim(),expression=$("portraitExpression").value.trim();if(!f||portraitBusy)return;busy(true);try{if(!character||!expression)throw Error("名前と表情を入力してください");if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)||f.size>15*1024*1024)throw Error("PNG/JPEG/WebP/GIF、15MB以内の画像を選んでください");const data=await readData(f);if(!safeData(data))throw Error("画像形式が不正");await new Promise((resolve,reject)=>{const img=new Image();img.onload=resolve;img.onerror=()=>reject(Error("画像を読み込めません"));img.src=data;});const id="adv-"+newId(),record={id,kind:"portrait",name:character+" / "+expression+"（ADV登録）",character,expression,data};await portraitTransaction("readwrite",s=>s.add(record));managed[id]=record;portraitList(id);render();portraitStatus("登録しました："+record.name);}catch(e){portraitStatus("登録できません: "+e.message);}finally{$("portraitFile").value="";busy(false);}};
$("portraitRemove").onclick=async()=>{const id=$("portraitList").value,a=managed[id];if(!a||portraitBusy)return;if(!confirm("素材庫から「"+a.name+"」を削除しますか？ 使用済みの会話や保存済みJSONの画像は残ります。"))return;busy(true);try{await portraitTransaction("readwrite",s=>s.delete(id));delete managed[id];if(!referencedPortrait(id)&&Object.hasOwn(project.assets,id))delete project.assets[id];portraitList();render();portraitStatus("素材庫から削除しました。使用中の会話は保持されます。");}catch(e){portraitStatus("削除できません: "+e.message);}finally{busy(false);}};
$("portraitCleanup").onclick=()=>{const ids=Object.keys(project.assets).filter(id=>project.assets[id].kind==="portrait"&&!referencedPortrait(id));if(!ids.length){portraitStatus("未使用のバストアップはありません");return;}if(!confirm("この会話の未使用画像 "+ids.length+" 件を整理しますか？ 素材庫は変更しません。"))return;ids.forEach(id=>delete project.assets[id]);render();portraitStatus(ids.length+" 件の未使用画像を整理しました");};


function downloadRequest(data,name){const b=new Blob([JSON.stringify(data)],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function buildRegisterRequest(a){if(!a||!/^data:image\/(?:png|jpeg|webp);base64,/.test(a.data))throw Error("共通登録はPNG/JPEG/WebPのみ対応です。GIFは変換して登録してください。");const base64=a.data.split(",")[1],bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));if(bytes.length>15*1024*1024)throw Error("画像が15MBを超えています");const hash=await crypto.subtle.digest("SHA-256",bytes),sha256=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");return {schema:"valdia-shared-portrait-request",version:1,action:"register",character:a.character,expression:a.expression,sha256,base64};}
$("portraitShare").onclick=async()=>{const a=managed[$("portraitList").value];if(!a||portraitBusy)return;if(!confirm("GitHub共通保管庫は公開リポジトリです。公開可能な画像の登録申請を出力しますか？"))return;busy(true);try{const d=await buildRegisterRequest(a);downloadRequest(d,"register-"+d.sha256+".json");portraitStatus("登録用JSONを出力しました。GitHub登録窓口にアップロードしてください。まだ共通登録はされていません。");}catch(e){portraitStatus(e.message);}finally{busy(false);}};
function sharedPreview(){const id=$("sharedPortraitList").value,a=library[id],img=$("sharedPortraitThumb");$("sharedPortraitArchive").disabled=!a?.sharedId;img.hidden=!a;if(a)img.src=src(id);else img.removeAttribute("src");}
function renderSharedPortraits(){const s=$("sharedPortraitList"),prior=s.value;s.replaceChildren();opt(s,"共通登録画像を選択","");for(const [id,a] of Object.entries(library))if(a.sharedId)opt(s,a.name,id);s.value=library[prior]?.sharedId?prior:"";sharedPreview();}
$("sharedPortraitList").onchange=sharedPreview;
$("sharedPortraitArchive").onclick=()=>{const a=library[$("sharedPortraitList").value];if(!a?.sharedId)return;if(!confirm("共通一覧から「"+a.name+"」を外す申請を出力しますか？ 原本と過去の会話は残ります。"))return;downloadRequest({schema:"valdia-shared-portrait-request",version:1,action:"archive",id:a.sharedId},"archive-"+a.sharedId+".json");portraitStatus("非表示申請JSONを出力しました。GitHub登録窓口にアップロードしてください。");};

$("customSave").onclick=()=>{try{const p=window.ValdiaDialoguePlaceholders.saveCustom({id:$("customId").value,name:$("customName").value,faction:$("customFaction").value,color:$("customColor").value,role:$("customRole").value,look:$("customLook").value});$("customStatus").textContent=p.name+"（仮）を端末に登録しました。各配置欄から選択できます。ID: "+p.id;$("customId").value="";$("customName").value="";render();}catch(e){$("customStatus").textContent=e.message}};
$("refresh").onclick=()=>{refresh();refreshPortraits();refreshCommonFaces();};const common=window.ValdiaSpeechPortraits, commonFaceStore=common.createStore(window.indexedDB),commonOverlayStore=common.createOverlayStore(window.indexedDB);
let commonFaces=[],commonOverlays=[],commonBusy=false,commonSeq=0;
const commonStatus=t=>$("commonFaceStatus").textContent=t;
function commonOptions(){
 const person=$("commonFacePerson").value, expr=$("commonFaceExpression").value,sel=$("commonFaceExpression");sel.replaceChildren();opt(sel,"表情を選択","");
 const rows=commonFaces.filter(f=>f.character===person);
 for(const e of common.expressions){const f=rows.find(v=>v.expression===e);if(f)opt(sel,common.labels[e]+(f.source==="local"?"（端末）":"（共有）"),e)}
 sel.value=rows.some(f=>f.expression===expr)?expr:rows.some(f=>f.expression==="normal")?"normal":rows[0]?.expression||"";
 for(const [id,k] of [["commonWound","wound"],["commonSweat","sweat"],["commonDirt","dirt"]]){
  const node=$(id),prev=node.value;node.replaceChildren();opt(node,"なし","");
  for(const slot of common.overlaySlots.filter(x=>x===k||x.startsWith(k+"-"))){const a=commonOverlays.find(v=>v.character===person&&v.expression===slot);if(a)opt(node,common.overlaySlotLabels[slot]+(a.source==="local"?"（端末）":"（共有）"),slot)}
  node.value=Array.from(node.options).some(o=>o.value===prev)?prev:"";
 }
 $("commonFaceApply").disabled=commonBusy||!sel.value;
}
function renderCommonFacePanel(l){
 $("commonFacePanel").hidden=l.layout!=="battlefield";
 const names={"ミラ":"mira","ガレス":"gareth","ジーナ":"gina","ルーカス":"lucas-ritter","フェリックス":"felix"};
 const person=names[l.name]||commonFaces.find(f=>f.character===l.name||f.characterName===l.name)?.character;
 if(person&&Array.from($("commonFacePerson").options).some(o=>o.value===person)&&$("commonFacePerson").value!==person){$("commonFacePerson").value=person;commonOptions()}
}
async function refreshCommonFaces(){
 const seq=++commonSeq,errors=[];let raw=null,faces=[],overlays=[];
 await Promise.all([
  fetch(new URL("assets/character-library/index.json",root),{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).then(v=>{raw=v}).catch(e=>errors.push("共有："+e.message)),
  commonFaceStore.list().then(v=>{faces=v}).catch(e=>errors.push("端末顔："+e.message)),
  commonOverlayStore.list().then(v=>{overlays=v}).catch(e=>errors.push("端末レイヤー："+e.message))
 ]);
 if(seq!==commonSeq)return;
 let shared=[],sharedFx=[];try{if(raw){shared=common.sharedIndex(raw);sharedFx=common.sharedIndex(raw,"face_overlay")}}catch(e){errors.push(e.message)}
 commonFaces=common.catalog(shared,faces);commonOverlays=common.catalog(sharedFx,overlays,common.overlaySlots);
 const sel=$("commonFacePerson"),old=sel.value;sel.replaceChildren();opt(sel,"人物を選択","");
 const names=new Map(shared.map(f=>[f.character,f.characterName]));for(const f of commonFaces)if(!names.has(f.character))names.set(f.character,f.character);
 for(const [id,name] of names)if(commonFaces.some(f=>f.character===id))opt(sel,name+" ("+id+")",id);
 sel.value=names.has(old)?old:commonFaces[0]?.character||"";renderCommonFacePanel(current());commonOptions();
 commonStatus("顔グラ "+commonFaces.length+"枚／レイヤー "+commonOverlays.length+"枚"+(errors.length?"｜"+errors.join("、"):""));
}
function loadCommonImage(a){return new Promise((resolve,reject)=>{const im=new Image(),url=a.source==="local"?URL.createObjectURL(a.blob):safePath(a.path);im.onload=()=>{if(a.source==="local")URL.revokeObjectURL(url);resolve(im)};im.onerror=()=>{if(a.source==="local")URL.revokeObjectURL(url);reject(Error("画像を取得できません： "+a.name))};im.src=url})}
$("commonFacePerson").onchange=commonOptions;$("commonFaceExpression").onchange=commonOptions;$("commonFaceRefresh").onclick=refreshCommonFaces;
$("commonFaceApply").onclick=async()=>{
 if(commonBusy)return;
 const target=project,line=current(),pos=line.position||"center",person=$("commonFacePerson").value,expression=$("commonFaceExpression").value,a=commonFaces.find(f=>f.character===person&&f.expression===expression);
 if(!a||line.layout!=="battlefield")return;
 const slots=["commonWound","commonSweat","commonDirt"].map(id=>$(id).value).filter(Boolean),light=$("commonLight").value;
 commonBusy=true;commonOptions();
 try{
  let snapshot={kind:"portrait",name:person+" / "+common.labels[expression]};
  if(!slots.length&&light==="normal"){if(a.source==="shared")snapshot.path=a.path;else snapshot.data=await readData(a.blob)}
  else{
   const im=await loadCommonImage(a),assets={};for(const slot of slots){const layer=commonOverlays.find(v=>v.character===person&&v.expression===slot);if(!layer)throw Error("レイヤー未登録");assets[slot]=await loadCommonImage(layer)}
   const c=document.createElement("canvas"),fx=document.createElement("canvas");c.width=c.height=fx.width=fx.height=Math.min(1024,Math.max(im.naturalWidth,im.naturalHeight));
   const ratio=Math.min(c.width/im.naturalWidth,c.height/im.naturalHeight),w=im.naturalWidth*ratio,h=im.naturalHeight*ratio;
   c.getContext("2d").drawImage(im,(c.width-w)/2,(c.height-h)/2,w,h);
   const intensity=kind=>slots.some(x=>x===kind+"-heavy")?100:slots.some(x=>x===kind+"-medium")?55:slots.includes(kind)?35:0;
   window.ValdiaPortraitFX.paint(fx,im,{wound:intensity("wound"),sweat:intensity("sweat"),dirt:intensity("dirt"),light,lightStrength:60,offsetX:0,offsetY:0,scale:1,mirror:false},assets,false);
   c.getContext("2d").drawImage(fx,0,0);snapshot.data=c.toDataURL("image/png");snapshot.name+="（演出付き）";
  }
  if(snapshot.data&&!safeData(snapshot.data))throw Error("顔グラの変換失敗");
  if(project!==target||current()!==line||line.layout!=="battlefield"||(line.position||"center")!==pos)throw Error("台詞が変わったため適用を中止しました");
  const id=newId();target.assets[id]=snapshot;line.actors[pos].asset=id;render();commonStatus("適用しました。会話JSONに保存されます。");
 }catch(e){commonStatus(e.message)}finally{commonBusy=false;commonOptions()}
};
async function startEditor(){
 if(scenarioMode){
  $("scenarioBar").hidden=false;$("scenarioTitle").textContent=params.get("title")||"会話シーン";
  const source=params.get("source");
  // Load the registered original only for a new isolated draft.
  try{const saved=await ValdiaEditorDraft.readWorking(scenarioKey);if(!saved){if(source){if(!/^stages\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(source))throw Error("会話参照不正");const r=await fetch(new URL(source,root),{cache:"no-store"});if(!r.ok)throw Error("会話取得失敗 HTTP "+r.status);project=validate(await r.json())}else project.title=params.get("title")||project.title}}
  catch(e){$("scenarioTitle").textContent="元データを取得できません："+e.message;$("scenarioSaveBack").disabled=true;return}
  $("scenarioSaveBack").onclick=async()=>{if(await draft.save())location.href="../scenario-manager/";else status("保存できません。JSON保存でバックアップしてください。")};
 }
 await draft.start();render();refresh();refreshPortraits();refreshCommonFaces();
}
startEditor();
})();