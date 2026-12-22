/* Battle face drafts: character + expression, never the approved asset index. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaSpeechPortraits=api})(globalThis,function(){
"use strict";
const labels=Object.freeze({normal:"通常",attack:"攻撃・追撃",guard:"防御",evade:"回避",hurt:"被弾",lowhp:"瀕死",defeat:"撃破・撤退",victory:"勝利",surprise:"驚愕",anxiety:"焦り",anger:"怒り",roar:"咆哮",fatiguelight:"軽度疲労",fatiguemedium:"中度疲労",fatigueheavy:"重度疲労"});
const expressions=Object.keys(labels);
const aliases={neutral:"normal",normal:"normal",attack:"attack",guard:"guard",evade:"evade",hit:"hurt",hurt:"hurt",lowhp:"lowhp",defeat:"defeat",victory:"victory",surprise:"surprise",anxiety:"anxiety",anger:"anger",roar:"roar",fatiguelight:"fatiguelight",fatiguemedium:"fatiguemedium",fatigueheavy:"fatigueheavy"};
const validId=v=>typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(v)&&!["__proto__","constructor","prototype"].includes(v);
const need=(v,m)=>{if(!v)throw Error(m)};
const canonicalName=name=>name.replace(/ \(\d+\)(?=\.png$)/i,"");
const filenameHint=name=>{const m=/^(.+?)-face-(?:[0-9]+-)?([a-z]+)\.png$/i.exec(canonicalName(name));return m&&Object.hasOwn(aliases,m[2].toLowerCase())?{character:m[1],expression:aliases[m[2].toLowerCase()]}:null};
function assignments(files,character,expression){
 need(validId(character),"人物IDを確認してください");need(files.length>=1&&files.length<=expressions.length,"1〜15枚のPNGを指定してください");
 let total=0;const seen=new Set();
 return files.map(file=>{
  need(!/-overlay-/i.test(file.name),"傷・汗・汚れは下のレイヤーPNG登録へ："+file.name);
  const hint=filenameHint(file.name);if(hint)need(hint.character.toLowerCase()===character.toLowerCase(),"別人物の顔画像です："+file.name);
  const e=files.length===1?(hint?.expression||expression):hint?.expression;
  if(files.length===1&&hint&&expressions.includes(expression))need(hint.expression===expression,"選択した表情とファイル名が異なります："+file.name);
  need(expressions.includes(e),"表情を選ぶか、人物ID-face-番号-表情.png の名前で複数指定してください");
  need(!seen.has(e),"同じ表情が2枚あります："+labels[e]);seen.add(e);
  need(file.size>0&&file.size<=4*1024*1024&&/\.png$/i.test(file.name)&&(file.type===""||file.type==="image/png"),"PNGは1枚4MB以内："+file.name);total+=file.size;need(total<=60*1024*1024,"合計60MB以内");
  return {key:character+"/"+e,character,expression:e,name:file.name,blob:file};
 });
}
function validateCoverage(data,kind){
 let clear=0,painted=0;for(let i=3;i<data.length;i+=4){if(data[i]===0)clear++;else painted++}
 const total=clear+painted;need(total&&painted,"空のPNGは登録できません");
 if(kind==="overlay"){need(clear>=total*.5,"顔グラではなく、傷・汗・汚れだけの透過PNGを指定してください")}
 else need(painted>=total*.1,"傷・汗・汚れだけのPNGではなく、表情画像を指定してください");
}
async function validate(rows,decode){
 for(const r of rows){const b=new Uint8Array(await r.blob.slice(0,8).arrayBuffer());need(b.length===8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v),"PNGではありません："+r.name);const d=await decode(r.blob);need(d.width>0&&d.height>0&&d.width<=2048&&d.height<=2048,"顔画像は2048×2048以内："+r.name)}
 return rows;
}
function createStore(indexedDB,dbName="valdia-battle-face-drafts-v1",allowed=expressions){
 let opening;
 function db(){if(!opening)opening=new Promise((resolve,reject)=>{if(!indexedDB){reject(Error("端末保存庫が使用できません"));return}const q=indexedDB.open(dbName,1);q.onupgradeneeded=()=>q.result.createObjectStore("faces",{keyPath:"key"});q.onsuccess=()=>resolve(q.result);q.onerror=q.onblocked=()=>reject(q.error||Error("顔画像保存庫を開けません"))}).catch(e=>{opening=null;throw e});return opening}
 async function list(){const d=await db();return new Promise((resolve,reject)=>{const q=d.transaction("faces","readonly").objectStore("faces").getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error("顔画像の復元失敗"))})}
 async function change(fn){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction("faces","readwrite");tx.oncomplete=()=>resolve();tx.onerror=tx.onabort=()=>reject(tx.error||Error("顔画像の保存失敗"));try{fn(tx.objectStore("faces"))}catch(e){tx.abort();reject(e)}})}
 return {list,put:rows=>change(s=>rows.forEach(r=>s.put(r))),remove:(c,e)=>{need(validId(c)&&allowed.includes(e),"人物・表情が不正です");return change(s=>s.delete(c+"/"+e))}};
}
const overlayTypes=["wound","sweat","dirt"],overlayLabels={wound:"傷",sweat:"汗",dirt:"汚れ"};
const overlaySlots=overlayTypes.flatMap(k=>[k,k+"-medium",k+"-heavy"]);
const overlaySlotLabels=Object.fromEntries(overlayTypes.flatMap(k=>[[k,overlayLabels[k]+"・軽度"],[k+"-medium",overlayLabels[k]+"・中度"],[k+"-heavy",overlayLabels[k]+"・重度"]]));
function overlayAssignments(files,character,type){
 need(validId(character),"人物IDを確認してください");need(files.length>=1&&files.length<=9,"1〜9枚のPNGを指定してください");
 const used=new Set();let total=0;return files.map(file=>{
  need(!/-face-/i.test(file.name),"表情画像は上の表情PNG登録へ："+file.name);
  const hint=/^(.+?)-overlay-(wound|sweat|dirt)(?:-(light|medium|heavy))?\.png$/i.exec(canonicalName(file.name));
  if(hint)need(hint[1]===character,"別人物のレイヤーです："+file.name);
  const effect=hint?hint[2].toLowerCase()+(hint[3]&&hint[3].toLowerCase()!=="light"?"-"+hint[3].toLowerCase():""):files.length===1?type:"";
  need(overlaySlots.includes(effect),"種類を選択するか、人物ID-overlay-種類.png の名前で選択してください");
  if(files.length===1&&hint&&overlaySlots.includes(type))need(effect===type,"選択したレイヤーの種類とファイル名が異なります");
  need(!used.has(effect),"同じレイヤーが2枚あります："+overlaySlotLabels[effect]);used.add(effect);
  need(file.size>0&&file.size<=4*1024*1024&&/\.png$/i.test(file.name)&&(file.type===""||file.type==="image/png"),"1枚4MB以内のPNGを選択してください");
  total+=file.size;need(total<=36*1024*1024,"合計36MB以内");
  return {key:character+"/"+effect,character,expression:effect,name:file.name,blob:file};
 });
}
const createOverlayStore=indexedDB=>createStore(indexedDB,"valdia-battle-face-overlays-v1",overlaySlots);
function sharedIndex(raw,category="face"){
 need(raw?.schema==="valdia-github-character-library"&&raw.version===1&&Array.isArray(raw.assets),"人物画像索引が不正です");
 const allowed=category==="face"?expressions:overlaySlots;
 return raw.assets.filter(x=>x&&validId(x.id)&&validId(x.character)&&x.category===category&&["ready","adopted","採用済み","正式採用"].includes(x.status)&&allowed.includes(x.expression??(category==="face"?"normal":""))&&typeof x.path==="string"&&x.path.startsWith("characters/")&&/\.png$/i.test(x.path)&&!/[\\?#%\u0000-\u001f]/.test(x.path)&&x.path.split("/").every(p=>p&&p!=="."&&p!=="..")).map(x=>({id:x.id,character:x.character,characterName:x.characterName||x.character,expression:x.expression??"normal",path:x.path,name:x.name||x.path.split("/").pop()}));
}
function catalog(shared,local,allowed=expressions){
 const byKey=new Map();
 for(const x of shared||[])if(validId(x.character)&&allowed.includes(x.expression))byKey.set(x.character+"/"+x.expression,{...x,source:"shared"});
 for(const x of local||[])if(x&&validId(x.character)&&allowed.includes(x.expression)&&x.blob instanceof Blob)byKey.set(x.character+"/"+x.expression,{...x,source:"local"});
 return [...byKey.values()];
}
return {sharedIndex,catalog,labels,expressions,filenameHint,assignments,validate,validateCoverage,createStore,overlayTypes,overlayLabels,overlaySlots,overlaySlotLabels,overlayAssignments,createOverlayStore};
});
