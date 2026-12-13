// 共通範囲指定候補。計算のみ、戦闘効果未接続。
(function(root){const api=(function areaRules(){
"use strict";
const need=(x,m)=>{if(!x)throw Error(m)},int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max,dirs=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]],shapeNames=["single","line","fan","selfRadius","targetRadius"];
function create(map,{areHostile=null,areFriendly=null}={}){
 need((areFriendly===null)===(areHostile===null)&&(areFriendly===null||typeof areFriendly==="function"&&typeof areHostile==="function"),"範囲陣営判定不正");
 const hostile=areHostile??((a,b)=>a.side!==b.side),friendly=areFriendly??((a,b)=>a.side===b.side);
 need(map&&int(map.cols,1,80)&&int(map.rows,1,80),"盤面不正");
 const inside=(c,r)=>int(c,0,map.cols-1)&&int(r,0,map.rows-1);
 function axial(k){need(typeof k==="string"&&/^(0|[1-9]\d*),(0|[1-9]\d*)$/.test(k),"セルID不正");const [c,r]=k.split(",").map(Number);need(inside(c,r),"盤外セル");return [c-Math.floor(r/2),r]}
 function key(q,r){const c=q+Math.floor(r/2);return inside(c,r)?c+","+r:null}
 const delta=(a,b)=>[b[0]-a[0],b[1]-a[1]],norm=([q,r])=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r)),distance=(a,b)=>norm(delta(axial(a),axial(b)));
 function validate(raw){
  need(raw&&shapeNames.includes(raw.shape)&&int(raw.minRange,0,80)&&int(raw.maxRange,raw.minRange,80)&&int(raw.size,0,80)&&["enemy","ally","both"].includes(raw.targetSide)&&typeof raw.includeSelf==="boolean","範囲定義不正");
  if(raw.shape==="selfRadius")need(raw.minRange===0&&raw.maxRange===0,"自分中心は指定距離0");
  if(raw.shape==="single")need(raw.size===0,"単体はサイズ0");
  if(raw.shape==="line"||raw.shape==="fan")need(raw.size>=1&&raw.minRange>=1,"方向範囲は距離・サイズ1以上");
  return {shape:raw.shape,minRange:raw.minRange,maxRange:raw.maxRange,size:raw.size,targetSide:raw.targetSide,includeSelf:raw.includeSelf}
 }
 function direction(a,b){const [q,r]=delta(a,b),n=norm([q,r]);if(!n)return -1;return dirs.findIndex(([x,y])=>q===x*n&&r===y*n)}
 const cells=()=>Array.from({length:map.rows*map.cols},(_,i)=>(i%map.cols)+","+Math.floor(i/map.cols));
 function legal(a,k,d){const start=axial(a),end=axial(k),n=norm(delta(start,end));if(n<d.minRange||n>d.maxRange)return false;if(d.shape==="line"||d.shape==="fan")return direction(start,end)>=0&&n<=d.size;return true}
 function anchors(origin,raw){const d=validate(raw);axial(origin);return cells().filter(k=>legal(origin,k,d))}
 function affected(origin,anchor,raw){
  const d=validate(raw),start=axial(origin),end=axial(anchor);need(legal(origin,anchor,d),"指定範囲外");
  if(d.shape==="single")return [anchor];
  if(d.shape==="selfRadius"||d.shape==="targetRadius"){const center=d.shape==="selfRadius"?origin:anchor;return cells().filter(k=>distance(center,k)<=d.size)}
  const i=direction(start,end),out=new Set(),add=(q,r)=>{const k=key(start[0]+q,start[1]+r);if(k!==null)out.add(k)},[dq,dr]=dirs[i];
  for(let n=1;n<=d.size;n++){
   add(dq*n,dr*n);
   if(d.shape==="fan")for(const offset of [-1,1]){const [x,y]=dirs[(i+offset+6)%6];for(let k=1;k<=n;k++)add(dq*(n-k)+x*k,dr*(n-k)+y*k)}
  }
  return [...out];
 }
 function select(actor,anchor,raw,units){
  const d=validate(raw);need(actor&&typeof actor.id==="string"&&["ally","enemy"].includes(actor.side)&&actor.hp>0&&Array.isArray(units),"対象選択不正");
  const area=affected(actor.cell,anchor,d),set=new Set(area),ids=new Set(),targets=[];
  for(const u of units){if(!u||typeof u.id!=="string"||u.hp<=0||!["ally","enemy"].includes(u.side)||!set.has(u.cell)||ids.has(u.id)||u.id===actor.id&&!d.includeSelf)continue;
   if(d.targetSide==="enemy"&&!hostile(actor,u)||d.targetSide==="ally"&&!friendly(actor,u)||d.targetSide==="both"&&!hostile(actor,u)&&!friendly(actor,u))continue;
   ids.add(u.id);targets.push(u.id)
  }
  return {cells:area,targetIds:targets}
 }
 return {distance,validate,anchors,affected,select};
}
return {create};
})();if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaSkillArea=api;})(typeof globalThis!=="undefined"?globalThis:this);
