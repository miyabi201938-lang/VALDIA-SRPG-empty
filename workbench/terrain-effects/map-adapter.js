// 作業中／未採用／公開機能から未接続
(function(root){
"use strict";
const E=typeof module!=="undefined"&&module.exports?require("./engine.js"):root.ValdiaTerrainEffects;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function zocSources(side,cell,units,neighbors){
 if(!["ally","enemy"].includes(side))return [];
 const adjacent=new Set(neighbors(cell));return [...new Set(units.filter(u=>u.side!==side&&["ally","enemy"].includes(u.side)&&u.hp>0&&u.range>=1&&(u.minRange??1)<=1&&adjacent.has(u.cell)).map(u=>u.id))];
}
function createMapAdapter(map,rules,overrides=map?.terrainOverrides??{}){
 if(!map||map.format!=="valdia-hex-map"||map.version!==3||!map.geometry||map.geometry.type!=="regular-hex-flat-side"||!Number.isFinite(map.geometry.oddRowOffsetX)||map.geometry.oddRowOffsetX<=0)throw Error("現行のマップJSON v3を指定してください");
 const {cols,rows}=map;
 if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<1||rows<1||cols>80||rows>80)throw Error("不正なマップサイズ");
 if(!map.cells||typeof map.cells!=="object"||Array.isArray(map.cells)||!Array.isArray(map.objects))throw Error("不正な配置データ");
 if(!rules||rules.schemaVersion!==1||!rules.bindings||!rules.definitions||!rules.movementClasses)throw Error("不正な地形定義");
 const inside=(c,r)=>Number.isInteger(c)&&Number.isInteger(r)&&c>=0&&r>=0&&c<cols&&r<rows;
 const key=(c,r)=>c+","+r;
 function coords(k){if(typeof k!=="string"||!/^\d+,\d+$/.test(k))throw Error("不正なセルID");const [c,r]=k.split(",").map(Number);if(!inside(c,r)||key(c,r)!==k)throw Error("範囲外セル: "+k);return [c,r]}
 const data=new Map(),seen=new Set();
 // Battle-local placement copy: never edit the editor map or shared masters.
 const renderMap=JSON.parse(JSON.stringify(map));let placementRevision=0;
 const getOrCreate=k=>{if(!data.has(k))data.set(k,{ground:null,middle:[],objects:[],override:null});return data.get(k)};
 for(const [k,id] of Object.entries(map.cells)){coords(k);if(typeof id!=="string"||!id)throw Error("不正な地面ID");getOrCreate(k).ground=id}
 for(const o of map.objects){
  if(!o||!inside(o.c,o.r)||typeof o.id!=="string"||!o.id)throw Error("不正なオブジェクト配置");
  const k=key(o.c,o.r),layer=o.layer==="decoration"?"middle":"objects",sig=JSON.stringify([k,layer,o.id]);
  if(seen.has(sig))throw Error("重複配置: "+sig);seen.add(sig);getOrCreate(k)[layer].push(o.id);
 }
 for(const [k,v] of Object.entries(overrides)){coords(k);E.validate(v);getOrCreate(k).override=JSON.parse(JSON.stringify(v))}
 let classes=new Set(Object.keys(rules.movementClasses));
 function getCell(k){coords(k);const v=data.get(k);return v?{...v,middle:[...v.middle],objects:[...v.objects],override:v.override===null?null:JSON.parse(JSON.stringify(v.override))}:{ground:null,middle:[],objects:[],override:null}}
 const cache=E.createCache({getCell,bindings:rules.bindings,definitions:rules.definitions});
 // Only verified shared bridge pairs supplied by the host are eligible.
 const bridgeMasters=new Map(Object.entries(rules.bridgeMasters??{}).filter(([id,t])=>t?.kind==="object"&&t.type==="bridge"&&t.destruction?.kind==="bridge"&&t.destruction.repairable===true&&typeof t.destruction.image==="string"&&t.destruction.image&&own(rules.bindings,id)&&rules.bindings[id]==="bridge"));
 const bridges=new Map(),brokenCells=new Set();
 for(const o of renderMap.objects){
  if(o.bridgeState!==undefined&&o.bridgeState!=="destroyed")throw Error("橋の初期状態不正");
  if(o.layer==="decoration"||rules.bindings[o.id]!=="bridge"){if(o.bridgeState!==undefined)throw Error("破損橋の地形定義が不明");continue}
  const k=key(o.c,o.r);if(!bridges.has(k))bridges.set(k,[]);bridges.get(k).push(o);
 }
 const eligibleBridge=(k,os)=>os?.length===1&&bridgeMasters.has(os[0].id)&&!!data.get(k)?.ground&&[...classes].every(cls=>cache.get(k,cls).canEnter);
 for(const [k,os] of bridges){
  // A wooden bridge sharing a cell with any other bridge (including stone) is ambiguous.
  if(os.some(o=>o.bridgeState==="destroyed")){
   if(!eligibleBridge(k,os))throw Error("破損橋の画像・地形設定を確認できない: "+k);
   brokenCells.add(k);
  }
 }
 function bridgeAt(k){coords(k);const os=bridges.get(k);if(!eligibleBridge(k,os))return null;const o=os[0];return {cell:k,id:o.id,name:bridgeMasters.get(o.id).name??"木橋",state:brokenCells.has(k)?"destroyed":"intact"}}
 function setBridgeState({cell,action,isOccupied}={}){
  const b=bridgeAt(cell);
  if(!b||!["destroy","repair"].includes(action)||typeof isOccupied!=="function"||isOccupied(cell)||b.state!==(action==="destroy"?"intact":"destroyed"))throw Error("操作可能な空き木橋ではない");
  const o=bridges.get(cell)[0];if(action==="destroy"){brokenCells.add(cell);o.bridgeState="destroyed"}else{brokenCells.delete(cell);delete o.bridgeState}
  cache.invalidate(cell);placementRevision++;return {...bridgeAt(cell),revision:placementRevision};
 }
 function effect(k,cls="infantry"){
  if(!classes.has(cls))throw Error("不明な移動クラス: "+cls);
  coords(k);
  if(data.get(k)?.ground==null)return {canEnter:false,moveCost:1,defenseBonus:0,avoidBonus:0,elevation:0,warnings:["地面未配置: "+k],conflicts:[]};
  const e=cache.get(k,cls);return brokenCells.has(k)?{...e,canEnter:false,blocksMovement:true}:e;
 }
 function neighbors(k){
  const [c,r]=coords(k),s=r%2?1:-1;
  return [[c-1,r],[c+1,r],[c,r-1],[c+s,r-1],[c,r+1],[c+s,r+1]].filter(([a,b])=>inside(a,b)).map(([a,b])=>key(a,b));
 }
 function reachable(start,budget,cls="infantry",isOccupied=()=>false,moveCostDiscount=0,stopsAt=()=>false){
  if(!Number.isSafeInteger(moveCostDiscount)||moveCostDiscount<0)throw Error("移動コスト補正不正");
  coords(start);if(!classes.has(cls))throw Error("不明な移動クラス");
  return E.reachable({start,budget,neighbors,getEffect:k=>{const e=effect(k,cls);return moveCostDiscount&&e.canEnter?{...e,moveCost:Math.max(1,e.moveCost-moveCostDiscount)}:e},isOccupied,stopsAt});
 }
 function setOverride(k,v){coords(k);if(v!==null)E.validate(v);getOrCreate(k).override=v===null?null:JSON.parse(JSON.stringify(v));cache.invalidate(k)}
 function changeBridge({cell,intactId,brokenId,action,isOccupied}={}){
  coords(cell);
  if(action!=="destroy"&&action!=="repair")throw Error("橋の操作が不正");
  if(typeof intactId!=="string"||!intactId||typeof brokenId!=="string"||!brokenId||intactId===brokenId)throw Error("橋の素材対が不正");
  if(typeof isOccupied!=="function")throw Error("橋の占有判定が必要");
  if(action==="destroy"&&isOccupied(cell))throw Error("橋上にユニットがいる");
  const [c,r]=coords(cell),v=data.get(cell),from=action==="destroy"?intactId:brokenId,to=action==="destroy"?brokenId:intactId;
  if(!v?.ground)throw Error("橋の地面がない");
  const matches=renderMap.objects.map((o,i)=>({o,i})).filter(({o})=>o.c===c&&o.r===r&&o.layer!=="decoration"&&(o.id===intactId||o.id===brokenId));
  if(matches.length!==1||matches[0].o.id!==from)throw Error("橋の配置・状態が不一致");
  const idx=v.objects.indexOf(from);if(idx<0||v.objects.includes(to))throw Error("橋の索引が不一致");
  // Both assets must resolve to the promised traversal state under all current class rules.
  for(const [id,enter] of [[intactId,true],[brokenId,false]]){
   if(!own(rules.bindings,id)||!own(rules.definitions,rules.bindings[id]))throw Error("橋の地形定義が未登録: "+id);
   const candidate=getCell(cell);candidate.objects[idx]=id;
   for(const cls of classes){const result=E.resolveAssets(candidate,rules.bindings,rules.definitions,cls);if(result.warnings.length||result.canEnter!==enter)throw Error("橋の通行設定が不一致: "+id+" / "+cls)}
  }
  // Commit placement and terrain index together only after every check succeeds.
  v.objects[idx]=to;renderMap.objects[matches[0].i]={...matches[0].o,id:to};cache.invalidate(cell);placementRevision++;
  return {cell,from,to,action,revision:placementRevision};
 }
 function exportOverrides(){return Object.fromEntries([...data].filter(([,v])=>v.override!==null).map(([k,v])=>[k,JSON.parse(JSON.stringify(v.override))]))}
 return {cols,rows,getCell,neighbors,effect,reachable,zocSources:(side,cell,units)=>zocSources(side,cell,units,neighbors),setOverride,exportOverrides,changeBridge,bridgeAt,setBridgeState,placementRevision:()=>placementRevision,renderMap:()=>JSON.parse(JSON.stringify(renderMap)),stats:cache.stats};
}
const api={createMapAdapter,zocSources};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaTerrainMap=api;
})(typeof globalThis!=="undefined"?globalThis:this);
