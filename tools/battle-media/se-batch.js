(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory(require("./catalog.js"));else root.ValdiaSEBatch=factory(root.ValdiaBattleMedia)})(globalThis,function(C){
"use strict";
const MAX_COUNT=20,MAX_BYTES=12*1024*1024;
function base64(bytes){let s="";for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s)}
async function pack(rows,index){
 if(!Array.isArray(rows)||!rows.length||rows.length>MAX_COUNT)throw Error("効果音は1〜20点");
 let next=C.normalize(index),total=0;const items=[];
 for(const r of rows){
  const f=r.file,ext=f?.name?.match(/\.(ogg|mp3|wav|m4a)$/i)?.[0]?.toLowerCase();
  if(!ext||!f.size||typeof f.arrayBuffer!=="function")throw Error("対応外または空の音声");
  total+=f.size;if(total>MAX_BYTES)throw Error("全音声12MB以内");
  const request=C.request({id:r.id,name:r.name,type:"se",weapon:r.weapon,cue:r.cue,path:C.rootPath+"se/"+r.id+ext,durationMs:r.durationMs},next);
  if(next.entries.some(e=>e.type==="se"&&e.path===request.entry.path))throw Error("素材パスが登録済みです");
  next=C.apply(next,request);
  items.push({request,originalName:f.name,base64:base64(new Uint8Array(await f.arrayBuffer()))});
 }
 return {schema:"valdia-battle-media-se-batch",version:1,items};
}
return {MAX_COUNT,MAX_BYTES,pack};
});
