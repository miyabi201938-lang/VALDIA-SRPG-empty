// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){"use strict";
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const custom=t=>!!root.ValdiaSharedConnectionPlan?.isSharedCustom(t);
const textures=t=>custom(t)?root.ValdiaSharedConnectionPlan.dependencyPaths(t):[];
function mapRefs(map,refs,label){
 if(typeof map==="string")map=JSON.parse(map);
 if(!map||typeof map.cells!=="object"||!map.cells||!Array.isArray(map.objects))throw Error(label+" のマップ形式を確認できない");
 for(const id of Object.values(map.cells))if(typeof id==="string")refs(id,label);
 for(const o of map.objects)for(const id of [o.id,o.tileId,o.masterId])if(typeof id==="string")refs(id,label);
}
function setsRefs(data,refs,label){if(!data||data.format!=="valdia-palette-sets"||data.version!==1||!Array.isArray(data.sets))throw Error(label+" の形式が違う");for(const s of data.sets){if(!Array.isArray(s.ids)||s.ids.some(id=>typeof id!=="string"))throw Error(label+" の素材一覧が不正");for(const id of s.ids)refs(id,label+"："+s.name)}}
function audit({index,localTiles=[],maps=[],localSets,sharedSets,rules}){
 if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles)||!Array.isArray(index.archivedTiles||[]))throw Error("共有一覧が不正");
 const archived=index.archivedTiles||[],all=[...index.tiles,...archived],ids=new Set(),references=new Map();
 for(const t of all){if(!t.id||ids.has(t.id))throw Error("共有素材IDが重複または不正");ids.add(t.id)}
 function ref(id,label){if(!references.has(id))references.set(id,new Set());references.get(id).add(label)}
 for(const m of maps)mapRefs(m.map,ref,m.label);
 setsRefs(localSets,ref,"端末セット");setsRefs(sharedSets,ref,"共有セット");
 if(!rules||!rules.bindings||typeof rules.bindings!=="object")throw Error("地形関連付けを取得できない");
 for(const id of Object.keys(rules.bindings))ref(id,"地形関連付け");
 for(const t of [...all,...localTiles]){for(const p of t.compositeParts||[])if(p.id)ref(p.id,"複合素材："+(t.name||t.id));if(t.terrainEffectEdited)ref(t.id,"未共有の地形編集")}
 const pathUsers=new Map();
 for(const t of all)for(const path of [t.image,t.animation?.frame2Image,t.destruction?.image,...textures(t)]){if(!path)continue;if(!pathUsers.has(path))pathUsers.set(path,new Set());pathUsers.get(path).add(t.id)}
 const records=archived.map(t=>{
  const reasons=[...(references.get(t.id)||[])];
  if(t.connection&&!custom(t))reasons.push("基本・未対応接続素材");
  const paths=[t.image,t.animation?.frame2Image,t.destruction?.image,...textures(t)].filter(Boolean);
  if(!t.image||paths.some(p=>typeof p!=="string"||! /^(ground|decoration|objects)\/[a-zA-Z0-9][a-zA-Z0-9_.-]*\.png$/.test(p)))reasons.push("画像パス要確認");
  const retainedTextures=textures(t).filter(p=>(pathUsers.get(p)?.size||0)>1);for(const path of paths)if((pathUsers.get(path)?.size||0)>1&&!retainedTextures.includes(path))reasons.push("他素材と画像ファイルを共有");
  if(index.tiles.some(v=>v.id===t.id))reasons.push("通常一覧にも存在");
  return {id:t.id,name:t.name||t.id,paths,retainedTextures,protected:reasons.length>0,reasons:[...new Set(reasons)]};
 });
 return {records,protectedCount:records.filter(t=>t.protected).length,reviewCount:records.filter(t=>!t.protected).length,complete:false,missingScopes:["リポジトリ全体の参照","別端末・外部保存マップとバックアップ"],canDelete:false};
}
const api=Object.freeze({audit});if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaArchiveAudit=api;
})(typeof globalThis!=="undefined"?globalThis:this);
