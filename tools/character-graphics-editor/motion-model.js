/* 独立モーション管理基盤 v0.1 / ゲーム未接続 */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaMotionModel=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const schema="valdia-character-motion-library",version=1;
// Drawing scale in centimetres. Cross-checked against the character catalogue.
const heights=Object.freeze({mira:178,gareth:195,lucas:187,gina:168,felix:175});
// A marked attack in the battle editor uses the studio's exact exposures.
// These are presentation choices. They have no effect on combat rules.
const techniques=Object.freeze({
 cleave:Object.freeze({label:'踏み込み斬り',frames:28,ms:46,impact:14,plant:12,weapon:'sword'}),
 breaker:Object.freeze({label:'兜割り',frames:32,ms:54,impact:17,plant:14,weapon:'axe'}),
 lunge:Object.freeze({label:'潜り突き',frames:24,ms:42,impact:11,plant:10,weapon:'dagger'}),
 couch:Object.freeze({label:'騎槍突撃',frames:24,ms:46,impact:13,weapon:'spear'})
});
const weapons={common:"共通",sword:"剣",axe:"斧",spear:"槍",bow:"弓",magic:"魔法",cavalry:"騎兵",unarmed:"素手"};
const poses={idle:"待機・呼吸",ready:"構え",move:"走行・突撃",attack:"通常攻撃",followup:"追撃",critical:"必殺攻撃",guard:"防御",evade:"回避",hit:"被弾",defeat:"撃破",recover:"復帰"};
const sourceTypes=["pending","local","github"];
const key=(v)=>typeof v==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,159}$/.test(v);
function need(v,msg){if(!v)throw Error(msg)}
function n(v,min,max,label,integer=false){need(typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max&&(!integer||Number.isInteger(v)),label+" が範囲外です");return v}
function id(v,label){need(key(v),label+" が不正です");return v}
function str(v,label,max=160){need(typeof v==="string"&&v.length<=max,label+" が不正です");return v}
function uid(){return globalThis.crypto?.randomUUID?.()||("motion-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2))}
function blank(character,weapon="common",pose="idle",makeId=uid){return {id:makeId(),character,weapon,pose,name:"",width:1024,height:1024,anchorX:.5,anchorY:.95,facing:"right",loop:["idle","ready","move"].includes(pose),impactFrameId:null,frames:[]}}
function frame(makeId=uid){return {id:makeId(),source:"pending",assetId:"",ms:120}}
function normalizeMotion(m){
 need(m&&typeof m==="object","モーションが不正です");need(Object.hasOwn(weapons,m.weapon),"武器分類が不正です");need(Object.hasOwn(poses,m.pose),"動作分類が不正です");need(["left","right"].includes(m.facing),"向きが不正です");need(typeof m.loop==="boolean","ループ設定が不正です");need(Array.isArray(m.frames)&&m.frames.length<=32,"フレームは最大32枚");
 const ids=new Set(),frames=m.frames.map(f=>{need(f&&sourceTypes.includes(f.source),"画像参照形式が不正です");const fid=id(f.id,"フレームID");need(!ids.has(fid),"フレームIDが重複しています");ids.add(fid);return {id:fid,source:f.source,assetId:f.source==="pending"?"":id(f.assetId,"素材ID"),ms:n(f.ms,40,10000,"表示時間",true)}});
 need(m.impactFrameId===null||ids.has(m.impactFrameId),"命中フレームが存在しません");
 return {id:id(m.id,"モーションID"),character:id(m.character,"人物ID"),...(m.classId!=null&&m.classId!==""?{classId:id(m.classId,"兵科ID")}:{}),weapon:m.weapon,pose:m.pose,name:str(m.name??"","名前"),width:n(m.width,16,8192,"幅",true),height:n(m.height,16,8192,"高さ",true),anchorX:n(m.anchorX,0,1,"足元X"),anchorY:n(m.anchorY,0,1,"足元Y"),facing:m.facing,loop:m.loop,impactFrameId:m.impactFrameId,frames}
}
function normalize(data){need(data?.schema===schema&&data.version===version&&Array.isArray(data.motions),"対応外のモーションJSONです");need(data.motions.length<=2000,"モーション数が多すぎます");const seen=new Set();const motions=data.motions.map(m=>{const v=normalizeMotion(m);need(!seen.has(v.id),"モーションIDが重複しています");seen.add(v.id);return v});return {schema,version,motions}}
const empty=()=>({schema,version,motions:[]});
function merge(current,incoming){const a=normalize(current),b=normalize(incoming),ids=new Set(a.motions.map(m=>m.id));let skipped=0;for(const m of b.motions){if(ids.has(m.id)){skipped++;continue}a.motions.push(m);ids.add(m.id)}return {data:normalize(a),added:b.motions.length-skipped,skipped}}
function duration(m){return m.frames.reduce((s,f)=>s+f.ms,0)}
function frameAt(m,ms){const total=duration(m);if(!total)return -1;let t=Math.max(0,Number.isFinite(ms)?ms:0);t=m.loop?t%total:Math.min(t,total-1e-6);for(let i=0;i<m.frames.length;i++){if(t<m.frames[i].ms)return i;t-=m.frames[i].ms}return m.frames.length-1}
function impactTime(m){let t=0;for(const f of m.frames){if(f.id===m.impactFrameId)return t;t+=f.ms}return null}
function move(m,index,delta){const target=index+delta;if(index<0||index>=m.frames.length||target<0||target>=m.frames.length)return false;const [f]=m.frames.splice(index,1);m.frames.splice(target,0,f);return true}
function remove(m,index){if(index<0||index>=m.frames.length)return false;const [f]=m.frames.splice(index,1);if(f.id===m.impactFrameId)m.impactFrameId=null;return true}
function candidates(character,local,shared){return [...local.filter(a=>a.character===character&&["battle","animation"].includes(a.category)&&a.mime==="image/png").map(a=>({source:"local",id:a.id,name:a.name||a.fileName||a.id,width:a.width,height:a.height,hasAlpha:a.hasAlpha,blob:a.blob})),...shared.filter(a=>a.character===character&&["battle","animation"].includes(a.category)&&typeof a.path==="string"&&/\.png$/i.test(a.path)&&!a.path.includes("..")&&a.path.startsWith("characters/")).map(a=>({source:"github",id:a.id,name:a.name||a.id,width:a.width,height:a.height,hasAlpha:a.hasAlpha,path:a.path}))].filter(a=>key(a.id))}
function checkFrame(m,f,assets){if(f.source==="pending")return {ok:false,label:"画像未登録"};const a=assets.find(x=>x.source===f.source&&x.id===f.assetId);if(!a)return {ok:false,label:"参照素材なし"};if(a.width!==m.width||a.height!==m.height)return {ok:false,label:a.width&&a.height?"寸法不一致":"寸法未検査"};if(a.hasAlpha!==true)return {ok:false,label:a.hasAlpha===false?"透過なし":"透過未検査"};return {ok:true,label:"寸法・透過一致"}}
return {schema,version,heights,techniques,weapons,poses,blank,frame,uid,normalizeMotion,normalize,empty,merge,duration,frameAt,impactTime,move,remove,candidates,checkFrame}
});

