// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){
"use strict";
const E=typeof module!=="undefined"&&module.exports?require("./engine.js"):root.ValdiaTerrainEffects;
const fields=["moveCost","canEnter","blocksMovement","defenseBonus","defensePercent","avoidBonus","hitBonus","elevation","blocksVision","movementCosts","canEnterByClass","classEffects"];
function normalize(raw,cols,rows,{crop=false,transpose=false}={}){
 if(raw===undefined)return {};
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("個別地形設定の形式が違う");
 const result={};
 for(const [key,value] of Object.entries(raw)){
  if(!/^(0|[1-9]\d*),(0|[1-9]\d*)$/.test(key))throw Error("個別設定の座標が不正");
  let [c,r]=key.split(",").map(Number);if(transpose)[c,r]=[r,c];
  if(!Number.isSafeInteger(c)||!Number.isSafeInteger(r)||c>=cols||r>=rows){if(crop)continue;throw Error("個別設定がマップ範囲外")}
  E.validate(value);
  if(Object.keys(value).some(k=>!fields.includes(k)))throw Error("個別設定に不明な項目");
  if(Object.keys(value).length)result[c+","+r]=JSON.parse(JSON.stringify(value));
 }
 return result;
}
function fromForm(values,prior={}){
 const result={...prior};
 for(const k of fields.slice(0,9)){
  delete result[k];const v=values[k];if(v===""||v===undefined)continue;
  if(["canEnter","blocksMovement","blocksVision"].includes(k)){if(!["true","false"].includes(v))throw Error("不正な選択");result[k]=v==="true";}
  else {if(!/^-?\d+$/.test(v))throw Error("整数で入力してね");result[k]=Number(v);}
 }
 E.validate(result);return result;
}
const api={normalize,fromForm};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaCellOverrides=api;
})(typeof globalThis!=="undefined"?globalThis:this);
