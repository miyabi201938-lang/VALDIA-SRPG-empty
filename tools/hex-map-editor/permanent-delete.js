// Permanent deletion request only; this module never writes or deletes files.
(function(root){"use strict";
const FORMAT="valdia-master-permanent-delete-request",DIR="maps/terrain/masters/";
const custom=t=>!!root.ValdiaSharedConnectionPlan?.isSharedCustom(t);
const textures=t=>custom(t)?root.ValdiaSharedConnectionPlan.dependencyPaths(t):[];
function eligible(tiles){return tiles.filter(t=>t.remoteRegistered&&t.remoteImage&&(!t.connection||custom(t))&&!t.purged)}
function candidates(index,ids,localTiles=[]){
 if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles)||!Array.isArray(index.archivedTiles||[]))throw Error("共有一覧が不正");
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error("選択が不正");
 const all=[...index.tiles.map(t=>({...t,archived:false})),...(index.archivedTiles||[]).map(t=>({...t,archived:true}))],byId=new Map(all.map(t=>[t.id,t])),selected=new Set(ids);
 if(byId.size!==all.length)throw Error("共有IDが重複");
 const targets=ids.map(id=>{const t=byId.get(id);if(!t||(t.connection&&!custom(t)))throw Error("保護素材または共有素材が存在しない："+id);return t});
 const files=new Set(),textureFiles=new Set(),retained=new Set();
 for(const t of targets)for(const path of [t.image,...(t.animation?[t.animation.frame2Image]:[]),...(t.destruction?[t.destruction.image]:[])]){if(typeof path!=="string"||! /^(ground|decoration|decals|objects)\/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.png$/.test(path))throw Error("画像パスを確認できない："+t.id);files.add(path)}
 for(const t of targets)for(const p of textures(t)){files.add(p);textureFiles.add(p)}
 for(const t of [...all,...localTiles])if(!selected.has(t.id)){
 if((t.compositeParts||[]).some(part=>selected.has(part.id)))throw Error("残す複合素材「"+(t.name||t.id)+"」が参照中");
 for(const p of [t.image,t.remoteImage,t.animation?.frame2Image,t.destruction?.image,...textures(t)])if(files.has(p)){retained.add(p)}
 }
 return {targets,deletePaths:[...files].filter(p=>!retained.has(p)).sort().map(path=>DIR+path),retainedPaths:[...retained].sort().map(path=>DIR+path)};
}
function makeRequest(index,ids,context,when){
 const {targets}=candidates(index,ids,context.localTiles);
 for(const t of targets){const local=context.localTiles.find(v=>v.id===t.id);if(!local?.remoteRegistered||local.remoteImage!==t.image)throw Error("端末の情報が古いよ。取り寄せ直してね："+t.id)}
 const warnings=new Map(ids.map(id=>[id,new Set()]));
 const add=(id,label)=>{if(warnings.has(id))warnings.get(id).add(label)};
 for(const entry of context.maps){const map=typeof entry.map==="string"?JSON.parse(entry.map):entry.map;if(!map||!map.cells||!Array.isArray(map.objects))throw Error("マップ参照を確認できない");for(const id of Object.values(map.cells))add(id,entry.label);for(const o of map.objects)for(const id of [o.id,o.tileId,o.masterId])add(id,entry.label)}
 for(const [sets,label] of [[context.localSets,"端末セット"],[context.sharedSets,"共有セット"]]){if(!sets||!Array.isArray(sets.sets))throw Error("セット一覧を確認できない");for(const set of sets.sets){if(!Array.isArray(set.ids))throw Error("セット形式が不正");for(const id of set.ids)add(id,label+"："+set.name)}}
 if(!context.rules||!context.rules.bindings||typeof context.rules.bindings!=="object")throw Error("地形設定を確認できない");
 for(const id of Object.keys(context.rules.bindings))add(id,"地形関連付け");
 for(const t of context.localTiles)if(t.terrainEffectEdited||t.dataUrl)add(t.id,"端末独自編集");
 return {format:FORMAT,version:1,action:"purge",requestedAt:when,items:targets.map(t=>({id:t.id,name:t.name,image:t.image,frame2Image:t.animation?.frame2Image||null,...(t.destruction?{destroyedImage:t.destruction.image}:{}),archived:t.archived,...(custom(t)?{texturePaths:textures(t)}:{})})),warnings:[...warnings].filter(([id,reasons])=>reasons.size).map(([id,reasons])=>({id,reasons:[...reasons]})),requiresRepositoryAudit:true};
}
// Candidate plan only; never authorization to delete. Check current repository,
// incoming sources, shared metadata, other devices and saved maps before commit.
function previewPlan(index,request){
 if(!request||request.format!==FORMAT||request.version!==1||request.action!=="purge"||request.requiresRepositoryAudit!==true||!Array.isArray(request.items)||!Array.isArray(request.warnings))throw Error("依頼形式が不正");
 const ids=request.items.map(t=>t.id),{targets,deletePaths,retainedPaths}=candidates(index,ids);
 for(let i=0;i<targets.length;i++){const t=targets[i],e=request.items[i];if(t.name!==e.name||t.image!==e.image||(t.animation?.frame2Image||null)!==e.frame2Image||(t.destruction?.image||null)!==(e.destroyedImage||null)||t.archived!==e.archived||JSON.stringify(textures(t))!==JSON.stringify(e.texturePaths||[]))throw Error("対象が更新されたよ："+t.id)}
 const chosen=new Set(ids),next=JSON.parse(JSON.stringify(index));next.tiles=next.tiles.filter(t=>!chosen.has(t.id));next.archivedTiles=(next.archivedTiles||[]).filter(t=>!chosen.has(t.id));
 if(next.imageHashes)for(const p of deletePaths)delete next.imageHashes[p.slice(DIR.length)];
 return {index:next,deletePaths,retainedPaths,requiresRepositoryAudit:true};
}
const api=Object.freeze({eligible,makeRequest,previewPlan});if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaPermanentDelete=api;
})(typeof globalThis!=="undefined"?globalThis:this);
