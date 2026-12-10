/* モーション画像の遅延参照／ゲーム未接続 */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("../character-graphics-editor/motion-storage.js"));else root.ValdiaBattleMotionAssets=factory(root.ValdiaMotionStorage)})(typeof globalThis!=="undefined"?globalThis:this,function(S){
"use strict";
function readLocal(dbFactory,id){
 return new Promise((resolve,reject)=>{
  if(!dbFactory){reject(Error("端末画像庫を利用できません"));return}
  const q=dbFactory.open("valdia-character-graphics-v2",1);
  q.onupgradeneeded=()=>{q.transaction.abort()};
  q.onerror=()=>reject(q.error||Error("端末画像庫なし"));
  q.onsuccess=()=>{const db=q.result;try{const tx=db.transaction("images","readonly"),r=tx.objectStore("images").get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tx.oncomplete=()=>db.close();tx.onabort=()=>db.close();tx.onerror=()=>db.close()}catch(e){db.close();reject(e)}};
 });
}
function create({read,makeURL,revokeURL,notify=()=>{},max=24}){
 let index=new Map(),cache=new Map(),generation=0;
 function clear(){generation++;for(const e of cache.values())if(e.url)revokeURL(e.url);cache.clear()}
 function setIndex(v){index=v||new Map();clear()}
 function resolve(f){
  if(!f||f.source==="pending"||!f.assetId)return "";
  if(f.source==="github"){const a=index.get(f.assetId);if(!a||a.character!==f.character||a.width!==f.width||a.height!==f.height||a.hasAlpha!==true)return "";return S.base+a.path.split("/").map(encodeURIComponent).join("/")}
  if(f.source!=="local")return "";
  const key=JSON.stringify([f.assetId,f.character,f.width,f.height]),existing=cache.get(key);
  if(existing){cache.delete(key);cache.set(key,existing);return existing.url||""}
  const e={url:""},g=generation;cache.set(key,e);
  while(cache.size>max){const k=cache.keys().next().value,old=cache.get(k);if(old.url)revokeURL(old.url);cache.delete(k)}
  Promise.resolve().then(()=>read(f.assetId)).then(a=>{
   if(g!==generation||cache.get(key)!==e)return;
   if(a&&a.character===f.character&&["battle","animation"].includes(a.category)&&a.mime==="image/png"&&a.width===f.width&&a.height===f.height&&a.hasAlpha===true&&a.blob)e.url=makeURL(a.blob);
   if(e.url)notify();
  }).catch(()=>{});
  return "";
 }
 return {resolve,setIndex,clear,size:()=>cache.size}
}
return {create,readLocal}
});
