/* 独立モーション管理パネル v0.1 / ゲーム未接続 */
(function(root){
"use strict";
const M=root.ValdiaMotionModel,S=root.ValdiaMotionStorage;
const storageKey="valdia-character-motion-library-v1";
function mount(api){
 const host=document.getElementById("motionPanel");if(!host||!M)return;
 const $=id=>host.querySelector("#"+id);
 // Add the optional field in all existing hosts without changing their stored layout.
 const classLabel=document.createElement("label");classLabel.className="field";classLabel.textContent="兵科ID（空欄＝基本外見）";const classInput=document.createElement("input");classInput.id="motionClassId";classInput.maxLength=160;classInput.placeholder="例：assault-infantry";classLabel.append(classInput);$("motionPose").closest("label").after(classLabel);
 const h=(tag,props={},children=[])=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==="text")e.textContent=v;else if(k==="class")e.className=v;else e[k]=v}for(const c of children)e.append(c);return e};
 let data=M.empty(),draft=null,assets=[],charId="",selected=-1,raf=0,playing=false,objectUrls=new Map(),refreshToken=0,dirty=false,catalog=null,sharedToken=0;
 function message(s){$("motionStatus").textContent=s}
 function sharedMessage(s){$("motionSharedStatus").textContent=s}
 try{const raw=localStorage.getItem(storageKey);if(raw)data=M.normalize(JSON.parse(raw))}catch(e){message("端末モーションを読めません。元の保存内容は上書きしません。"+e.message);return}
 function opt(select,items,value){select.replaceChildren(...items.map(([v,t])=>h("option",{value:v,text:t})));if(items.some(a=>a[0]===value))select.value=value}
 function persist(next){const valid=M.normalize(next);localStorage.setItem(storageKey,JSON.stringify(valid));data=valid}
 function stop(){playing=false;cancelAnimationFrame(raf);raf=0}
 function release(){for(const url of objectUrls.values())URL.revokeObjectURL(url);objectUrls.clear()}
 const workingKey=storageKey+"-working-v1-"+(root.location?.pathname||"graphics");let workingReady=false,workingBaseline=null;
 const workingNotice=h("small",{text:"一時保存を確認中…"}),workingBar=h("div",{class:"row"},[h("button",{type:"button",text:"モーション初期化",onclick:()=>{if(!confirm("編集中のモーションを初期化しますか？ 登録済みの定義は残します。"))return;try{workingBaseline=localStorage.getItem(workingKey);workingReady=true;choose(null)}catch(e){workingNotice.textContent="初期化失敗："+e.message}}}),h("button",{type:"button",text:"一時保存",onclick:()=>{readFields();saveWorking()}}),h("button",{type:"button",text:"復元",onclick:()=>{if(confirm("最後の一時保存を復元しますか？"))restoreWorking()}}),workingNotice]);host.insertBefore(workingBar,host.firstChild);
 function saveWorking(){if(!workingReady||!draft)return;try{const current=localStorage.getItem(workingKey);if(current!==workingBaseline)throw Error("別画面で更新されました。復元してください");const raw=JSON.stringify({motion:M.normalizeMotion(draft),selected,dirty});localStorage.setItem(workingKey,raw);workingBaseline=raw;workingNotice.textContent="一時保存済み"}catch(e){workingNotice.textContent="一時保存失敗："+e.message}}
 function restoreWorking(){workingReady=false;try{const raw=localStorage.getItem(workingKey);workingBaseline=raw;if(raw){const d=JSON.parse(raw),m=M.normalizeMotion(d.motion);if(!api.characters().some(c=>c.id===m.character))throw Error("人物が見つかりません");charId=m.character;syncCharacters();choose(m);selected=m.frames.length?Math.max(0,Math.min(m.frames.length-1,Number(d.selected)||0)):-1;dirty=!!d.dirty;refreshPreview();refresh();workingNotice.textContent="一時保存から復元しました"}else workingNotice.textContent="新規（自動一時保存ON）";workingReady=true}catch(e){workingNotice.textContent="復元失敗（元データ保護）："+e.message}}
 function mark(){dirty=true;message("編集中・未登録");saveWorking()}
 function allowed(){return !dirty||confirm("未保存のモーション編集を破棄しますか？")}
 function getAsset(f){return f&&assets.find(a=>a.source===f.source&&a.id===f.assetId)}
 function urlFor(a){if(!a)return "";if(a.source==="github")return "https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/main/"+a.path.split("/").map(encodeURIComponent).join("/");if(!(a.blob instanceof Blob))return "";if(!objectUrls.has(a.id))objectUrls.set(a.id,URL.createObjectURL(a.blob));return objectUrls.get(a.id)}
 function setPreview(img,f){const url=urlFor(getAsset(f));if(!url){img.hidden=true;img.removeAttribute("src");return}if(img.getAttribute("src")!==url)img.src=url;img.hidden=false}
 function draw(i){const f=draft?.frames[i];setPreview($("motionImage"),f);setPreview($("motionGhost"),$("motionOnion").checked&&i>0?draft.frames[i-1]:null);$("motionPlaceholder").hidden=!!urlFor(getAsset(f));$("motionPlaceholder").textContent=f?"フレーム "+(i+1)+"（画像なし）":"フレームを追加";
 $("motionAnchor").style.left=(draft?.anchorX??.5)*100+"%";$("motionAnchor").style.top=(draft?.anchorY??.95)*100+"%";$("motionCanvas").style.aspectRatio=(draft?.width??1024)+"/"+(draft?.height??1024);
 $("motionPlayLabel").textContent=f?(i+1)+"/"+draft.frames.length+"　"+f.ms+"ms"+(f.id===draft.impactFrameId?"　命中":""):"フレームなし";
 }
 function syncFields(){if(!draft)return;for(const [id,key] of [["motionName","name"],["motionWeapon","weapon"],["motionPose","pose"],["motionWidth","width"],["motionHeight","height"],["motionX","anchorX"],["motionY","anchorY"],["motionFacing","facing"]])$(id).value=draft[key];$("motionClassId").value=draft.classId??"";$("motionLoop").checked=draft.loop}
 function renderList(){opt($("motionList"),[["","新規モーション"],...data.motions.filter(m=>m.character===charId).map(m=>[m.id,(m.name||M.poses[m.pose])+"｜"+M.weapons[m.weapon]+"｜"+(m.classId??"基本外見")])],data.motions.some(m=>m.id===draft?.id)?draft.id:"")}
 function renderSharedList(){
 if(!S)return;
 const entries=catalog?.shared.entries.filter(e=>e.motion.character===charId)||[];
 const prev=$("motionSharedList").value;
 opt($("motionSharedList"),[["","共有モーションを選択"],...entries.map(e=>[e.motion.id,(e.status==="ready"?"画像参照準備済み":"下書き")+"｜"+(e.motion.name||M.poses[e.motion.pose])+"｜"+M.weapons[e.motion.weapon]+"｜"+(e.motion.classId??"基本外見")])],prev);
 $("motionSharedCopy").disabled=!catalog||!$("motionSharedList").value;
 $("motionSharedRequest").disabled=!catalog;
 }
 async function fetchShared(){
  const token=++sharedToken;$("motionSharedFetch").disabled=true;
  try{sharedMessage("共通索引を取得中…");const next=await S.fetchCatalog(api.fetch||root.fetch.bind(root));if(token!==sharedToken)return;catalog=next;renderSharedList();await refresh();sharedMessage("共有モーション "+catalog.shared.entries.length+"件／戦闘用共有画像 "+catalog.images.size+"件。画像本体は必要時に読み込みます。")}
  catch(e){if(token===sharedToken){catalog=null;renderSharedList();sharedMessage("取得できません："+e.message+"。端末保存は変更していません。")}}
  finally{if(token===sharedToken)$("motionSharedFetch").disabled=false}
 }
 function copyShared(){
  if(!catalog)return;const entry=catalog.shared.entries.find(e=>e.motion.id===$("motionSharedList").value&&e.motion.character===charId);
  if(!entry||!allowed())return;
  choose(S.copyForEdit(entry));mark();sharedMessage("新しいIDで編集用コピーを作成しました。元の共有定義は変更しません。")
 }
 function requestShared(){
  try{if(!catalog||!draft)throw Error("先に共通保管庫を取り寄せてください");readFields();
   const req=S.buildRequest(draft,$("motionSharedMode").value,catalog.images,catalog.shared);
   const u=URL.createObjectURL(new Blob([JSON.stringify(req,null,2)],{type:"application/json"})),a=h("a",{href:u,download:"valdia-motion-registration-request.json"});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
   sharedMessage("登録依頼JSONを出力しました。GitHubにはまだ書き込んでいません。ChatGPTに渡して確認してください。")
  }catch(e){sharedMessage("登録依頼を作れません："+e.message)}
 }
 function readFields(){if(!draft)return;for(const [id,key] of [["motionName","name"],["motionWeapon","weapon"],["motionPose","pose"],["motionFacing","facing"]])draft[key]=$(id).value;for(const [id,key] of [["motionWidth","width"],["motionHeight","height"],["motionX","anchorX"],["motionY","anchorY"]])draft[key]=Number($(id).value);const classId=$("motionClassId").value.trim();if(classId)draft.classId=classId;else delete draft.classId;draft.loop=$("motionLoop").checked}
 function renderFrames(){
  const list=$("motionFrames");list.replaceChildren();
  if(!draft)return;selected=Math.min(Math.max(0,selected),draft.frames.length-1);
  draft.frames.forEach((f,i)=>{const a=getAsset(f),check=M.checkFrame(draft,f,assets);const row=h("div",{class:"motion-frame"+(selected===i?" chosen":"")});
   const b=h("button",{type:"button",text:"F"+(i+1)+(f.id===draft.impactFrameId?" ★":""),onclick:()=>{stop();selected=i;renderFrames();draw(i)}});
   const sel=h("select");const items=[["pending:","未登録（仮フレーム）"],...assets.map(a=>[a.source+":"+a.id,(a.source==="local"?"端末｜":"GitHub｜")+a.name])];const value=f.source+":"+f.assetId;if(!items.some(a=>a[0]===value))items.push([value,"参照なし｜"+f.assetId]);opt(sel,items,value);sel.onchange=()=>{const p=sel.value.indexOf(":");f.source=sel.value.slice(0,p);f.assetId=sel.value.slice(p+1);stop();mark();renderFrames();draw(selected)};
   const ms=h("input",{type:"number",min:40,max:10000,step:10,value:f.ms,title:"表示時間（ms）"});ms.onchange=()=>{f.ms=Number(ms.value);stop();mark();renderFrames();draw(selected)};
   const label=h("small",{text:check.label,class:check.ok?"motion-ok":"motion-warn"});row.append(b,sel,ms,label);list.append(row);
  });
  $("motionAdd").disabled=draft.frames.length>=32;$("motionRemove").disabled=selected<0;$("motionUp").disabled=selected<=0;$("motionDown").disabled=selected<0||selected>=draft.frames.length-1;$("motionImpact").disabled=selected<0;
  $("motionDuration").textContent="合計 "+M.duration(draft)+"ms ／ 命中 "+(M.impactTime(draft)===null?"未設定":M.impactTime(draft)+"ms");
 }
 function refreshPreview(){renderFrames();draw(selected)}
 function choose(m){stop();draft=m?JSON.parse(JSON.stringify(m)):M.blank(charId);dirty=false;selected=draft.frames.length?0:-1;syncFields();renderList();renderSharedList();refreshPreview();message(m?"モーションを読み込みました":"新規モーション（画像なしで編集可能）");saveWorking()}
 async function refresh(){const token=++refreshToken;try{const list=await api.local();if(token!==refreshToken)return;stop();release();assets=M.candidates(charId,list,catalog?[...catalog.images.values()].map(a=>({...a,category:"battle"})):api.shared());refreshPreview();message(dirty?"編集中・未保存":"素材一覧を更新しました（"+assets.length+"件）")}catch(e){message("素材一覧を取得できません："+e.message)}}
 function chooseChar(){const next=$("motionCharacter").value;if(next===charId)return;if(!allowed()){$("motionCharacter").value=charId;return}charId=next;assets=[];release();choose(null);refresh()}
 function syncCharacters(){const chars=api.characters();if(!chars.length)return;const selectedChar=api.selected();const next=chars.some(c=>c.id===charId)?charId:(chars.some(c=>c.id===selectedChar)?selectedChar:chars[0].id);opt($("motionCharacter"),chars.map(c=>[c.id,c.name]),next);if(next!==charId){charId=next;choose(null);refresh()}}
 function save(){try{readFields();const m=M.normalizeMotion(draft);const next=JSON.parse(JSON.stringify(data));const index=next.motions.findIndex(x=>x.id===m.id);if(index<0)next.motions.push(m);else next.motions[index]=m;persist(next);draft=JSON.parse(JSON.stringify(m));dirty=false;renderList();refreshPreview();saveWorking();message("端末に保存しました。共有にはJSON出力が必要です。")}catch(e){message("保存できません："+e.message)}}
 function download(){try{const content=JSON.stringify(M.normalize(data),null,2),u=URL.createObjectURL(new Blob([content],{type:"application/json"})),a=h("a",{href:u,download:"valdia-character-motions.json"});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);message("保存済みモーションJSONを出力しました（画像本体は含みません）")}catch(e){message(e.message)}}
 async function importFile(file){if(!file)return;try{if(file.size>5*1024*1024)throw Error("JSONは5MB以内");const raw=M.normalize(JSON.parse(await file.text())),r=M.merge(data,raw);if(!confirm("追加 "+r.added+"件、既存IDは上書きせず "+r.skipped+"件スキップ。読み込みますか？"))return;persist(r.data);renderList();message("追加 "+r.added+"件。画像は既存IDを参照します。")}catch(e){message("読み込み失敗："+e.message)}}
 function play(){try{readFields();M.normalizeMotion(draft);if(!draft.frames.length)throw Error("フレームを追加してください");stop();playing=true;const start=performance.now();function tick(now){if(!playing)return;const speed=Number($("motionSpeed").value),elapsed=(now-start)*speed,idx=M.frameAt(draft,elapsed);draw(idx);if(!draft.loop&&elapsed>=M.duration(draft)){playing=false;return}raf=requestAnimationFrame(tick)}raf=requestAnimationFrame(tick)}catch(e){message(e.message)}}
 opt($("motionWeapon"),Object.entries(M.weapons));opt($("motionPose"),Object.entries(M.poses));$("motionCharacter").onchange=chooseChar;$("motionList").onchange=()=>{const id=$("motionList").value;if(!allowed()){renderList();return}choose(data.motions.find(m=>m.id===id))};$("motionNew").onclick=()=>{if(allowed())choose(null)};
 for(const id of ["motionName","motionWeapon","motionPose","motionClassId","motionWidth","motionHeight","motionX","motionY","motionFacing","motionLoop"])$(id).onchange=()=>{stop();readFields();mark();refreshPreview()};
 $("motionAdd").onclick=()=>{if(draft.frames.length>=32)return;stop();draft.frames.push(M.frame());selected=draft.frames.length-1;mark();refreshPreview()};
 $("motionRemove").onclick=()=>{stop();if(M.remove(draft,selected)){mark();refreshPreview()}};
 for(const [id,d] of [["motionUp",-1],["motionDown",1]])$(id).onclick=()=>{stop();if(M.move(draft,selected,d)){selected+=d;mark();refreshPreview()}};
 $("motionImpact").onclick=()=>{const f=draft.frames[selected];if(!f)return;draft.impactFrameId=draft.impactFrameId===f.id?null:f.id;mark();refreshPreview()};
 $("motionMatch").onclick=()=>{const a=getAsset(draft.frames[selected]);if(!a||!Number.isInteger(a.width)||!Number.isInteger(a.height)){message("寸法が確認済みのフレームを選択してください");return}draft.width=a.width;draft.height=a.height;syncFields();mark();refreshPreview()};
 $("motionSave").onclick=save;$("motionDelete").onclick=()=>{if(!data.motions.some(m=>m.id===draft?.id)){message("保存済みのモーションを選んでください");return}if(!confirm("モーション定義だけを削除します。元画像は保持されます。よいですか？"))return;try{persist({...data,motions:data.motions.filter(m=>m.id!==draft.id)});choose(null);message("モーション定義を削除しました。")}catch(e){message(e.message)}};
 $("motionExport").onclick=download;$("motionImport").onclick=()=>$("motionImportFile").click();$("motionImportFile").onchange=async()=>{await importFile($("motionImportFile").files[0]);$("motionImportFile").value=""};
 if(S){$("motionSharedFetch").onclick=fetchShared;$("motionSharedList").onchange=renderSharedList;$("motionSharedCopy").onclick=copyShared;$("motionSharedRequest").onclick=requestShared;renderSharedList()}else if($("motionSharedFetch")){$("motionSharedFetch").disabled=true;sharedMessage("共通保管庫モジュールを読み込めません。端末編集は引き続き利用できます。")}
 $("motionRefresh").onclick=()=>{syncCharacters();refresh()};$("motionPlay").onclick=play;$("motionStop").onclick=()=>{stop();draw(selected)};$("motionOnion").onchange=()=>draw(selected);
 root.addEventListener("pagehide",()=>{stop();release()});document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
 syncCharacters();restoreWorking();
 return {refreshCharacters:syncCharacters,refreshAssets:refresh,hasUnsaved:()=>dirty};
}
root.ValdiaMotionPanel={mount};
})(window);
