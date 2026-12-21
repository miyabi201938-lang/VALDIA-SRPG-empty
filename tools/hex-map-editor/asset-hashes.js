(function(root){
"use strict";
// Exact encoded PNG fingerprint, identical to Git blob SHA-1 (not a visual hash).
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",BASE="https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/main/maps/terrain/masters/";
function blobHash(b64){
 if(typeof b64!=="string"||! /^[A-Za-z0-9+/]*={0,2}$/.test(b64)||b64.length%4)throw Error("画像データが不正");
 const n=b64.length/4*3-(b64.endsWith("==")?2:b64.endsWith("=")?1:0),h="blob "+n+"\0",size=h.length+n,b=new Uint8Array(Math.ceil((size+9)/64)*64);
 for(let i=0;i<h.length;i++)b[i]=h.charCodeAt(i);
 let o=h.length;for(let i=0;i<b64.length;i+=4){const v=(alphabet.indexOf(b64[i])<<18)|(alphabet.indexOf(b64[i+1])<<12)|(Math.max(0,alphabet.indexOf(b64[i+2]))<<6)|Math.max(0,alphabet.indexOf(b64[i+3]));if(o<size)b[o++]=v>>>16;if(o<size)b[o++]=v>>>8;if(o<size)b[o++]=v}
 b[size]=128;const dv=new DataView(b.buffer);dv.setUint32(b.length-4,size*8>>>0);dv.setUint32(b.length-8,Math.floor(size*8/4294967296));let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476,e0=0xc3d2e1f0;const x=new Int32Array(80),rol=(v,s)=>(v<<s)|(v>>>(32-s));
 for(let p=0;p<b.length;p+=64){for(let i=0;i<16;i++)x[i]=dv.getInt32(p+i*4);for(let i=16;i<80;i++)x[i]=rol(x[i-3]^x[i-8]^x[i-14]^x[i-16],1);let a=a0,b=b0,c=c0,d=d0,e=e0;for(let i=0;i<80;i++){let f,k;if(i<20){f=(b&c)|(~b&d);k=0x5a827999}else if(i<40){f=b^c^d;k=0x6ed9eba1}else if(i<60){f=(b&c)|(b&d)|(c&d);k=0x8f1bbcdc}else{f=b^c^d;k=0xca62c1d6}const v=(rol(a,5)+f+e+k+x[i])|0;e=d;d=c;c=rol(b,30);b=a;a=v}a0=(a0+a)|0;b0=(b0+b)|0;c0=(c0+c)|0;d0=(d0+d)|0;e0=(e0+e)|0}
 return [a0,b0,c0,d0,e0].map(v=>(v>>>0).toString(16).padStart(8,"0")).join("");
}
function pngHash(s){return typeof s==="string"&&s.startsWith("data:image/png;base64,")?blobHash(s.slice(22)):null}
function paths(t){return [t.image||t.remoteImage,t.animation?.frame2Image,t.destruction?.image].filter(Boolean)}
function hashes(t,index){const h=index?.imageHashes||{};return [pngHash(t.dataUrl)||h[t.image||t.remoteImage]||null,t.animation?(pngHash(t.animation.frame2DataUrl)||h[t.animation.frame2Image]||null):"",t.destruction?(pngHash(t.destruction.dataUrl)||h[t.destruction.image]||null):""]}
function settings(t){const k=t.kind||"ground";return JSON.stringify([k,t.type||"other",t.size||"medium",t.width,t.height,k==="ground"?100:Number(t.baseScalePercent)||100,k==="ground"?0:Number(t.defaultOffsetX)||0,k==="ground"?0:Number(t.defaultOffsetY)||0,Object.hasOwn(t,"terrainEffectId")?t.terrainEffectId:"default",t.depthAnchor||null,!!t.lightSource,t.lightSource?[t.lightEffect||null,t.fireflyCount||null,t.fireflyDotSize||null,(t.glowColor||"#ff9a3c").toLowerCase(),Number(t.glowRadius)||1.35,Number(t.glowIntensity)||.72]:null,t.animation?Number(t.animation.frameMs)||800:null,t.destruction?[t.destruction.kind,!!t.destruction.repairable]:null,t.animationMode==="sync"||t.animationMode==="random"?t.animationMode:null])}
const ordinary=t=>t&&!t.connection&&!t.compositeParts&&!t.purged;
function same(a,b,index){if(!ordinary(a)||!ordinary(b)||settings(a)!==settings(b))return false;const x=hashes(a,index),y=hashes(b,index);return /^[0-9a-f]{40}$/.test(x[0]||"")&&x.every((v,i)=>v!==null&&v===y[i])}
function remoteRecord(t){const v={...t,remoteRegistered:true,remoteImage:t.image,src:BASE+t.image,archived:false};delete v.image;if(t.animation)v.animation={...t.animation,frame2Src:BASE+t.animation.frame2Image};if(t.destruction)v.destruction={...t.destruction,src:BASE+t.destruction.image};return v}
async function choose(record,local,fetcher=root.fetch?.bind(root),ask=root.confirm?.bind(root)){
 let index={tiles:[],imageHashes:{}},offline=false;try{const r=await fetcher(BASE+"library-index.json",{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);index=await r.json();if(!Array.isArray(index.tiles))throw Error("共有一覧が不正")}catch(e){offline=true}
 const a=local.find(t=>!t.archived&&!t.remoteRegistered&&same(record,t,index));if(a)return {record:a,reused:true};
 for(const t of index.tiles){if(!same(record,t,index))continue;const old=local.find(v=>v.id===t.id);if(old&&(!old.remoteRegistered||old.terrainEffectEdited||old.remoteImage!==t.image))continue;return {record:old||remoteRecord(t),reused:true}}
 if(offline&&ask&&!ask("共有保管庫と照合できなかったよ。端末内だけ照合して新規登録する？"))throw Error("登録を中止したよ");
 return {record,reused:false,offline};
}
function placeFile(index,files,path,base64){
 const hash=blobHash(base64),folder=path.split("/")[0]+"/",h=index.imageHashes||(index.imageHashes={}),existing=new Set([...index.tiles,...(index.archivedTiles||[])].filter(ordinary).flatMap(paths));
 // Cross-record reuse only; keep the existing separate frame paths in a newly registered record.
 const candidate=Object.keys(h).find(p=>p.startsWith(folder)&&p.endsWith(".png")&&h[p]===hash&&existing.has(p));
 if(candidate)return candidate;h[path]=hash;files.push({path:"maps/terrain/masters/"+path,base64});return path;
}
// Migration for two verified source records from the 2026-12-15 map request.
// Preserve the local first image and all authored settings; never replace a different second frame.
const correctedSources=Object.freeze({"obj-513c7410b8a74d3174176312":"valdia-bush-wind-v2-01.png","obj-8ffbb6f41f62d13f365e658e":"valdia-tree-static.png"});
function repairKnownSource(previous,tile,index,assetBase){
 const source=correctedSources[tile?.id];
 if(!source||!previous||previous.id!==tile.id||previous.sourceName!==source||tile.sourceName!==source||tile.name!==source.slice(0,-4)||!ordinary(previous)||!ordinary(tile)||previous.archived||tile.archived||previous.kind!==tile.kind||previous.type!==tile.type||previous.width!==tile.width||previous.height!==tile.height)return previous;
 const h=index?.imageHashes||{},second=tile.animation?.frame2Image;
 if(!/^objects\/[a-z0-9-]+\.png$/.test(tile.image||"")||!/^objects\/[a-z0-9-]+\.png$/.test(second||"")||! /^[0-9a-f]{40}$/.test(h[tile.image]||"")||! /^[0-9a-f]{40}$/.test(h[second]||""))return previous;
 let match=false;try{match=previous.dataUrl?pngHash(previous.dataUrl)===h[tile.image]:previous.src===assetBase+tile.image||previous.src===BASE+tile.image||previous.src==="../../maps/terrain/masters/"+tile.image||(!previous.src&&previous.remoteImage===tile.image)}catch(_){return previous}
 if(!match)return previous;
 let next=previous;
 if(previous.name==="valdia-campfire-v2-f1")next={...next,name:tile.name};
 const a=previous.animation;
 if(!a?.frame2DataUrl&&!a?.frame2Src&&(!a?.frame2Image||a.frame2Image===second))next={...next,animation:{...a,frameMs:Number.isFinite(a?.frameMs)&&a.frameMs>=200&&a.frameMs<=5000?a.frameMs:tile.animation.frameMs,frame2Image:second,frame2Src:assetBase+second}};
 return next
}
const api={blobHash,pngHash,paths,hashes,settings,same,choose,placeFile,repairKnownSource};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaAssetHashes=api;
})(typeof globalThis!=="undefined"?globalThis:this);
