/* Shared-storage contract for complete custom road/river sets.
 * Formal-path module; explicit save authorization remains in existing editor.
 * Pure planning only; never writes, uploads, or deletes repository files. */
(function(root){
"use strict";
const DIR="maps/terrain/masters/",MARKER="master-relative-v1";
const BASE_IDS=Object.freeze(["decal-road-reference-440x560","decal-road-curve-w-se-provisional","decal-road-junction-3way","decal-river-straight-composite","decal-river-curve-w-se","decal-river-junction-3way","decal-river-mouth-sea","decal-river-mouth-lake"]);
const SUFFIXES=["straight","curve","junction"];
const copy=x=>JSON.parse(JSON.stringify(x));
function identity(id){
 const m=typeof id==="string"&&/^(decal-(road|river)-custom-([a-z0-9-]{1,60}))-(straight|curve|junction)$/.exec(id);
 return m?{series:m[1],type:m[2],key:m[3],shape:m[4]}:null;
}
function protectedConnection(t){
 return !!t?.connection&&(BASE_IDS.includes(t.id)||!identity(t.id)||identity(t.id).type!==t.type||t.connection.assetType!==t.type);
}
function png(data,texture=false){
 if(typeof data!=="string"||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(data)||data.length>(texture?800000:8*1024*1024))throw Error("PNG形式または容量が不正");
 const enc=data.slice("data:image/png;base64,".length),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 const bytes=[];for(let i=0;i<32;i+=4){const v=[...enc.slice(i,i+4)].map(c=>alphabet.indexOf(c));if(v.length!==4||v.some(n=>n<0))throw Error("PNGヘッダーが不足");bytes.push(v[0]*4+(v[1]>>4),((v[1]&15)<<4)+(v[2]>>2),((v[2]&3)<<6)+v[3])}
 const uint=i=>bytes[i]*16777216+bytes[i+1]*65536+bytes[i+2]*256+bytes[i+3];
 if(uint(8)!==13||String.fromCharCode(...bytes.slice(12,16))!=="IHDR"||uint(16)<=0||uint(20)<=0)throw Error("PNG寸法が不正");
 if(texture&&(uint(16)!==512||uint(20)!==128))throw Error("テクスチャは512×128px");
 return enc;
}
function bands(c){return c.assetType==="road"?[c.material]:["leftBankMaterial","waterMaterial","rightBankMaterial"].map(k=>c.material[k]);}
function canonical(v){if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";if(v&&typeof v==="object")return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";return JSON.stringify(v);}
function validPath(p){return typeof p==="string"&&/^decoration\/decal-(road|river)-custom-[a-z0-9-]+-texture(?:-f2)?-[a-z0-9-]+\.png$/.test(p);}
function dependencyPaths(t){
 if(t?.connection?.textureStorage!==MARKER)return [];
 const out=new Set();for(const b of bands(t.connection)){if(!b||!validPath(b.textureImage))throw Error("テクスチャ参照が不正");out.add(b.textureImage);if(b.frame2TextureImage!==undefined){if(!validPath(b.frame2TextureImage))throw Error("第2テクスチャ参照が不正");out.add(b.frame2TextureImage)}}
 return [...out].sort();
}
// Shared custom records are manageable only after validating the external contract.
function isSharedCustom(t){
 if(!t?.connection||protectedConnection(t)||t.kind!=="decal"||t.connection.schemaVersion!=="valdia-connection-overlay-v1"||t.connection.textureStorage!==MARKER)return false;
 try{
  const prefix="decoration/"+identity(t.id).series+"-texture-";
  const paths=dependencyPaths(t);
  return paths.length>=1&&paths.every(p=>p.startsWith(prefix));
 }catch(_){return false;}
}
// External registration via a request JSON may leave an original local draft.
// Adopt it only when all images and the complete connection metadata agree.
async function matchesLocalDraft(local,remote,readPng){
 if(!local||local.remoteRegistered||local.remoteImage||local.archived||local.purged||!isSharedCustom(remote)||local.id!==remote.id||!local.dataUrl||typeof readPng!=="function")return false;
 try{
  for(const k of ["id","name","kind","type","width","height"])if(local[k]!==remote[k])return false;
  if((local.terrainEffectId??null)!==(remote.terrainEffectId??null)&&!local.terrainEffectEdited)return false;
  const c=copy(remote.connection);delete c.textureStorage;
  const memo=new Map(),read=async p=>{if(!memo.has(p))memo.set(p,Promise.resolve().then(()=>readPng(p)));return memo.get(p)};
  for(const b of bands(c))for(const k of ["textureImage","frame2TextureImage"])if(b[k]!==undefined)b[k]=await read(b[k]);
  if(canonical(c)!==canonical(local.connection))return false;
  if(await read(remote.image)!==local.dataUrl)return false;
  if(!!remote.animation!==!!local.animation)return false;
  if(remote.animation&&(remote.animation.frameMs!==local.animation.frameMs||await read(remote.animation.frame2Image)!==local.animation.frame2DataUrl))return false;
  return true;
 }catch(_){return false;}
}
function resolveTile(t,assetBase){
 if(t?.connection?.textureStorage!==MARKER)return t;
 dependencyPaths(t);const out=copy(t),base=new URL(assetBase);if(!/^https?:$/.test(base.protocol)||!base.pathname.endsWith("/")||base.search||base.hash)throw Error("保管庫URLが不正");
 for(const b of bands(out.connection))for(const k of ["textureImage","frame2TextureImage"])if(b[k]!==undefined)b[k]=new URL(b[k],base).href;
 // runtime copy only. Canonical index retains relative paths.
 delete out.connection.textureStorage;return out;
}
function buildPlan(index,items,nonce,services){
 if(index?.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles)||!Array.isArray(index.archivedTiles||[])||!Array.isArray(index.purgedIds||[]))throw Error("共有一覧が不正");
 if(!Array.isArray(items)||items.length!==3||!/^[a-z0-9-]{1,60}$/.test(nonce))throw Error("直線・カーブ・三方向分岐をまとめて登録してね");
 const first=items[0]?.tile,ident=identity(first?.id);
 if(!ident||!first.connection||protectedConnection(first)||first.kind!=="decal")throw Error("自作接続素材を選んでね");
 const byShape=new Map();for(const item of items){const t=item?.tile,i=identity(t?.id);if(!i||i.series!==ident.series||byShape.has(i.shape)||!t.connection||protectedConnection(t)||t.kind!=="decal"||t.archived||t.purged)throw Error("同じ自作セットの3種類を選んでね");byShape.set(i.shape,item);}
 const oldIds=[...index.tiles,...(index.archivedTiles||[])].map(t=>t.id).concat(index.purgedIds||[]);
 if(oldIds.some(id=>identity(id)?.series===ident.series))throw Error("セットIDは登録済みまたは削除済み。新しいIDを使ってね");
 const straight=byShape.get("straight").tile,m=straight.connection.material;
 const name=straight.name.replace(/・直線$/,"");
 let texture,secondTexture=null,expected;
 if(ident.type==="road"){
  texture=m.textureImage;png(texture,true);expected=services.road.buildRoadSet(index,{name,key:ident.key,texture,width:m.bodyWidth});
 }else{
  texture=m.waterMaterial.textureImage;secondTexture=m.waterMaterial.frame2TextureImage??null;png(texture,true);if(secondTexture!==null)png(secondTexture,true);
  expected=services.river.buildRiverSet(index,{name,key:ident.key,texture,secondTexture,frameMs:m.waterMaterial.frameMs??500,water:m.waterWidth,left:m.leftBankWidth,right:m.rightBankWidth});
 }
 const stem="decoration/"+ident.series+"-texture",p1=stem+"-"+nonce+".png",p2=stem+"-f2-"+nonce+".png";
 const files=[{path:DIR+p1,base64:png(texture,true)}];if(secondTexture!==null&&secondTexture!==texture)files.push({path:DIR+p2,base64:png(secondTexture,true)});
 let next=copy(index);const records=[];
 for(const shape of SUFFIXES){
  const item=byShape.get(shape),t=item.tile,want=expected.find(v=>v.id===t.id);
  if(!want||t.name!==want.name||t.width!==want.width||t.height!==want.height||canonical(t.connection)!==canonical(want.connection))throw Error("接続定義が制作規格と一致しない："+t.id);
  png(item.first);if(item.second)png(item.second);
  if(!!item.second!==(secondTexture!==null)||item.second&&t.animation?.frameMs!==m.waterMaterial.frameMs)throw Error("プレビューアニメーションの組が不正");
  // Existing normal master planner handles preview, ID and terrain metadata.
  const safe={...t};delete safe.connection;
  const p=services.storage.savePlan(next,safe,item.first,item.second||null,nonce);
  const connection=copy(want.connection);connection.textureStorage=MARKER;
  for(const b of bands(connection)){b.textureImage=p1;if(b.frame2TextureImage!==undefined)b.frame2TextureImage=secondTexture===texture?p1:p2;}
  p.record.connection=connection;
  const audit=services.adapter.inspectLibrary({format:index.format,version:3,tiles:[p.record]});
  if(!audit.ok||!audit.tiles[0]?.connectionEligible)throw Error("保存後の接続定義が不正");
  dependencyPaths(p.record);next=p.index;records.push(p.record);files.push(...p.files);
 }
 return {index:next,files,records};
}
// Candidate only: file ownership audit, not authorization to remove records/files.
// Count active AND archived records; base/unknown connection records cannot be targets.
function purgeDependencies(index,ids){
 if(!Array.isArray(index?.tiles)||!Array.isArray(index.archivedTiles||[])||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error("削除候補が不正");
 const all=[...index.tiles,...(index.archivedTiles||[])],byId=new Map(all.map(t=>[t.id,t])),chosen=new Set(ids);
 if(byId.size!==all.length)throw Error("共有IDが重複");
 const imagePaths=t=>[t.image,t.animation?.frame2Image,...dependencyPaths(t)].filter(Boolean);
 const targets=ids.map(id=>{const t=byId.get(id);if(!t?.connection||protectedConnection(t)||t.connection.textureStorage!==MARKER)throw Error("保護素材または未対応素材："+id);return t});
 const candidates=new Set(targets.flatMap(imagePaths)),kept=new Set();
 for(const t of all)if(!chosen.has(t.id)){
  if((t.compositeParts||[]).some(p=>chosen.has(p.id)))throw Error("残す複合素材が参照中："+t.id);
  for(const p of imagePaths(t))if(candidates.has(p))kept.add(p);
 }
 for(const p of candidates)if(!/^decoration\/[a-z0-9-]+\.png$/.test(p))throw Error("画像パスが不正");
 return {deletePaths:[...candidates].filter(p=>!kept.has(p)).sort().map(p=>DIR+p),retainedPaths:[...kept].sort().map(p=>DIR+p),requiresRepositoryAudit:true};
}
const api=Object.freeze({BASE_IDS,identity,protectedConnection,dependencyPaths,resolveTile,buildPlan,purgeDependencies,isSharedCustom,matchesLocalDraft});
if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaSharedConnectionPlan=api;
})(typeof globalThis!=="undefined"?globalThis:this);
