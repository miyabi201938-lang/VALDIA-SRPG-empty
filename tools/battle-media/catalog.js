/* 作業中／未採用／公開機能から未接続 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ValdiaBattleMedia=factory()})(typeof globalThis!=='undefined'?globalThis:this,function factory(){
"use strict";
const schema="valdia-battle-media-index",requestSchema="valdia-battle-media-request",rootPath="assets/battle-library/",terrains=["plain","forest","road","water","city","fort","camp"],weapons=["common","sword","axe","spear","bow","magic","cavalry","unarmed"],effectCues=["ready","release","impact","guard","miss","critical","defeat"],cues=["ready","move","attack","followup","release","impact","guard","miss","critical","defeat"],types=["background","se","effect"];
const need=(v,msg)=>{if(!v)throw Error(msg)},id=v=>typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,119}$/.test(v),num=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
function file(v,folder,pattern){need(typeof v==="string"&&v.startsWith(rootPath+folder+"/")&&pattern.test(v)&&!/[\\%?#\u0000-\u001f]/.test(v)&&v.split("/").every(x=>x&&x!=="."&&x!==".."),"素材パスが不正です");return v}
function image(v,folder,transparent){
 need(v&&num(v.width,16,8192)&&num(v.height,16,8192)&&typeof v.hasAlpha==="boolean"&&(!transparent||v.hasAlpha),"画像の寸法/透過メタデータを確認してください");
 return {path:file(v.path,folder,/\.png$/i),width:v.width,height:v.height,hasAlpha:v.hasAlpha}
}
function cuesFor(type){return type==="se"?cues:effectCues}
function normalizeEntry(e){
 need(e&&id(e.id)&&typeof e.name==="string"&&e.name.trim()&&e.name.length<=120&&types.includes(e.type),"素材ID/名称/分類が不正です");
 const out={id:e.id,name:e.name.trim(),type:e.type};
 if(e.type==="background"){need(terrains.includes(e.terrain)&&["day","night","both"].includes(e.time),"背景地形/時間帯が不正です");return {...out,terrain:e.terrain,time:e.time,image:image(e.image,"backgrounds",false)}}
 need(weapons.includes(e.weapon)&&cuesFor(e.type).includes(e.cue),"武器/演出タイミングが不正です");
 if(e.type==="se"){need(num(e.durationMs,1,60000),"SE長が不正です");return {...out,weapon:e.weapon,cue:e.cue,path:file(e.path,"se",/\.(?:ogg|mp3|wav|m4a)$/i),durationMs:e.durationMs}}
 need(Array.isArray(e.frames)&&e.frames.length>=1&&e.frames.length<=32,"エフェクトは1〜32フレーム");
 const frames=e.frames.map(f=>{need(num(f.ms,40,10000),"表示時間が不正です");return {...image(f,"effects",true),ms:f.ms}});
 need(frames.every(f=>f.width===frames[0].width&&f.height===frames[0].height),"エフェクトの全フレーム寸法を統一してください");
 return {...out,weapon:e.weapon,cue:e.cue,frames}
}
function empty(){return {schema,version:1,entries:[]}}
function paths(e){return e.type==="background"?[e.image.path]:e.type==="se"?[e.path]:e.frames.map(f=>f.path)}
function purpose(e){return e.type==="background"?[e.type,e.terrain,e.time].join(":"):[e.type,e.weapon,e.cue].join(":")}
function normalize(v){need(v?.schema===schema&&v.version===1&&Array.isArray(v.entries)&&v.entries.length<=3000,"素材索引の形式が不正です");const seen=new Set();const entries=v.entries.map(e=>{const a=normalizeEntry(e);need(!seen.has(a.id),"素材ID重複");seen.add(a.id);return a});const out={schema,version:1,entries};
 if(v.history!==undefined){need(Array.isArray(v.history)&&v.history.length<=10000,"旧版履歴が不正です");out.history=v.history.map(h=>{need(h&&num(h.revision,1,10000),"旧版番号が不正です");return {revision:h.revision,entry:normalizeEntry(h.entry)}});const used=new Set();for(const h of out.history){const k=h.entry.id+":"+h.revision;need(!used.has(k),"旧版番号重複");used.add(k);need(entries.some(e=>e.id===h.entry.id&&purpose(e)===purpose(h.entry)),"旧版の用途が不一致")}}
 return out}
function replaceRequest(index,id,next){const x=normalize(index),previous=x.entries.find(e=>e.id===id),entry=normalizeEntry(next);need(previous&&entry.id===id,"既存素材IDを選択してください");need(purpose(previous)===purpose(entry),"差替え時は地形・時間帯・武器・演出位置を変更できません");
 const occupied=new Set([...x.entries,...(x.history||[]).map(h=>h.entry)].flatMap(paths));const newPaths=paths(entry);need(new Set(newPaths).size===newPaths.length&&newPaths.every(p=>!occupied.has(p)),"旧版とは別の未使用パスが必要です");
 const revision=Math.max(0,...(x.history||[]).filter(h=>h.entry.id===id).map(h=>h.revision))+1;
 return {schema:requestSchema,version:1,operation:"replace",expected:previous,revision,entry}
}
function nextRevision(index,id){const x=normalize(index);need(x.entries.some(e=>e.id===id),"既存IDがありません");return Math.max(0,...(x.history||[]).filter(h=>h.entry.id===id).map(h=>h.revision))+2}
function request(e,index=empty()){const entry=normalizeEntry(e),x=normalize(index);need(!x.entries.some(e=>e.id===entry.id),"同一IDは登録済みです");const archived=new Set((x.history||[]).flatMap(h=>paths(h.entry)));const p=paths(entry);need(p.every(v=>!archived.has(v)),"旧版の素材パスは使用できません");return {schema:requestSchema,version:1,operation:"add",entry}}
function apply(index,r){need(r?.schema===requestSchema&&r.version===1&&["add","replace"].includes(r.operation),"登録依頼形式が不正です");const x=normalize(index);if(r.operation==="add"){const q=request(r.entry,x);return normalize({...x,entries:[...x.entries,q.entry]})}
 const q=replaceRequest(x,r.entry?.id,r.entry);need(q.revision===r.revision&&JSON.stringify(q.expected)===JSON.stringify(normalizeEntry(r.expected)),"索引が更新されています。最新版を取得して再依頼してください");
 return normalize({...x,entries:x.entries.map(e=>e.id===q.entry.id?q.entry:e),history:[...(x.history||[]),{revision:q.revision,entry:q.expected}]})
}
function pickBackground(index,terrain,night,preferred){const t=night?"night":"day",a=normalize(index).entries.filter(e=>e.type==="background"&&e.terrain===terrain&&(e.time===t||e.time==="both"));return a.find(e=>e.id===preferred)||a.find(e=>e.time===t)||a[0]||null}
function pickCue(index,type,weapon,cue,preferred){need(["se","effect"].includes(type),"演出素材分類が不正です");const a=normalize(index).entries.filter(e=>e.type===type&&e.cue===cue&&(e.weapon===weapon||e.weapon==="common"));return a.find(e=>e.id===preferred)||a.find(e=>e.weapon===weapon)||a[0]||null}
function frameAt(effect,ms){const a=normalizeEntry(effect);need(a.type==="effect","エフェクトが必要です");let t=Math.max(0,Number.isFinite(ms)?ms:0);for(const f of a.frames){if(t<f.ms)return f;t-=f.ms}return null}
function urlFor(path){const valid=file(path,"backgrounds",/\.png$/i);return "https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/main/"+valid.split("/").map(encodeURIComponent).join("/")}
function assetURL(entry,frame=0){const a=normalizeEntry(entry),p=a.type==="background"?a.image.path:a.type==="se"?a.path:a.frames[frame]?.path;return p?"https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/main/"+p.split("/").map(encodeURIComponent).join("/"):""}
return {schema,requestSchema,rootPath,terrains,weapons,cues,cuesFor,types,empty,normalize,normalizeEntry,request,replaceRequest,nextRevision,apply,pickBackground,pickCue,frameAt,assetURL}
});

