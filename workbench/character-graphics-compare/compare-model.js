/* 作業中／未採用／公開機能から未接続 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ValdiaReferenceCompare=factory()})(typeof globalThis!=='undefined'?globalThis:this,function factory(){
"use strict";
const key="valdia-character-reference-picks-v1",base="https://raw.githubusercontent.com/miyabi201938-lang/VALDIA-SRPG-empty/main/",checks=["顔立ち・目","髪色","髪の量・長さ","身長・体格","衣装・装甲","武器・装備位置","透過・輪郭"];
const id=v=>typeof v==="string"&&v.length>0&&v.length<=160&&!/[\u0000-\u001f]/.test(v),validPath=p=>typeof p==="string"&&p.startsWith("characters/")&&/\.png$/i.test(p)&&!/[\\%?#\u0000-\u001f]/.test(p)&&p.split("/").every(x=>x&&x!=="."&&x!=="..");
function entries(character,local=[],shared=[]){
 const map=new Map();for(const [source,arr] of [["local",local],["github",shared]])for(const e of arr){if(!e||e.character!==character||!id(e.id)||source==="github"&&!validPath(e.path)||source==="local"&&!e.blob)continue;
 const value=source+":"+e.id;if(map.has(value))continue;map.set(value,{key:value,source,id:e.id,character,category:e.category??"",name:String(e.name??e.id),angle:String(e.angle??""),width:e.width??null,height:e.height??null,hasAlpha:typeof e.hasAlpha==="boolean"?e.hasAlpha:null,reference:["reference","personality_reference"].includes(e.category),path:source==="github"?e.path:"",blob:source==="local"?e.blob:null})}
 return [...map.values()].sort((a,b)=>Number(b.reference)-Number(a.reference)||a.name.localeCompare(b.name))
}
function empty(){return {schema:"valdia-character-reference-picks",version:1,picks:[]}}
function normalize(raw){if(raw?.schema!=="valdia-character-reference-picks"||raw.version!==1||!Array.isArray(raw.picks)||raw.picks.length>2000)throw Error("基準指定の保存形式が不正です");const seen=new Set(),picks=raw.picks.map(p=>{if(!p||!id(p.character)||!id(p.assetId)||!["local","github"].includes(p.source)||seen.has(p.character))throw Error("基準指定が不正です");seen.add(p.character);return {character:p.character,assetId:p.assetId,source:p.source}});return {...empty(),picks}}
function select(raw,character,item){const data=normalize(raw);if(!item||item.character!==character||!["local","github"].includes(item.source)||!id(item.id))throw Error("同じ人物の登録画像を選択してください");return normalize({...data,picks:[...data.picks.filter(p=>p.character!==character),{character,assetId:item.id,source:item.source}]})}
function resolve(raw,character,list){const p=normalize(raw).picks.find(x=>x.character===character);return p?list.find(x=>x.source===p.source&&x.id===p.assetId&&x.character===character)||null:null}
function url(item){return item?.source==="github"&&validPath(item.path)?base+item.path.split("/").map(encodeURIComponent).join("/"):""}
function settings(v={}){const n=(x,a,b,d)=>Number.isFinite(Number(x))?Math.max(a,Math.min(b,Number(x))):d;return {mode:v.mode==="overlay"?"overlay":"side",background:["checker","dark","light"].includes(v.background)?v.background:"checker",scale:n(v.scale,50,300,100),x:n(v.x,-50,50,0),y:n(v.y,-50,50,0),opacity:n(v.opacity,0,100,50)}}
return {key,checks,entries,empty,normalize,select,resolve,url,settings}
});
