/* Workbench: independent river cross-section; does not mutate source masters. */
(function(root){
"use strict";
function withRiverWidths(tile,{water=240,left=30,right=30}={}){
 if(tile?.connection?.assetType!=="river")throw Error("河川マスターを選んでね");
 if(!Number.isFinite(water)||water<40||water>300||![left,right].every(n=>Number.isFinite(n)&&n>=8&&n<=80)||water+left+right>320)throw Error("水面40〜300、岸8〜80、全幅320以下にしてね");
 const out=JSON.parse(JSON.stringify(tile)),m=out.connection.material,total=water+left+right;
 m.bodyWidth=total;m.waterWidth=water;m.leftBankWidth=left;m.rightBankWidth=right;
 for(const [key,width] of [["waterMaterial",water],["leftBankMaterial",left],["rightBankMaterial",right]]){
  const band=m[key];
  if(!band||!(Number(band.textureWidthPx)>0&&Number(band.textureHeightPx)>0))throw Error("河川の断面素材が不足しているよ");
  band.textureRepeatLength=width*Number(band.textureWidthPx)/Number(band.textureHeightPx)*(band.textureRepeatMode==="mirror-x"?2:1);
 }
 for(const port of out.connection.ports)port.bodyWidth=total;
 return out;
}
const api={withRiverWidths};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaRiverWidth=api;
})(typeof globalThis!=="undefined"?globalThis:this);
