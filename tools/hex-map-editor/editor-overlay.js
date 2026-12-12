// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){
"use strict";
const E=typeof module!=="undefined"&&module.exports?require("./engine.js"):root.ValdiaTerrainEffects;
const M=typeof module!=="undefined"&&module.exports?require("./master-effects.js"):root.ValdiaMasterEffects;
function create(rules){
 let cells=new Map(),bindings=M.bindings([],rules);
 const cache=E.createCache({getCell:k=>cells.get(k),bindings,definitions:rules.definitions});
 function sync(state){
  const next=new Map();
  for(const [k,id] of Object.entries(state.cells))next.set(k,{ground:id,middle:[],objects:[]});
  for(const o of state.objects){const k=o.c+","+o.r;if(!next.has(k))next.set(k,{ground:null,middle:[],objects:[]});next.get(k)[o.layer==="decoration"?"middle":"objects"].push(o.id);if(o.layer!=="decoration"&&o.bridgeState==="destroyed")next.get(k).bridgeDestroyed=true;}
  for(const [k,v] of Object.entries(state.terrainOverrides||{})){if(!next.has(k))next.set(k,{ground:null,middle:[],objects:[]});next.get(k).override=v;}
  const b=M.bindings(state.tiles,rules);
  if(JSON.stringify(b)!==JSON.stringify(bindings)){bindings=b;cache.replaceRules(b,rules.definitions);}
  for(const [k,v] of next)if(JSON.stringify(v)!==JSON.stringify(cells.get(k)))cache.invalidate(k);
  for(const k of cells.keys())if(!next.has(k))cache.invalidate(k);
  cells=next;
 }
 function effect(k,cls){if(!cells.get(k)?.ground)return {canEnter:false,moveCost:1,defenseBonus:0,avoidBonus:0,elevation:0,warnings:["地面未配置"]};const e=cache.get(k,cls);return cells.get(k).bridgeDestroyed?{...e,canEnter:false,blocksMovement:true}:e;}
 function color(e,mode){if(e.warnings.length)return "#d28a36";if(mode==="pass")return !e.canEnter?"#d44343":e.moveCost===1?"#47ae63":"#d3be38";const v=mode==="defense"?(e.defensePercent||e.defenseBonus):mode==="hit"?e.hitBonus:e.avoidBonus;return v>0?"#3c8fe5":v<0?"#d44343":"#87909b";}
 function describe(k,cls){
  const cell=cells.get(k),own=(o,id)=>Object.prototype.hasOwnProperty.call(o,id);
  const label=id=>{
   if(id==null)return "未配置";
   if(!own(bindings,id))return "未設定（"+id+"）";
   const effectId=bindings[id];
   if(effectId===null)return "効果なし";
   if(!own(rules.definitions,effectId))return "未解決（"+effectId+"）";
   return rules.definitions[effectId].displayName||effectId;
  };
  return {ground:label(cell?.ground),middle:(cell?.middle||[]).map(label),objects:[...(cell?.objects||[]).map(label),...(cell?.bridgeDestroyed?["初期破損橋（通行不可）"]:[])],override:cell?.override||null,effect:effect(k,cls)};
 }
 return {sync,effect,color,describe,stats:cache.stats};
}
const api={create};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaTerrainOverlay=api;
})(typeof globalThis!=="undefined"?globalThis:this);
