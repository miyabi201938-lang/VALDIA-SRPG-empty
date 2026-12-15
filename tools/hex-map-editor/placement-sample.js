(function(root){
"use strict";
function capture(o,kind,defaults){const number=(v,def)=>v==null||!Number.isFinite(Number(v))?def:Number(v);return {id:o.id,kind,pose:{scale:Math.max(25,Math.min(250,number(o.scale,100))),rotation:((number(o.rotation,0)%360)+360)%360,flipX:!!o.flipX,flipY:!!o.flipY,offsetX:number(o.offsetX,defaults.offsetX),offsetY:number(o.offsetY,defaults.offsetY),...(kind==="object"&&number(o.depthBias,0)?{depthBias:Math.max(-2,Math.min(2,Math.round(number(o.depthBias,0))))}:{})}}}
function create(id,c,r,kind,defaults,sample){const pose=sample?.id===id&&sample.kind===kind?sample.pose:{...defaults,scale:100,flipX:false,flipY:false};return {id,c,r,...pose,...(kind==="decal"?{layer:"decoration"}:{})}}
const api={capture,create};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaPlacementSample=api;
})(typeof globalThis!=="undefined"?globalThis:this);
