// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){"use strict";
function references(maps,tiles){
 const ids=new Set();
 for(let map of maps){if(!map)continue;if(typeof map==="string")map=JSON.parse(map);if(!map.cells||!Array.isArray(map.objects))throw Error("マップ参照を確認できない");
 for(const id of Object.values(map.cells))if(typeof id==="string")ids.add(id);
 for(const o of map.objects)for(const id of [o.id,o.tileId,o.masterId])if(typeof id==="string")ids.add(id);}
 for(const t of tiles)for(const p of t.compositeParts||[])if(p.id)ids.add(p.id);
 return ids;
}
function isLocalCustomConnection(t){
 return !!(t?.connection&&!t.remoteRegistered&&!t.remoteImage&&!t.archived&&!t.purged&&typeof t.id==="string"&&/^decal-(road|river)-custom-[a-z0-9-]{1,60}-(straight|curve|junction)$/.test(t.id)&&["road","river"].includes(t.connection.assetType)&&t.type===t.connection.assetType&&t.id.startsWith("decal-"+t.type+"-custom-"));
}
// A local draft has no shared original. Unknown connection formats remain protected.
function isLocalDraftMaster(t){
 return !!(t&&!t.remoteRegistered&&!t.remoteImage&&!t.archived&&!t.purged&&typeof t.id==="string"&&t.id&&(!t.connection?!!t.dataUrl:isLocalCustomConnection(t)));
}
function isSharedCustom(t){return !!root.ValdiaSharedConnectionPlan?.isSharedCustom(t)}
function reason(t,refs,remote){
 if(!t)return "素材が見つからない";
 if(isLocalDraftMaster(t)){if(refs.has(t.id))return "マップ・履歴・複合素材で使用中";if(remote?.has(t.id))return "共有原本と同じID";return ""}
 if(t.connection&&!isSharedCustom(t))return "エンジン専用";
 if(!t.remoteRegistered||!t.remoteImage||t.dataUrl||t.terrainEffectEdited)return "端末固有データを保護";
 if(refs.has(t.id))return "マップ・履歴・複合素材で使用中";
 if(remote){const r=remote.get(t.id);if(!r||r.image!==t.remoteImage||(t.connection?(!isSharedCustom(r)||JSON.stringify(r.connection)!==JSON.stringify(t.connection)):!!r.connection))return "共有原本を確認できない";}
 return "";
}
function remoteIndex(index){if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles)||!Array.isArray(index.archivedTiles||[]))throw Error("共有一覧が不正");return new Map([...index.tiles,...(index.archivedTiles||[])].map(t=>[t.id,t]));}
function plan(tiles,maps,ids,index){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error("選択が不正");
 const refs=references(maps,tiles),byId=new Map(tiles.map(t=>[t.id,t])),remote=index==null&&ids.every(id=>isLocalDraftMaster(byId.get(id)))?null:remoteIndex(index);
 for(const id of ids){const why=reason(byId.get(id),refs,remote);if(why)throw Error((byId.get(id)?.name||id)+"： "+why);}
 return [...ids];
}
function trialPlan(tiles,map,ids){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error("選択が不正");
 const removed=new Set(ids),byId=new Map(tiles.map(t=>[t.id,t]));
 for(const id of ids){const t=byId.get(id);if(!t||(t.connection&&!isLocalCustomConnection(t)&&!(isSharedCustom(t)&&t.remoteRegistered&&t.remoteImage&&!t.dataUrl&&!t.terrainEffectEdited&&!t.purged)))throw Error("存在しない素材または保護された接続素材は削除できない");}
 for(const t of tiles)if(!removed.has(t.id)&&(t.compositeParts||[]).some(p=>removed.has(p.id)))throw Error("複合素材「"+t.name+"」も一緒に選んでね");
 const cells=Object.fromEntries(Object.entries(map.cells||{}).filter(([_,id])=>!removed.has(id)));
 const objects=(map.objects||[]).filter(o=>![o.id,o.tileId,o.masterId].some(id=>removed.has(id)));
 return {ids:[...ids],map:{...map,cells,objects},placements:Object.keys(map.cells||{}).length-Object.keys(cells).length+(map.objects||[]).length-objects.length};
}
const api=Object.freeze({references,reason,plan,trialPlan,isLocalCustomConnection,isLocalDraftMaster});if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaLocalCleanup=api;
})(typeof globalThis!=="undefined"?globalThis:this);
