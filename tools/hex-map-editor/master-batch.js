// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){
"use strict";
const copy=v=>JSON.parse(JSON.stringify(v));
const protectedMaster=t=>!!t?.connection&&!root.ValdiaSharedConnectionPlan?.isSharedCustom(t);
// Only current local custom sets can use the additional save route.
// Validated shared custom records use the ordinary archive/restore route.
function customLocal(t){
 const api=root.ValdiaSharedConnectionPlan,i=api?.identity(t?.id);
 return !!(i&&t.connection&&!api.protectedConnection(t)&&t.kind==="decal"&&t.connection.schemaVersion==="valdia-connection-overlay-v1"&&!t.remoteRegistered&&!t.remoteImage&&!t.archived&&!t.purged&&t.dataUrl);
}
function customSaveGroup(tiles,t){
 if(!customLocal(t))return [];
 const api=root.ValdiaSharedConnectionPlan,key=api.identity(t.id).series;
 const group=tiles.filter(v=>customLocal(v)&&api.identity(v.id).series===key);
 return group.length===3&&new Set(group.map(v=>api.identity(v.id).shape)).size===3?group:[];
}
const keys=["id","name","kind","type","size","width","height","addedAt","terrainEffectId","baseScalePercent","defaultOffsetX","defaultOffsetY","sourceName","color","lightSource","lightEffect","fireflyCount","fireflyDotSize","glowColor","glowRadius","glowIntensity","compositeParts","animationMode"];
function record(tile){if(!tile||(tile.connection&&!customLocal(tile)))throw Error("基本・共有接続素材は対象外");const r={};for(const k of keys)if(Object.prototype.hasOwnProperty.call(tile,k))r[k]=copy(tile[k]);r.kind=r.kind||"ground";if(tile.connection)r.connection=copy(tile.connection);if(tile.animation)r.animation={frameMs:tile.animation.frameMs};if(tile.destruction)r.destruction={kind:tile.destruction.kind,repairable:tile.destruction.repairable};return r;}
function eligible(tiles,action){return tiles.filter(t=>t.connection&&action==="save"?customSaveGroup(tiles,t).length===3:!protectedMaster(t)&&((action==="save"?!t.archived&&!t.remoteRegistered:action==="archive"?!!t.remoteRegistered&&!t.archived:action==="restore"?!!t.remoteRegistered&&!!t.archived:false)));}
function plan(index,request,storage){
 if(!request||request.format!=="valdia-master-batch-request"||request.version!==1||!["save","archive","restore"].includes(request.action)||!Array.isArray(request.items)||!request.items.length)throw Error("一括依頼の形式が違う");
 if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles))throw Error("共有一覧の形式が違う");
 let next=copy(index),files=[],records=[];const ids=new Set();
 for(const item of request.items){const id=request.action==="save"?item?.tile?.id:item?.id;if(typeof id!=="string"||!id||ids.has(id))throw Error("素材IDの重複または不足");ids.add(id);}
 const custom=new Map();
 if(request.action==="save")for(const item of request.items){
  if(!item.tile.connection)continue;
  const api=root.ValdiaSharedConnectionPlan,i=api?.identity(item.tile.id);
  if(!i||api.protectedConnection(item.tile))throw Error("自作接続セット以外は登録できない");
  if(!custom.has(i.series))custom.set(i.series,[]);custom.get(i.series).push(item);
 }
 const pending=request.action==="save"?request.items.filter(item=>!item.tile.connection).sort((a,b)=>Number(!!a.tile.compositeParts)-Number(!!b.tile.compositeParts)):request.items;
 for(const item of pending){
  let p;
  if(request.action==="save")p=storage.savePlan(next,item.tile,item.first,item.second,request.nonce,item.destroyed);
  else if(request.action==="archive")p=storage.archivePlan(next,item.id,request.requestedAt);
  else{const t=(next.archivedTiles||[]).find(t=>t.id===item.id);if(!t||protectedMaster(t)||next.tiles.some(v=>v.id===item.id))throw Error("復元対象が不正："+item.id);const r={...t};delete r.archivedAt;delete r.archived;next.archivedTiles=next.archivedTiles.filter(v=>v.id!==item.id);next.tiles.push(r);p={index:next,files:[],record:r};}
  next=p.index;files.push(...p.files);records.push(p.record);
 }
 for(const group of custom.values()){
  const api=root.ValdiaSharedConnectionPlan;
  const p=api.buildPlan(next,group,request.nonce,{road:root.ValdiaRoadPalette,river:root.ValdiaRiverPalette,adapter:root.ValdiaReadonlyEditorAdapter,storage});
  next=p.index;files.push(...p.files);records.push(...p.records);
 }
 return {index:next,files,records};
}
const api=Object.freeze({record,eligible,plan,customSaveGroup});if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaMasterBatch=api;
})(typeof globalThis!=="undefined"?globalThis:this);
