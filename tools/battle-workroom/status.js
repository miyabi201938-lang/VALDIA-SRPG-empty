/* Read-only workspace status. No new persistence or rendering engine. */
(function(root){
"use strict";
const names={mira:"ミラ",gareth:"ガレス",lucas:"ルーカス",gina:"ジーナ",felix:"フェリックス"},terrainNames={plain:"平地",forest:"森林",road:"道路",water:"水辺",city:"市街地",fort:"砦",camp:"野営地"};
function summarize(raw,S,C){
 const read=(key,fn)=>{const item=raw[key];if(!item?.ok)return {ok:false,error:item?.error||"取得失敗"};try{return {ok:true,data:fn(item.value)}}catch(e){return {ok:false,error:e.message}}};
 const images=read("images",v=>{const index=S.imageIndex(v);const face=v.assets.filter(a=>a.category==="face"&&!/参考|未採用|却下|archived|reference/i.test(a.status||""));return {index,face}});
 const motions=read("motions",v=>S.normalize(v).entries);
 const media=read("media",v=>C.normalize(v));
 const speech=read("speech",v=>{if(v?.schema!=="valdia-character-battle-speech"||v.version!==1||!v.profiles||typeof v.profiles!=="object"||Array.isArray(v.profiles)||!Object.values(v.profiles).every(Array.isArray))throw Error("戦闘セリフ索引が不正");return v.profiles});
 const count=(source,fn)=>source.ok?fn(source.data):null;
 const imageCount=id=>count(images,d=>[...d.index.values()].filter(a=>!id||a.character===id).length);
 const faceCount=id=>count(images,d=>d.face.filter(a=>!id||a.character===id).length);
 const draftCount=id=>count(motions,d=>d.filter(e=>e.status==="draft"&&(!id||e.motion.character===id)).length);
 const readyCount=id=>images.ok&&motions.ok?motions.data.filter(e=>e.status==="ready"&&(!id||e.motion.character===id)&&S.inspect(e.motion,images.data.index).ready).length:null;
 const invalidReady=images.ok&&motions.ok?motions.data.filter(e=>e.status==="ready"&&!S.inspect(e.motion,images.data.index).ready).length:null;
 const mediaCount=type=>count(media,d=>d.entries.filter(e=>e.type===type).length);
 const speechCount=id=>count(speech,d=>id?(d[id]??[]).length:Object.values(d).reduce((n,a)=>n+a.length,0));
 return {overview:[["戦闘・連番画像（索引）",imageCount()],["顔画像（索引）",faceCount()],["モーション下書き",draftCount()],["モーション準備済み",readyCount()],["モーション参照要確認",invalidReady],["背景",mediaCount("background")],["効果音",mediaCount("se")],["エフェクト",mediaCount("effect")],["戦闘セリフ",speechCount()]],people:Object.entries(names).map(([id,name])=>[name,imageCount(id),faceCount(id),draftCount(id),readyCount(id),speechCount(id)]),backgrounds:Object.entries(terrainNames).map(([id,name])=>[name,count(media,d=>!!C.pickBackground(d,id,false)),count(media,d=>!!C.pickBackground(d,id,true))]),errors:Object.entries({画像:images,モーション:motions,背景・効果素材:media,セリフ:speech}).filter(([,x])=>!x.ok).map(([k,x])=>k+"："+x.error)};
}
function mount(doc,fetcher,S,C){const $=id=>doc.getElementById(id),sources={images:"../../assets/character-library/index.json",motions:"../../assets/character-library/motion-index.json",media:"../../assets/battle-library/index.json",speech:"../battle-presentation-editor/speech-library.json"};
 const cell=x=>x===null?"取得不可":x===true?"登録あり":x===false?"未登録":typeof x==="number"?x+"件":String(x);
 function table(id,head,rows){const t=doc.createElement("table"),thead=doc.createElement("thead"),body=doc.createElement("tbody");const hr=doc.createElement("tr");for(const x of head){const th=doc.createElement("th");th.scope="col";th.textContent=x;hr.append(th)}thead.append(hr);for(const row of rows){const tr=doc.createElement("tr");for(const x of row){const td=doc.createElement("td");td.textContent=cell(x);tr.append(td)}body.append(tr)}t.append(thead,body);$(id).replaceChildren(t)}
 let busy=false;async function refresh(){if(busy)return;busy=true;$("refresh").disabled=true;$("status").textContent="取得中…";try{const raw=Object.fromEntries(await Promise.all(Object.entries(sources).map(async([k,url])=>{try{const r=await fetcher(url,{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);return [k,{ok:true,value:await r.json()}]}catch(e){return [k,{ok:false,error:e.message}]}})));const data=summarize(raw,S,C);table("overview",["分類","登録数"],data.overview);table("people",["人物","戦闘画像","顔","動作下書き","動作準備済み","セリフ"],data.people);table("backgrounds",["地形","昼","夜"],data.backgrounds);$("status").textContent=data.errors.length?"一部取得・検査失敗："+data.errors.join(" ／ "):"共有索引を取得しました。"}catch(e){$("status").textContent="登録状況の表示失敗："+e.message}finally{busy=false;$("refresh").disabled=false}}
 $("refresh").addEventListener("click",refresh);refresh();return {refresh}
}
if(typeof module==="object"&&module.exports)module.exports={summarize,mount};else mount(root.document,root.fetch.bind(root),root.ValdiaMotionStorage,root.ValdiaBattleMedia);
})(typeof globalThis!=="undefined"?globalThis:this);
