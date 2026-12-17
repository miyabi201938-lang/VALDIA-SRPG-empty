// Camera and choice lifecycle only; the caller owns the real battle promise.
(function(root){
"use strict";
function pairFocus(points,{zoom,base,mapWidth,viewWidth,viewHeight,minZoom=.05,padding=84}){
 const valid=points.filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
 if(!valid.length||![zoom,base,mapWidth,viewWidth,viewHeight].every(v=>Number.isFinite(v)&&v>0))return null;
 const xs=valid.map(p=>p[0]),ys=valid.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const ratio=base/mapWidth,fitX=viewWidth/(Math.max(1,maxX-minX+padding)*ratio),fitY=viewHeight/(Math.max(1,maxY-minY+padding)*ratio);
 return {point:[(minX+maxX)/2,(minY+maxY)/2],zoom:Math.max(minZoom,Math.min(zoom,fitX,fitY))};
}
// Prefer a readable close-up for incoming attacks, while fitting both units.
function attackFocus(points,options){return pairFocus(points,{...options,zoom:Math.max(options.zoom,1.6)})}
function create(){
 let active=null;
 return {
  open(owner,kind,zoom,points){if(active)throw Error("対応選択が重複しています");active={owner,kind,zoom,points};return active},
  get:()=>active,
  update(ticket,points){if(active!==ticket)return false;active.points=points;return true},
  close(ticket){if(active!==ticket)return null;active=null;return ticket}
 };
}
const api={pairFocus,attackFocus,create};if(typeof module!=="undefined")module.exports=api;else root.ValdiaCombatChoiceView=api;
})(typeof globalThis!=="undefined"?globalThis:this);
