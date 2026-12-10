// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){
"use strict";
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function selectedEffect(tile,rules){
 if(own(tile,"terrainEffectId"))return tile.terrainEffectId;
 return own(rules.bindings,tile.id)?rules.bindings[tile.id]:undefined;
}
function applyChoice(tile,value,rules){
 const result={...tile};
 if(value===""){delete result.terrainEffectId;return result;}
 if(value==="@none"){result.terrainEffectId=null;return result;}
 if(!own(rules.definitions,value))throw Error("不明な地形効果");
 result.terrainEffectId=value;return result;
}
function choices(rules){return [["","未設定（旧対応表があれば継承）"],["@none","効果なし（装飾）"],...Object.entries(rules.definitions).map(([id,d])=>[id,d.displayName||id])]}
function bindings(tiles,rules){const b=Object.assign(Object.create(null),rules.bindings);for(const t of tiles)if(own(t,"terrainEffectId"))b[t.id]=t.terrainEffectId;return b}
function metadata(tile){if(!own(tile,"terrainEffectId"))return {};const v=tile.terrainEffectId;if(v!==null&&(typeof v!=="string"||!v||v.length>80))throw Error("不正な地形効果ID");return {terrainEffectId:v}}
const api={selectedEffect,applyChoice,choices,bindings,metadata};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaMasterEffects=api;
})(typeof globalThis!=="undefined"?globalThis:this);
