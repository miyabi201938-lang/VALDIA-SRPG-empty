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
function reason(t,refs,remote){
 if(!t)return "素材が見つからない";
 if(t.connection)return "エンジン専用";
 if(!t.remoteRegistered||!t.remoteImage||t.dataUrl||t.terrainEffectEdited)return "端末固有データを保護";
 if(refs.has(t.id))return "マップ・履歴・複合素材で使用中";
 if(remote){const r=remote.get(t.id);if(!r||r.connection||r.image!==t.remoteImage)return "共有原本を確認できない";}
 return "";
}
function remoteIndex(index){if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles)||!Array.isArray(index.archivedTiles||[]))throw Error("共有一覧が不正");return new Map([...index.tiles,...(index.archivedTiles||[])].map(t=>[t.id,t]));}
function plan(tiles,maps,ids,index){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error("選択が不正");
 const refs=references(maps,tiles),remote=remoteIndex(index),byId=new Map(tiles.map(t=>[t.id,t]));
 for(const id of ids){const why=reason(byId.get(id),refs,remote);if(why)throw Error((byId.get(id)?.name||id)+"： "+why);}
 return [...ids];
}
const api=Object.freeze({references,reason,plan});if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaLocalCleanup=api;
})(typeof globalThis!=="undefined"?globalThis:this);
