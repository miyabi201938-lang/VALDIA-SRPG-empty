/* Object workshop: same local master schema as the hex map editor. */
(function(root){
"use strict";
const TYPES={tree:"樹木",shrub:"低木・草花",rock:"岩",log:"倒木・切り株",structure:"建物・テント・柵",prop:"小物",light:"発光オブジェクト",groundDecor:"地面装飾",other:"その他"};
const GROUND_TYPES={plain:"平地",grass:"草地",forest:"森林",rough:"荒地",rock:"岩場",water:"水地形",other:"その他"};
function defaultPlacement(t){const bounded=v=>Math.max(-1536,Math.min(1536,Number.isFinite(Number(v))?Number(v):0));return {offsetX:bounded(t?.defaultOffsetX),offsetY:bounded(t?.defaultOffsetY)}}
function baseScale(value){const n=Number(value);return Number.isFinite(n)&&n>0?Math.max(10,Math.min(250,n)):100}
function displaySize(width,height,scale=100){const k=baseScale(scale)/100;return {width:width*k,height:height*k}}
function sizeCategory(width,height){const longest=Math.max(width,height);return longest<256?"small":longest<640?"medium":"large"}
const recommended={tree:1,shrub:1,light:.3,groundDecor:.8,other:.8};
const DB="valdia-hex-editor-v1",STORE="tiles",DRAFT="drafts";
function targetSize(w,h,limit){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>8192||h>8192||w*h>16000000)throw Error("画像の寸法が大きすぎるか不正だよ（最大1600万画素）");
 if(![512,768,1024,1536].includes(limit))throw Error("縮小サイズを確認してね");
 const ratio=Math.min(1,limit/Math.max(w,h));return {width:Math.max(1,Math.round(w*ratio)),height:Math.max(1,Math.round(h*ratio))};
}
function makeRecord({id,name,type,size,first,second,seconds,sourceName,kind="object",defaultOffsetX=0,defaultOffsetY=0,baseScalePercent=100,glowColor="#ff9a3c",glowRadius=1.35,glowIntensity=.72,lightEffect=null,fireflyCount=null,fireflyDotSize=null}){
 if(!/^(obj|ground|decal)-[a-z0-9-]{1,100}$/.test(id))throw Error("IDは英小文字・数字・ハイフンで指定してね");
 if(typeof name!=="string"||!name.trim()||name.trim().length>60)throw Error("素材名は1〜60文字で入力してね");
 if(!Object.hasOwn(kind==="ground"?GROUND_TYPES:TYPES,type)||!["object","decal","ground"].includes(kind))throw Error("分類・サイズを選んでね");
 if(kind==="decal"&&type==="light")throw Error("発光素材はオブジェクト層に登録してね");
 function check(frame){
  if(!frame||!Number.isInteger(frame.width)||!Number.isInteger(frame.height)||frame.width<1||frame.height<1||frame.width>1536||frame.height>1536||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(frame.dataUrl)||frame.dataUrl.length>8*1024*1024||!frame.hasVisiblePixels)throw Error("有効なPNG画像を選んでね");
  if(kind==="ground"){if(frame.width!==560||frame.height!==440||!frame.opaque)throw Error("地面は560×440px・全画素不透明が必要だよ")}else if(!frame.hasTransparency)throw Error("背景透過PNGが必要だよ");
 }
 check(first);
 if(second){check(second);if(first.width!==second.width||first.height!==second.height)throw Error("2枚の画像サイズをそろえてね");if(!Number.isFinite(seconds)||seconds<.2||seconds>5)throw Error("切替時間は0.2〜5秒にしてね")}
 const scale=kind==="ground"?100:baseScale(baseScalePercent),display=displaySize(first.width,first.height,scale);
 return {id,name:name.trim(),type,size:kind==="ground"?"medium":sizeCategory(display.width,display.height),kind,width:first.width,height:first.height,dataUrl:first.dataUrl,sourceName:String(sourceName||"object.png"),color:"#66765e",...(kind!=="ground"?{baseScalePercent:scale,defaultOffsetX:defaultPlacement({defaultOffsetX}).offsetX,defaultOffsetY:defaultPlacement({defaultOffsetY}).offsetY}:{}),addedAt:new Date().toISOString(),...(second?{animation:{frameMs:Math.round(seconds*1000),frame2DataUrl:second.dataUrl}}:{}),...(kind==="object"&&type==="light"?{lightSource:true,...(lightEffect==="firefly"&&!second?{lightEffect:"firefly",...(fireflyCount!==null?{fireflyCount:Math.max(1,Math.min(3,Math.round(Number(fireflyCount)||1))),fireflyDotSize:Math.max(12,Math.min(48,Math.round(Number(fireflyDotSize)||24)))}:{})}:{}),glowColor:/^#[0-9a-f]{6}$/i.test(glowColor)?glowColor:"#ff9a3c",glowRadius:Number.isFinite(glowRadius)?Math.max(.5,Math.min(3,glowRadius)):1.35,glowIntensity:Number.isFinite(glowIntensity)?Math.max(.1,Math.min(1,glowIntensity)):.72}:{})};
}
function openDB(){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open(DB,2);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"id"});if(!d.objectStoreNames.contains(DRAFT))d.createObjectStore(DRAFT,{keyPath:"id"})};
 req.onsuccess=()=>{const d=req.result;d.onversionchange=()=>d.close();resolve(d)};req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error("別タブのマップエディタを閉じて再試行してね"));
 });
}
async function addRecord(record){
 const db=await openDB();
 try{await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error||Error("登録できなかったよ"));tx.objectStore(STORE).add(record)})}finally{db.close()}
}
async function listRecords(){
 const db=await openDB();
 try{return await new Promise((resolve,reject)=>{const req=db.transaction(STORE,"readonly").objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}finally{db.close()}
}
// A display name belongs to one source PNG, never the previous asset.
function sourceKey(file){return file&&typeof file.name==="string"?JSON.stringify([file.name,file.size,Number(file.lastModified)||0]):null}
function defaultName(file){return String(file?.name||"").replace(/\.png$/i,"").slice(0,60)}
function selectFirstFile(file){return {files:{first:file||null,second:null},name:defaultName(file),nameSource:sourceKey(file)}}
function preparedName(file,name,owner){return sourceKey(file)!==null&&sourceKey(file)===owner&&String(name||"").trim()?String(name).trim():defaultName(file)}
const api={sourceKey,defaultName,selectFirstFile,preparedName,listRecords,TYPES,GROUND_TYPES,recommended,targetSize,makeRecord,addRecord,defaultPlacement,baseScale,displaySize,sizeCategory};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaObjectAssets=api;
})(typeof globalThis!=="undefined"?globalThis:this);
