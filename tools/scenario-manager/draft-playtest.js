/* Same-browser test handoff and local faction audio. Never writes a chapter,
 * registered master, campaign save or registration request. */
(function(root){"use strict";
const need=(v,m)=>{if(!v)throw Error(m)},id=v=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(v)&&!["constructor","prototype","__proto__"].includes(v),copy=x=>JSON.parse(JSON.stringify(x));
const draftKey="chapter-playtest-v1",stageWorkKey="chapter-stage-work-v1",MAX_AUDIO=20*1024*1024,MAX_LOCAL=16*1024*1024;
const types={mp3:"audio/mpeg",m4a:"audio/mp4",aac:"audio/aac",wav:"audio/wav",ogg:"audio/ogg",opus:"audio/ogg",flac:"audio/flac"};
const token=()=>root.crypto.randomUUID?root.crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2);
async function write(key,data){const d=root.ValdiaEditorDraft.create({key,snapshot:()=>data,restore:()=>{},notice:()=>{},reset:()=>{},rootNode:null});await d.start();need(await d.save(),"端末に試験データを保存できません")}
function stageCheck(stage){need(stage?.schema==="valdia-stage-draft"&&stage.version===1&&stage.status==="draft"&&id(stage.id)&&id(stage.designVersion)&&Array.isArray(stage.placements)&&Array.isArray(stage.events)&&stage.deployment,"テスト元ステージが不正です");root.ValdiaScenarioMap.validateMap(stage.map);return stage}
function pathCheck(path){return typeof path==="string"&&/^stages\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(path)}
async function published(base,chapter=null){const read=async path=>{need(pathCheck(path),"章の参照先が不正です");const r=await fetch(new URL(path,base),{cache:"no-store"});need(r.ok,"本編データを取得できません："+path);return r.json()};const m=await read("stages/story-manifest.json"),id=chapter??m.stageIds?.[0];need(id&&m.stageFiles?.[id],"対象章が未登録です。シナリオ管理でステージを取り込んでください");const stage=stageCheck(await read(m.stageFiles[id]));need(stage.id===id&&stage.designVersion===m.designVersion,"章ID・人物制作版が不一致です");return stage}
async function sourceStage(base,session=null){if(session)return stageCheck(session.stage);const d=await root.ValdiaEditorDraft.readWorking("scenario-manager-v1");if(d){const c=d.chapters?.find(x=>x.id===d.selected);need(c,"シナリオ管理の選択章が不正です");if(c.stage)return stageCheck(c.stage);return published(base,c.id)}return published(base)}
 
function sameSource(a,b){const withoutMap=x=>{const y=copy(x);delete y.map;return y};return JSON.stringify(withoutMap(a))===JSON.stringify(withoutMap(b))}
function matchingWork(w,stage,scenarioToken){return w?.version===1&&w.scenarioToken===scenarioToken&&w.source&&(sameSource(w.source,stage)||root.ValdiaScenarioMap.same(w.stage,stage))&&w.stage?.id===stage.id}
async function stageForEditor(base,session=null,{scenarioToken=null,withWork=true}={}){const stage=await sourceStage(base,session);if(!withWork)return stage;const w=await root.ValdiaEditorDraft.readWorking(stageWorkKey);return matchingWork(w,stage,scenarioToken)?stageCheck(w.stage):stage}
function validateStageWork(w){need(w?.version===1&&id(w.token)&&w.source&&w.stage?.id===w.source.id,"兵士配置の編集データがありません。マップエディタから開き直してください");stageCheck(w.source);validateSnapshot({...w,from:"editor"});return w}
async function prepareStageWork({stage,map,tiles,scenarioToken=null,animatedGpu=false}){
 stage=stageCheck(stage);let w,previous;
 const d=root.ValdiaEditorDraft.create({key:stageWorkKey,snapshot:()=>w,restore:x=>{previous=validateStageWork(x)},notice:()=>{},reset:()=>{},rootNode:null});await d.start();
 const same=matchingWork(previous,stage,scenarioToken);
 if(previous&&!same)need(root.confirm("別の兵士配置の仮保存があります。新しい章・編集元の配置に切り替えますか？（共同保管庫は変更しません）"),"切り替えを中止しました");
 w=validateStageWork({version:1,token:token(),source:copy(stage),stage:root.ValdiaScenarioMap.replaceMap(same?previous.stage:stage,map),tiles:copy(tiles),...(same&&previous.deploymentFormDraft?{deploymentFormDraft:copy(previous.deploymentFormDraft)}:{}),scenarioToken,animatedGpu:!!animatedGpu,createdAt:Date.now()});need(await d.save(),"兵士配置の編集データを保存できません");
 return w
}
async function launchStageEditor(opts){const w=await prepareStageWork(opts);return stageEditUrl(w.token,opts.base)}
function stageEditUrl(t,base){const u=new URL("workbench/stage-editor/",base);u.searchParams.set("stageEdit",t);return u.href+"#stagePlacement"}
async function readStageWork(t){const w=validateStageWork(await root.ValdiaEditorDraft.readWorking(stageWorkKey));need(w.token===t,"別の配置編集が始まりました。マップエディタから開き直してください");return w}

// The map editor owns its IndexedDB draft. Read it without mutating any records.
async function readMapDraft(scenarioToken){
 const db=await new Promise((resolve,reject)=>{const q=root.indexedDB.open("valdia-hex-editor-v1");q.onupgradeneeded=()=>{q.transaction.abort()};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(Error("マップの仮保存を開けません"))});
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction(["drafts"],"readonly"),q=tx.objectStore("drafts").get(scenarioToken?"scenario-map:"+scenarioToken:"current");q.onsuccess=()=>resolve(q.result?.data?.map??null);q.onerror=()=>reject(q.error)})}finally{db.close()}
}
async function scenarioWork(stage,{scenarioToken=null,required=false}={}){
 stageCheck(stage);
 const raw=await root.ValdiaEditorDraft.readWorking(stageWorkKey);
 if(!raw||raw.stage?.id!==stage.id){need(!required,"この章の配置仮保存がありません。マップエディタから兵士配置を開いてください");return null}
 const w=validateStageWork(raw);
 if(w.scenarioToken!==scenarioToken){need(!required,"別のマップ編集セッションです。元の章編集画面から戻ってください");return null}
 need(root.ValdiaScenarioMap.same(w.source,stage)||root.ValdiaScenarioMap.same(w.stage,stage),"章データが更新されています。マップから兵士配置を開き直してください（古いデータは保持）");
 need(!w.deploymentFormDraft,"出撃人数の入力が未反映です。配置画面で確認してください");
 const map=await readMapDraft(w.scenarioToken);
 need(map&&root.ValdiaScenarioMap.same(root.ValdiaScenarioMap.replaceMap(w.stage,map).map,w.stage.map),"マップが配置保存後に変更されています。現在のマップで兵士配置を開き、保存してから再試験してください");
 return w
}
async function readLocalTiles(map,base){
 // Published-only maps can be tested without a local asset database.
 const db=await new Promise((resolve,reject)=>{const q=root.indexedDB.open("valdia-hex-editor-v1");let absent=false;q.onupgradeneeded=()=>{absent=true;q.transaction.abort()};q.onsuccess=()=>resolve(q.result);q.onerror=()=>absent?resolve(null):reject(Error("端末素材を読み込めません"))});
 if(!db)return [];
 try{const tiles=await new Promise((resolve,reject)=>{const q=db.transaction("tiles","readonly").objectStore("tiles").getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});return await collectLocalTiles(map,tiles,base)}finally{db.close()}
}
function musicKey(chapter,faction){need(id(chapter)&&id(faction),"章・陣営IDが不正です");return "turn-bgm:"+chapter+":"+faction}
function audioType(file){need(file instanceof Blob&&file.size>0&&file.size<=MAX_AUDIO,"音声は1曲20MB以下にしてください");const ext=String(file.name??"").split(".").pop().toLowerCase();need(Object.hasOwn(types,ext)&&(!file.type||file.type.startsWith("audio/")||file.type==="application/octet-stream"||file.type==="video/mp4"&&ext==="m4a"),"MP3・M4A・AAC・WAV・OGG・OPUS・FLACを選んでください");return types[ext]}
async function setMusic(chapter,faction,file){let record=null;if(file){const mime=audioType(file);record={name:String(file.name).slice(0,180),blob:new Blob([file],{type:mime})}}await write(musicKey(chapter,faction),record);return record}
async function readMusic(chapter,faction){const r=await root.ValdiaEditorDraft.readWorking(musicKey(chapter,faction));if(r===null||r===undefined)return null;need(typeof r.name==="string"&&r.blob instanceof Blob&&r.blob.size>0&&r.blob.size<=MAX_AUDIO&&r.blob.type.startsWith("audio/"),"端末BGMの形式が不正です");return r}
function allowedImage(src,base){
 if(typeof src!=="string"||!src)return "";
 // Older downloads can be stored with an octet-stream MIME. Only recognize actual raster signatures.
 const data=/^data:([^;,]*);base64,([a-zA-Z0-9+/=\s]+)$/i.exec(src);
 if(data){const payload=data[2].replace(/\s/g,""),mime=data[1].toLowerCase();
  if(["image/png","image/webp","image/jpeg"].includes(mime))return "data:"+mime+";base64,"+payload;
  if(!mime||mime==="application/octet-stream"){try{const raster=payload.startsWith("iVBORw0KGgo")?"image/png":payload.startsWith("/9j/")?"image/jpeg":payload.startsWith("UklGR")&&atob(payload.slice(0,16)).slice(8,12)==="WEBP"?"image/webp":"";return raster?"data:"+raster+";base64,"+payload:""}catch(_){return ""}}return ""
 }
 try{const u=new URL(src,src.startsWith("../../maps/terrain/masters/")?new URL("tools/hex-map-editor/",base):base);return u.origin===new URL(base).origin&&u.pathname.startsWith(new URL(base).pathname+"maps/terrain/masters/")||u.origin==="https://raw.githubusercontent.com"&&/^\/miyabi201938-lang\/VALDIA-SRPG-empty\/[a-f0-9]{40}\/maps\/terrain\/masters\//.test(u.pathname)?u.href:""}catch(_){return ""}
}
function imageRef(src,base){
 if(typeof src==="string"){const main=/^https:\/\/raw\.githubusercontent\.com\/miyabi201938-lang\/VALDIA-SRPG-empty\/main\/maps\/terrain\/masters\/(.+)$/.exec(src);if(main)src=main[1]}
 if(typeof src==="string"&&/^(ground|decoration|objects)\/[a-zA-Z0-9_-]+\.(png|webp|jpe?g|svg)$/.test(src))return new URL("maps/terrain/masters/"+src,base).href;
 return allowedImage(src,base)
}
function localTiles(map,tiles,base,index=null){
 const by=new Map(tiles.map(t=>[t.id,t])),shared=new Map([...(index?.tiles??[]),...(index?.archivedTiles??[])].map(t=>[t.id,t])),used=new Set([...Object.values(map.cells),...map.objects.map(o=>o.id)].filter(Boolean)),out=[],errors=[];let total=0;
 const first=(...values)=>{for(const v of values){const src=imageRef(v,base);if(src)return src}return ""};
 for(const key of used){const t=by.get(key),registered=shared.get(key);if(!t){for(const part of registered?.compositeParts??[])if(part?.id)used.add(part.id);if(index&&!registered)errors.push("素材なし："+key);continue}
  need(id(t.id),"素材IDが不正です");for(const part of t.compositeParts??[])if(part?.id)used.add(part.id);
  if(t.remoteRegistered&&!t.terrainEffectEdited&&(!index||registered))continue;
  const image=first(t.dataUrl,t.src,t.image,t.remoteImage);
  if(!image){errors.push("1枚目なし："+t.name);continue}
  const sharedImage=registered&&imageRef(registered.image,base);
  let sharedMatch=registered&&(image===sharedImage||(t.remoteRegistered&&t.remoteImage===registered.image));
  if(!sharedMatch&&registered&&(t.animation||t.destruction)&&index.imageHashes?.[registered.image]&&root.ValdiaAssetHashes?.pngHash){try{sharedMatch=root.ValdiaAssetHashes.pngHash(image)===index.imageHashes[registered.image]}catch(_){}}
  const second=t.animation?first(t.animation.frame2DataUrl,t.animation.frame2Src,t.animation.frame2Image,sharedMatch&&registered.animation?.frame2Image):"";
  const destroyed=t.destruction?first(t.destruction.dataUrl,t.destruction.src,t.destruction.image,sharedMatch&&registered.destruction?.image):"";
  if(t.destruction&&!destroyed){errors.push("破壊後画像なし："+t.name);continue}
  total+=image.length+second.length+destroyed.length;
  const row=copy(t);delete row.dataUrl;delete row.src;row.image=image;
  if(row.animation){if(second){delete row.animation.frame2DataUrl;delete row.animation.frame2Image;row.animation.frame2Src=second}else{delete row.animation;row.draftVisualWarning="2枚目が見つからないため試験中のみ静止表示："+t.name}}
  if(row.destruction){delete row.destruction.dataUrl;delete row.destruction.src;row.destruction.image=destroyed}out.push(row)
 }
 need(!errors.length,"試験用素材を確認してください：\n"+errors.join("\n"));
 need(total<=MAX_LOCAL,"未登録素材が多すぎます。共有素材に登録するか素材数を減らしてください");return out
}
async function collectLocalTiles(map,tiles,base){
 let index=null;try{const r=await fetch(new URL("maps/terrain/masters/library-index.json",base),{cache:"no-store"});if(r.ok){const j=await r.json();if(j.format==="valdia-hex-tile-library"&&Array.isArray(j.tiles))index=j}}catch(e){console.warn("共有素材一覧を確認できません",e)}
 const out=localTiles(map,tiles,base,index);
 const warnings=out.map(t=>t.draftVisualWarning).filter(Boolean);
 if(warnings.length&&typeof root.alert==="function")root.alert("テスト用の表示について（元の素材は変更しません）\n"+warnings.join("\n"));
 return out
}
function validateSnapshot(s){need(s?.version===1&&id(s.token)&&["editor","scenario","stage"].includes(s.from)&&Array.isArray(s.tiles)&&s.tiles.length<=512,"編集中テストのデータがありません。制作画面から開き直してください");stageCheck(s.stage);need(s.tiles.every(t=>id(t?.id)&&["ground","decal","object"].includes(t.kind)&&typeof t.image==="string"&&t.image),"試験素材形式不正");need(JSON.stringify(s.tiles).length<=MAX_LOCAL+1024*1024,"試験素材データが大きすぎます");if(s.scenarioToken!==null)root.ValdiaScenarioMap.key(s.scenarioToken);if(s.from==="stage")need(id(s.stageEditToken),"配置編集識別子不正");return s}
async function launch({stage,map=null,tiles=[],from="scenario",scenarioToken=null,stageEditToken=null,base,animatedGpu=false}){
 stage=stageCheck(stage);if(map)stage=root.ValdiaScenarioMap.replaceMap(stage,map);
 const s=validateSnapshot({version:1,token:token(),stage:copy(stage),tiles:copy(tiles),from,scenarioToken,stageEditToken,animatedGpu:!!animatedGpu,createdAt:Date.now()});await write(draftKey,s);
 const u=new URL("workbench/stage-editor/integration-preview.html",base);u.searchParams.set("draftTest",s.token);u.searchParams.set("devTest","1");if(animatedGpu)u.searchParams.set("animatedGpu","1");return u.href
}
async function readTest(token){need(id(token),"テスト識別子不正");const s=validateSnapshot(await root.ValdiaEditorDraft.readWorking(draftKey));need(s.token===token,"別のテストが作成されました。制作画面から開き直してください");return s}
function returnUrl(s,base){if(s.from==="stage")return stageEditUrl(s.stageEditToken,base);const u=new URL(s.from==="editor"?"tools/hex-map-editor/":"tools/scenario-manager/",base);if(s.scenarioToken)u.searchParams.set("scenarioMap",s.scenarioToken);if(s.from==="editor"&&s.animatedGpu)u.searchParams.set("animatedGpu","1");return u.href}
const api={stageCheck,stageForEditor,stageWorkKey,scenarioWork,readLocalTiles,prepareStageWork,launchStageEditor,readStageWork,validateStageWork,published,localTiles,collectLocalTiles,launch,readTest,returnUrl,setMusic,readMusic,audioType};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaDraftPlaytest=api
})(globalThis);

