/* Portable editor draft; not an approved asset index or a game save. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaProductionBundle=api})(globalThis,function(){
"use strict";
const SCHEMA="valdia-battle-production-bundle",MAX_BYTES=48*1024*1024,MAX_JSON=66*1024*1024, sides=["ally","enemy"],types=["image/png","image/jpeg","image/webp","image/gif"];
const need=(v,m)=>{if(!v)throw Error(m)};
const validName=n=>typeof n==="string"&&n.length>0&&n.length<=240&&!/[\\/\u0000-\u001f]/.test(n);
function encode64(bytes){let s="";for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s)}
async function write(scene,images,speech,normalizeScene,normalizeSpeech,pack){
 const clean=normalizeScene(scene),dialogue=normalizeSpeech(speech),out={background:null,split:{ally:null,enemy:null},poses:{ally:{},enemy:{}},frameMs:{ally:{},enemy:{}},poseMeta:{ally:{},enemy:{}}};let total=0;
 async function image(file,name,type){if(!file)return null;need(file.size>0&&file.size<=pack.MAX_BYTES,"画像は1枚16MB以内");total+=file.size;need(total<=MAX_BYTES,"全画像48MB以内");const realType=type||file.type,realName=file.name||name;need(types.includes(realType)&&validName(realName),"画像形式・名前が不正");return {name:realName,type:realType,base64:encode64(new Uint8Array(await file.arrayBuffer()))}}
 out.background=await image(images.background,"background.png");
 for(const side of sides){
  out.split[side]=await image(images.split?.[side],side+"-background.png");
  for(const [pose,files] of Object.entries(images.poses?.[side]||{})){
   need(pack.poses.includes(pose)&&Array.isArray(files)&&files.length>=1&&files.length<=pack.MAX,"動作画像が不正");
   const m=images.poseMeta?.[side]?.[pose]??clean.assets[side],ms=images.frameMs?.[side]?.[pose]??120;
   pack.metadata({schema:pack.SCHEMA,version:1,pose,stowActor:m.stowActor,facing:m.facing,anchorX:m.anchorX,anchorY:m.anchorY,frameMs:ms,frames:files});
   out.frameMs[side][pose]=ms;out.poseMeta[side][pose]={facing:m.facing,anchorX:m.anchorX,anchorY:m.anchorY,...pack.timing(m,files.length)};out.poses[side][pose]=[];
   for(let i=0;i<files.length;i++)out.poses[side][pose].push(await image(files[i],pose+"-"+(i+1)+".png","image/png"));
  }
 }
 const ids=new Set(sides.map(side=>clean.motion?.sides?.[side]?.character).filter(Boolean));
 const profiles=Object.fromEntries(Object.entries(dialogue.profiles).filter(([id])=>ids.has(id)));
 return {schema:SCHEMA,version:1,scene:clean,images:out,speech:{...dialogue,profiles}}
}
async function read(raw,normalizeScene,normalizeSpeech,pack,decode,makeFile=(bytes,name,type)=>new File([bytes],name,{type})){
 need(raw?.schema===SCHEMA&&raw.version===1,"対応外の戦闘制作パック");
 const scene=normalizeScene(raw.scene),speech=normalizeSpeech(raw.speech),src=raw.images;need(src&&typeof src==="object","画像設定が不正");
 const ids=new Set(sides.map(side=>scene.motion?.sides?.[side]?.character).filter(Boolean));need(Object.keys(speech.profiles).every(id=>ids.has(id)),"別人物のセリフが混在");
 const images={background:null,split:{ally:null,enemy:null},poses:{ally:{},enemy:{}},frameMs:{ally:{},enemy:{}},poseMeta:{ally:{},enemy:{}}};let total=0,count=0;
 async function image(v,png=false){if(v===null||v===undefined){need(!png,"空のフレーム");return null}
  need(validName(v.name)&&types.includes(v.type)&&(!png||v.type==="image/png")&&typeof v.base64==="string"&&v.base64.length%4===0&&v.base64.length<=Math.ceil(pack.MAX_BYTES/3)*4&&/^[A-Za-z0-9+/]+={0,2}$/.test(v.base64),"画像データ不正");
  const bin=atob(v.base64);total+=bin.length;need(bin.length>0&&bin.length<=pack.MAX_BYTES&&total<=MAX_BYTES,"画像容量超過");
  const file=makeFile(Uint8Array.from(bin,c=>c.charCodeAt(0)),v.name,v.type);
  if(!png){const d=await decode(file);need(d.width>0&&d.height>0&&d.width<=8192&&d.height<=8192&&d.width*d.height<=32*1024*1024,"背景寸法超過")}
  count++;return file;
 }
 images.background=await image(src.background);
 for(const side of sides){images.split[side]=await image(src.split?.[side]);for(const [pose,frames] of Object.entries(src.poses?.[side]||{})){
  const m=src.poseMeta?.[side]?.[pose];const meta=pack.metadata({schema:pack.SCHEMA,version:1,pose,stowActor:m?.stowActor,facing:m?.facing,anchorX:m?.anchorX,anchorY:m?.anchorY,frameMs:src.frameMs?.[side]?.[pose],frames});
  const files=[];for(const frame of frames)files.push(await image(frame,true));await pack.validate(files,decode);
  images.poses[side][pose]=files;images.frameMs[side][pose]=meta.frameMs;images.poseMeta[side][pose]={facing:meta.facing,anchorX:meta.anchorX,anchorY:meta.anchorY,...pack.timing(m,frames.length)};
 }}
 return {scene,images,speech,count,total}
}
return {SCHEMA,MAX_JSON,write,read}
});
