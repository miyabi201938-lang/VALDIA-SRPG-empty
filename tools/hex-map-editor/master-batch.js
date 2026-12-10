// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){
"use strict";
const copy=v=>JSON.parse(JSON.stringify(v));
const protectedMaster=t=>!!t?.connection;
const keys=["id","name","kind","type","size","width","height","addedAt","terrainEffectId","baseScalePercent","defaultOffsetX","defaultOffsetY","sourceName","color","lightSource","lightEffect","fireflyCount","fireflyDotSize","glowColor","glowRadius","glowIntensity","compositeParts"];
function record(tile){if(!tile||protectedMaster(tile))throw Error("エンジン専用素材は対象外");const r={};for(const k of keys)if(Object.prototype.hasOwnProperty.call(tile,k))r[k]=copy(tile[k]);r.kind=r.kind||"ground";if(tile.animation)r.animation={frameMs:tile.animation.frameMs};return r;}
function eligible(tiles,action){return tiles.filter(t=>!protectedMaster(t)&&(action==="save"?!t.archived&&!t.remoteRegistered:action==="archive"?!!t.remoteRegistered&&!t.archived:action==="restore"?!!t.remoteRegistered&&!!t.archived:false));}
function plan(index,request,storage){
 if(!request||request.format!=="valdia-master-batch-request"||request.version!==1||!["save","archive","restore"].includes(request.action)||!Array.isArray(request.items)||!request.items.length)throw Error("一括依頼の形式が違う");
 if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles))throw Error("共有一覧の形式が違う");
 let next=copy(index),files=[],records=[];const ids=new Set();
 for(const item of request.items){const id=request.action==="save"?item?.tile?.id:item?.id;if(typeof id!=="string"||!id||ids.has(id))throw Error("素材IDの重複または不足");ids.add(id);}
 const pending=request.action==="save"?[...request.items].sort((a,b)=>Number(!!a.tile.compositeParts)-Number(!!b.tile.compositeParts)):request.items;
 for(const item of pending){
  let p;
  if(request.action==="save")p=storage.savePlan(next,item.tile,item.first,item.second,request.nonce);
  else if(request.action==="archive")p=storage.archivePlan(next,item.id,request.requestedAt);
  else{const t=(next.archivedTiles||[]).find(t=>t.id===item.id);if(!t||protectedMaster(t)||next.tiles.some(v=>v.id===item.id))throw Error("復元対象が不正："+item.id);const r={...t};delete r.archivedAt;delete r.archived;next.archivedTiles=next.archivedTiles.filter(v=>v.id!==item.id);next.tiles.push(r);p={index:next,files:[],record:r};}
  next=p.index;files.push(...p.files);records.push(p.record);
 }
 return {index:next,files,records};
}
const api=Object.freeze({record,eligible,plan});if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaMasterBatch=api;
})(typeof globalThis!=="undefined"?globalThis:this);
