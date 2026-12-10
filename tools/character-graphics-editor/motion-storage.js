/* 共通モーション保管庫 v0.1 / 公開読取と登録依頼のみ */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./motion-model.js"));else root.ValdiaMotionStorage=factory(root.ValdiaMotionModel)})(typeof globalThis!=="undefined"?globalThis:this,function(M){
"use strict";
if(!M)throw Error("Motion model required");
const base="https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/main/";
const motionPath="assets/character-library/motion-index.json",imagePath="assets/character-library/index.json";
const schema="valdia-shared-motion-index",requestSchema="valdia-shared-motion-request";
const key=v=>typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(v);
function need(v,msg){if(!v)throw Error(msg)}
function empty(){return {schema,version:1,entries:[]}}
function normalize(raw){
 need(raw?.schema===schema&&raw.version===1&&Array.isArray(raw.entries)&&raw.entries.length<=2000,"共有モーション索引の形式が不正です");
 const ids=new Set();const entries=raw.entries.map(e=>{
  need(e&&["draft","ready"].includes(e.status),"共有状態が不正です");
  const motion=M.normalizeMotion(e.motion);
  need(!ids.has(motion.id),"共有モーションIDが重複しています");ids.add(motion.id);
  need(motion.frames.every(f=>f.source!=="local"),"端末画像は共有できません");
  if(e.status==="ready")need(motion.frames.length&&motion.frames.every(f=>f.source==="github"),"正式素材参照には全フレームの共有画像が必要です");
  return {status:e.status,motion}
 });return {schema,version:1,entries}
}
function safePath(p){return typeof p==="string"&&p.startsWith("characters/")&&/\.png$/i.test(p)&&!p.includes("\\")&&!/[\u0000-\u001f?#%]/.test(p)&&p.split("/").every(s=>s&&s!=="."&&s!=="..")}
function imageIndex(raw){
 need(raw?.schema==="valdia-github-character-library"&&raw.version===1&&raw.mode==="read-only"&&Array.isArray(raw.assets),"人物画像索引が不正です");
 const ids=new Set(),map=new Map();
 for(const a of raw.assets){
  if(!a||!key(a.id))continue;
  need(!ids.has(a.id),"人物画像IDが重複しています");ids.add(a.id);
  if(!key(a.character)||!["battle","animation"].includes(a.category)||!safePath(a.path))continue;
  if(typeof a.status==="string"&&/参考|未採用|却下|archived|reference/i.test(a.status))continue;
  map.set(a.id,{id:a.id,character:a.character,path:a.path,width:a.width,height:a.height,hasAlpha:a.hasAlpha,name:typeof a.name==="string"?a.name:a.id})
 }
 return map
}
function inspect(m,index){
 const issues=[],refs=[];
 for(const f of m.frames){
  if(f.source!=="github"){issues.push({frameId:f.id,reason:f.source==="local"?"端末画像":"未登録"});continue}
  const a=index.get(f.assetId);
  if(!a||a.character!==m.character){issues.push({frameId:f.id,reason:"共有画像なし・人物違い"});continue}
  if(a.width!==m.width||a.height!==m.height||a.hasAlpha!==true){issues.push({frameId:f.id,reason:"寸法・透過未確認または不一致"});continue}
  refs.push({frameId:f.id,assetId:a.id,url:base+a.path.split("/").map(encodeURIComponent).join("/")})
 }
 return {ready:m.frames.length>0&&issues.length===0,issues,refs}
}
function validateEntry(e,index){
 const m=M.normalizeMotion(e.motion),report=inspect(m,index);
 need(m.frames.every(f=>f.source!=="local"),"端末画像IDを共有画像IDに選び直してください");
 need(m.frames.every(f=>f.source!=="github"||index.get(f.assetId)?.character===m.character),"共有画像IDまたは人物が一致しません");
 if(e.status==="ready")need(report.ready,"全フレームの寸法・透過と共有IDを確認してください");
 return report
}
function buildRequest(motion,status,index,shared){
 const entry=normalize({...empty(),entries:[{status,motion}]}).entries[0];
 validateEntry(entry,index);
 need(!normalize(shared).entries.some(e=>e.motion.id===entry.motion.id),"同じ共有IDは登録済みです。別IDのコピーを作成してください");
 return {schema:requestSchema,version:1,operation:"add",entry}
}
function applyRequest(raw,request,index){
 need(request?.schema===requestSchema&&request.version===1&&request.operation==="add","共有登録依頼の形式が不正です");
 const r=normalize(raw),entry=normalize({...empty(),entries:[request.entry]}).entries[0];
 validateEntry(entry,index);
 need(!r.entries.some(e=>e.motion.id===entry.motion.id),"共有ID重複：上書きしません");
 r.entries.push(entry);return normalize(r)
}
function copyForEdit(entry,makeId=M.uid){
 const m=M.normalizeMotion(entry.motion);m.id=makeId();return M.normalizeMotion(m)
}
function asLibrary(raw,index,includeDraft=false){
 const entries=normalize(raw).entries.filter(e=>(includeDraft||e.status==="ready")&&e.motion.frames.every(f=>f.source!=="github"||index.get(f.assetId)?.character===e.motion.character)&&(e.status==="draft"||inspect(e.motion,index).ready));
 return M.normalize({...M.empty(),motions:entries.map(e=>e.motion)})
}
async function fetchCatalog(fetcher){
 async function read(path){const r=await fetcher(base+path,{cache:"no-store"});if(!r.ok)throw Error("索引取得失敗 HTTP "+r.status);return r.json()}
 const [m,a]=await Promise.all([read(motionPath),read(imagePath)]);
 return {shared:normalize(m),images:imageIndex(a)}
}
function createLoader(index,load,max=24){
 need(Number.isInteger(max)&&max>0,"キャッシュ上限が不正です");const cache=new Map();
 function urlFor(m,f){if(f?.source!=="github")return "";return inspect({...m,frames:[f]},index).refs[0]?.url||""}
 function get(m,f){
  const url=urlFor(m,f);if(!url)return Promise.resolve(null);
  if(cache.has(url)){const p=cache.get(url);cache.delete(url);cache.set(url,p);return p}
  const p=Promise.resolve().then(()=>load(url)).catch(e=>{if(cache.get(url)===p)cache.delete(url);throw e});
  cache.set(url,p);while(cache.size>max)cache.delete(cache.keys().next().value);return p
 }
 return {get,urlFor,clear:()=>cache.clear(),size:()=>cache.size}
}
return {base,motionPath,imagePath,schema,requestSchema,empty,normalize,imageIndex,inspect,validateEntry,buildRequest,applyRequest,copyForEdit,asLibrary,fetchCatalog,createLoader}
});
