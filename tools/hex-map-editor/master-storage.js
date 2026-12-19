/* Shared master storage: explicit user-authorized, atomic Git commit.
 * The token is provided only for the active page session, never stored. */
(function(root){
"use strict";
const REPO="miyabi201938-lang/VALDIA-SRPG-empty",BRANCH="main",DIR="maps/terrain/masters",INDEX=DIR+"/library-index.json";
const copy=value=>JSON.parse(JSON.stringify(value));
const H=typeof module==="object"&&module.exports?require("./asset-hashes.js"):root.ValdiaAssetHashes;
const pngBase64=data=>{
 if(typeof data!=="string"||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data))throw Error("PNGデータが必要");
 const encoded=data.slice("data:image/png;base64,".length);
 if(!encoded.startsWith("iVBORw0KGgo"))throw Error("PNG形式を確認できない");
 if(encoded.length>8*1024*1024)throw Error("画像が大きすぎるよ（1枚6MBまで）");
 return encoded;
};
function checkIndex(index){
 if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles))throw Error("保管庫の一覧形式が違うよ");
 if(index.archivedTiles!==undefined&&!Array.isArray(index.archivedTiles))throw Error("削除済み一覧の形式が違うよ");
 if(index.purgedIds!==undefined&&(!Array.isArray(index.purgedIds)||index.purgedIds.some(id=>typeof id!=="string"||!id||[...index.tiles,...(index.archivedTiles||[])].some(t=>t.id===id))||new Set(index.purgedIds).size!==index.purgedIds.length))throw Error("完全削除済みID一覧が不正");
 return copy(index);
}
function savePlan(index,tile,first,second,nonce,destroyed=null){
 const next=checkIndex(index);
 if(!tile||!(/^[a-z0-9-]{1,120}$/).test(tile.id)||typeof tile.name!=="string"||!tile.name.trim()||!["ground","decal","object"].includes(tile.kind))throw Error("マスター情報が正しくないよ");
 if(![tile.width,tile.height].every(v=>Number.isFinite(v)&&v>0))throw Error("画像サイズが正しくないよ");
 if(next.tiles.some(t=>t.id===tile.id)||(next.archivedTiles||[]).some(t=>t.id===tile.id))throw Error("このIDは保管庫に登録済みだよ。上書きせず、別IDを使ってね");
 if((next.purgedIds||[]).includes(tile.id))throw Error("完全削除済みID。新しい素材IDを使ってね");
 if(tile.connection)throw Error("接続エンジン用マスターは開発手順に沿って登録してね");
 if(!/^[a-z0-9-]+$/.test(nonce))throw Error("登録識別子が正しくない");
 const folder={ground:"ground",decal:"decoration",object:"objects"}[tile.kind],stem=folder+"/"+tile.id+"-"+nonce;
 const record={id:tile.id,name:tile.name,type:tile.type||"other",size:tile.size||"medium",kind:tile.kind,width:tile.width,height:tile.height,image:stem+".png",addedAt:tile.addedAt||new Date().toISOString()};
 if(Object.prototype.hasOwnProperty.call(tile,"terrainEffectId")){const v=tile.terrainEffectId;if(v!==null&&(typeof v!=="string"||!v||v.length>80))throw Error("不正な地形効果ID");record.terrainEffectId=v;}
 if(tile.kind!=="ground"){if(Number.isFinite(tile.baseScalePercent))record.baseScalePercent=Math.max(10,Math.min(250,tile.baseScalePercent));for(const key of ["defaultOffsetX","defaultOffsetY"]){if(Number.isFinite(tile[key]))record[key]=Math.max(-1536,Math.min(1536,tile[key]))}}
 if(tile.animationMode==="sync"||tile.animationMode==="random")record.animationMode=tile.animationMode;
 if(tile.sourceName)record.sourceName=String(tile.sourceName);
 if(tile.color)record.color=String(tile.color);
 if(tile.kind==="object"&&tile.lightSource)Object.assign(record,{lightSource:true,...(tile.lightEffect==="firefly"?{lightEffect:"firefly",...(Number.isInteger(tile.fireflyCount)?{fireflyCount:Math.max(1,Math.min(3,tile.fireflyCount)),fireflyDotSize:Math.max(12,Math.min(48,Math.round(Number(tile.fireflyDotSize)||24)))}:{})}:{}),glowColor:tile.glowColor||"#ff9a3c",glowRadius:tile.glowRadius||1.35,glowIntensity:tile.glowIntensity||.72});
 if(tile.compositeParts){
  if(tile.kind!=="object"||!Array.isArray(tile.compositeParts)||tile.compositeParts.length<2||tile.compositeParts.length>3)throw Error("複合素材の形式が違うよ");
  record.compositeParts=tile.compositeParts.map(p=>{
   const source=[...next.tiles,...(next.archivedTiles||[])].find(t=>t.id===p.id);
   if(!source||source.compositeParts||source.connection||!["object","decal"].includes(source.kind))throw Error("元素材を先に共同保管庫へ登録してね："+p.id);
   if(![p.x,p.y,p.w,p.h,p.phase].every(Number.isFinite)||p.x<0||p.y<0||p.w<=0||p.h<=0||p.x+p.w>1.000001||p.y+p.h>1.000001||p.phase<0||p.phase>100)throw Error("複合素材の位置が不正だよ");
   return {id:p.id,x:p.x,y:p.y,w:p.w,h:p.h,flipX:!!p.flipX,flipY:!!p.flipY,rotation:[0,60,120,180,240,300].includes(p.rotation)?p.rotation:0,phase:p.phase};
  });
 }
 const files=[];record.image=H.placeFile(next,files,record.image,pngBase64(first));
 if(second){
  record.animation={frameMs:Math.max(200,Math.min(5000,Number(tile.animation?.frameMs)||800)),frame2Image:stem+"-f2.png"};
  record.animation.frame2Image=H.placeFile(next,files,record.animation.frame2Image,pngBase64(second));
 }
 if(tile.destruction||destroyed){
  if(tile.kind!=="object"||tile.type!=="bridge"||tile.animation||second||tile.compositeParts||tile.lightSource||!destroyed||tile.destruction?.kind!=="bridge"||tile.destruction.repairable!==true)throw Error("破壊後画像は静止木橋専用");
  const dims=data=>{const b=pngBase64(data),alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",bytes=[];let acc=0,bits=0;for(const c of b.slice(0,32)){acc=(acc<<6)|alphabet.indexOf(c);bits+=6;if(bits>=8){bits-=8;bytes.push((acc>>bits)&255)}}if(bytes.length<24||bytes.slice(12,16).join(",")!=="73,72,68,82")throw Error("PNG IHDRが不正");return [16,20].map(i=>bytes[i]*16777216+bytes[i+1]*65536+bytes[i+2]*256+bytes[i+3])};
  const [w,h]=dims(first),[dw,dh]=dims(destroyed);
  if(w!==dw||h!==dh||w!==tile.width||h!==tile.height||w<1||h<1)throw Error("通常と破壊後のPNG寸法を一致させてね");
  record.destruction={kind:"bridge",repairable:true,image:stem+"-destroyed.png"};
  record.destruction.image=H.placeFile(next,files,record.destruction.image,pngBase64(destroyed));
 }
 next.tiles.push(record);return {index:next,files,record};
}
// Only metadata changes; expected current value protects against stale edits.
function terrainUpdatePlan(index,id,choice,rules,expected){
 const next=checkIndex(index),record=next.tiles.find(t=>t.id===id);
 if(!record)throw Error("共有保管庫の素材が見つからない");
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const current=own(record,"terrainEffectId")?record.terrainEffectId:undefined;
 if(current!==expected)throw Error("地形効果が別の端末で変更されました。再取得してください");
 if(choice===""){delete record.terrainEffectId;}
 else if(choice==="@none"){record.terrainEffectId=null;}
 else if(typeof choice==="string"&&own(rules.definitions,choice)){record.terrainEffectId=choice;}
 else throw Error("地形効果IDが不明");
 return {index:next,files:[],record};
}
// Validate exported metadata-only change requests against the current shared index.
function terrainRequestPlan(index,request,rules){
 if(!request||request.format!=="valdia-master-terrain-update-request"||request.version!==1||typeof request.id!=="string"||!request.id||!request.expected||typeof request.expected.present!=="boolean"||typeof request.choice!=="string")throw Error("地形効果変更依頼の形式が違う");
 const e=request.expected;
 if(e.present?(e.value!==null&&typeof e.value!=="string"):e.value!==null)throw Error("変更前の値が不正");
 return terrainUpdatePlan(index,request.id,request.choice,rules,e.present?e.value:undefined);
}
function archivePlan(index,id,when){
 const next=checkIndex(index),record=next.tiles.find(t=>t.id===id);
 if(!record)throw Error("保管庫に登録されていないマスターだよ");
 if(record.connection&&!root.ValdiaSharedConnectionPlan?.isSharedCustom(record))throw Error("基本・未対応接続素材は保護");
 next.tiles=next.tiles.filter(t=>t.id!==id);
 next.archivedTiles=[...(next.archivedTiles||[]),{...record,archivedAt:when}];
 // Keep original images and metadata for existing maps; archive only palette visibility.
 return {index:next,files:[],record};
}
function client(token,request=root.fetch?.bind(root)){
 if(!token||typeof request!=="function")throw Error("GitHubに接続してね");
 const api=async(method,path,body)=>{
  const response=await request("https://api.github.com/repos/"+REPO+path,{method,cache:"no-store",headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
  if(!response.ok)throw Error("GitHub HTTP "+response.status+(response.status===401?"：認証を確認してね":response.status===403?"：権限を確認してね":response.status===409||response.status===422?"：同時更新の可能性。取り寄せ直してね":""));
  return response.json();
 };
 async function read(){
  const ref=await api("GET","/git/ref/heads/"+BRANCH);
  const head=ref.object.sha;
  const commit=await api("GET","/git/commits/"+head);
  const response=await api("GET","/contents/"+INDEX+"?ref="+encodeURIComponent(head));
  if(response.encoding!=="base64"||typeof response.content!=="string")throw Error("マスター一覧を取得できない");
  const bytes=Uint8Array.from(root.atob(response.content.replace(/\s/g,"")),c=>c.charCodeAt(0));
  return {head,tree:commit.tree.sha,index:checkIndex(JSON.parse(new TextDecoder().decode(bytes)))};
 }
 async function readSets(snapshot){
  const response=await api("GET","/contents/tools/hex-map-editor/shared-palette-sets.json?ref="+encodeURIComponent(snapshot.head));
  if(response.encoding!=="base64"||typeof response.content!=="string")throw Error("共有セット一覧を取得できない");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(root.atob(response.content.replace(/\s/g,"")),c=>c.charCodeAt(0))));
 }
 async function writeSets(snapshot,sets,message){
  const tree=await api("POST","/git/trees",{base_tree:snapshot.tree,tree:[{path:"tools/hex-map-editor/shared-palette-sets.json",mode:"100644",type:"blob",content:JSON.stringify(sets,null,2)+"\n"}]});
  const commit=await api("POST","/git/commits",{message,tree:tree.sha,parents:[snapshot.head]});
  await api("PATCH","/git/refs/heads/"+BRANCH,{sha:commit.sha,force:false});return {sha:commit.sha};
 }
 async function write(snapshot,plan,message,sharedMap=null){
  const entries=[];
  for(const f of plan.files){
   const blob=await api("POST","/git/blobs",{content:f.base64,encoding:"base64"});
   entries.push({path:f.path,mode:"100644",type:"blob",sha:blob.sha});
  }
  entries.push({path:INDEX,mode:"100644",type:"blob",content:JSON.stringify(plan.index,null,2)+"\n"});
  if(sharedMap){const id=sharedMap.record?.id,path=sharedMap.record?.path;if(!/^map-[a-z0-9-]{1,90}$/.test(id||"")||path!=="maps/battlefields/"+id+".json")throw Error("共有マップパスが不正");entries.push({path,mode:"100644",type:"blob",content:JSON.stringify(sharedMap.map,null,2)+"\n"},{path:"maps/battlefields/catalog.json",mode:"100644",type:"blob",content:JSON.stringify(sharedMap.catalog,null,2)+"\n"})}
  const tree=await api("POST","/git/trees",{base_tree:snapshot.tree,tree:entries});
  const commit=await api("POST","/git/commits",{message,tree:tree.sha,parents:[snapshot.head]});
  // No force: concurrent changes cannot be overwritten.
  await api("PATCH","/git/refs/heads/"+BRANCH,{sha:commit.sha,force:false});
  return {sha:commit.sha,record:plan.record};
 }
 return {read,write,readSets,writeSets};
}
const api=Object.freeze({savePlan,archivePlan,terrainUpdatePlan,terrainRequestPlan,client});
if(typeof module==="object"&&module.exports)module.exports=api;
if(root)root.ValdiaMasterStorage=api;
})(typeof globalThis!=="undefined"?globalThis:this);
