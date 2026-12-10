// 作業中／未採用／公開機能から未接続
"use strict";
(async function(){
const $=id=>document.getElementById(id), E=window.ValdiaTerrainEffects, key="valdia-terrain-effects-draft-v1";
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), clone=o=>JSON.parse(JSON.stringify(o));
const status=s=>$("status").textContent=s;
const validId=s=>typeof s==="string"&&/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/.test(s)&&!["constructor","prototype","__proto__"].includes(s);
const read=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url+" "+r.status);return r.json()};
function validate(d){
 if(!d||d.schemaVersion!==1||d.status!=="draft")throw Error("対応していないデータ形式");
 for(const k of ["definitions","movementClasses","bindings"])if(!d[k]||typeof d[k]!=="object"||Array.isArray(d[k]))throw Error(k);
 if(!Object.keys(d.definitions).length||!Object.keys(d.movementClasses).length)throw Error("空の定義");
 for(const [id,p] of Object.entries(d.definitions)){
  if(!validId(id)||!p||typeof p.displayName!=="string"||!p.displayName.trim())throw Error("地形ID/名称: "+id);
  E.validate(p);
  for(const k of ["movementCosts","canEnterByClass","classEffects"])for(const c of Object.keys(p[k]||{}))if(!own(d.movementClasses,c))throw Error("不明な兵種: "+c);
 }
 for(const [id,name] of Object.entries(d.movementClasses))if(!validId(id)||typeof name!=="string"||!name.trim())throw Error("兵種ID/名称");
 for(const [id,v] of Object.entries(d.bindings))if(!validId(id)||(v!==null&&(typeof v!=="string"||!own(d.definitions,v))))throw Error("素材関連付け: "+id);
 return d;
}
const fields={moveCost:"移動コスト",defenseBonus:"旧固定防御補正",defensePercent:"防御倍率の増減（%）",avoidBonus:"回避補正（pt）",hitBonus:"命中補正（pt）",elevation:"高さ（将来用）",canEnter:"進入可否",blocksMovement:"物理的通行遮断",blocksVision:"視界遮断（将来用）"};
let initial,data,tiles=[],selected,storageError="";
const node=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n};
function options(el,items,value){
 el.replaceChildren(...items.map(([v,t])=>{const o=node("option",t);o.value=v;return o}));
 if(items.some(([v])=>v===value))el.value=value;
}
function defs(){return Object.entries(data.definitions).map(([k,v])=>[k,v.displayName+" ("+k+")"])}
function refresh(){
 const d=defs();if(!own(data.definitions,selected))selected=d[0][0];
 options($("terrain"),d,selected);
 for(const id of ["ground","middle","object"])options($(id),[["","なし"],...d],$(id).value);
 options($("movement"),Object.entries(data.movementClasses),$("movement").value);
 renderFields();renderAssets();preview();
}
function change(fn){
 const before=clone(data);
 try{fn();validate(data);status("編集中（未保存）");return true}
 catch(e){data=before;status("入力を反映できない: "+e.message);return false}
}
function control(parent,label,value,kind,commit){
 const l=node("label",label+" "), input=node(kind==="boolean"?"select":"input");
 if(kind==="boolean")options(input,[["","継承"],["true","はい"],["false","いいえ"]],value===undefined?"":String(value));
 else{input.type="number";input.step="1";input.placeholder="継承";input.value=value??""}
 input.onchange=()=>{const v=input.value===""?undefined:kind==="boolean"?input.value==="true":Number(input.value);if(!change(()=>commit(v)))renderFields();preview()};
 l.append(input);parent.append(l);
}
function assign(o,k,v){if(v===undefined)delete o[k];else o[k]=v}
function renderFields(){
 const p=data.definitions[selected];$("displayName").value=p.displayName;
 $("fields").replaceChildren();$("classes").replaceChildren();
 for(const [k,label] of Object.entries(fields))control($("fields"),label,p[k],["canEnter","blocksMovement","blocksVision"].includes(k)?"boolean":"number",v=>assign(data.definitions[selected],k,v));
 for(const [id,name] of Object.entries(data.movementClasses)){
  const group=node("div");group.append(node("strong",name));$("classes").append(group);
  for(const [k,label,kind] of [["movementCosts","移動コスト","number"],["canEnterByClass","進入可否","boolean"]])control(group,label,p[k]?.[id],kind,v=>{const o=data.definitions[selected];o[k]??={};assign(o[k],id,v);if(!Object.keys(o[k]).length)delete o[k]});
  for(const [k,label] of [["defensePercent","防御倍率の増減（%）"],["avoidBonus","回避（pt）"],["hitBonus","命中（pt）"]])control(group,label,p.classEffects?.[id]?.[k],"number",v=>{const o=data.definitions[selected];o.classEffects??={};o.classEffects[id]??={};assign(o.classEffects[id],k,v);if(!Object.keys(o.classEffects[id]).length)delete o.classEffects[id];if(!Object.keys(o.classEffects).length)delete o.classEffects});
 }
}
function renderAssets(){
 const q=$("filter").value.toLowerCase(), all=new Map(tiles.map(t=>[t.id,t]));
 for(const id of Object.keys(data.bindings))if(!all.has(id))all.set(id,{id,name:"索引外（保存済み）"});
 $("assets").replaceChildren();
 for(const t of all.values()){
  if(!((t.id+" "+t.name).toLowerCase().includes(q)))continue;
  const l=node("label",(t.name||t.id)+" / "+t.id), s=node("select");
  options(s,[["?","未設定"],["-","効果なし"],...defs()],!own(data.bindings,t.id)?"?":data.bindings[t.id]===null?"-":data.bindings[t.id]);
  s.onchange=()=>{change(()=>{if(s.value==="?")delete data.bindings[t.id];else data.bindings[t.id]=s.value==="-"?null:s.value});renderAssets()};l.append(s);$("assets").append(l);
 }
}
function preview(){
 try{const id=k=>$(k).value||null, raw=$("override").value.trim(), override=raw?JSON.parse(raw):null;
 const r=E.resolve({ground:id("ground"),middle:[id("middle")],objects:[id("object")],override},data.definitions,$("movement").value);
 $("result").textContent=["進入: "+(r.canEnter?"可能":"不可"),"移動コスト: "+r.moveCost,"防御倍率: "+(1+r.defensePercent/100).toFixed(2)+"倍（旧固定 "+r.defenseBonus+"）","回避補正: "+r.avoidBonus+"pt","命中補正: "+r.hitBonus+"pt","高さ: "+r.elevation,"上書き: "+r.conflicts.map(c=>c.field+" ("+c.previous+" → "+c.next+")").join(", "),...r.warnings].join("\n")
 }catch(e){$("result").textContent="入力エラー: "+e.message}
}
try{
 initial=validate(await read("terrain-draft.json"));data=clone(initial);
 try{const saved=localStorage.getItem(key);if(saved){const local=validate(JSON.parse(saved));data=validate({...clone(initial),definitions:local.balanceRevision===initial.balanceRevision?{...clone(initial.definitions),...local.definitions}:{...local.definitions,...clone(initial.definitions)},movementClasses:{...local.movementClasses,...initial.movementClasses},bindings:{...initial.bindings,...local.bindings}})}}catch(e){storageError="端末保存を読み込めません（原本は保持）: "+e.message}
 try{const lib=await read("../../maps/terrain/masters/library-index.json");if(!Array.isArray(lib.tiles))throw Error("索引形式");tiles=lib.tiles}catch(e){storageError+=" 素材索引未取得: "+e.message}
 $("terrain").onchange=()=>{selected=$("terrain").value;renderFields()};
 $("displayName").onchange=()=>{change(()=>data.definitions[selected].displayName=$("displayName").value.trim());refresh()};
 $("add").onclick=()=>{const id=$("newId").value.trim();if(change(()=>{if(!validId(id)||own(data.definitions,id))throw Error("不正または重複ID");data.definitions[id]={displayName:id}})){selected=id;$("newId").value="";refresh()}};
 $("filter").oninput=renderAssets;
 for(const id of ["ground","middle","object","movement","override"])$(id).oninput=preview;
 $("save").onclick=()=>{try{validate(data);if(storageError.includes("原本は保持")&&!confirm("既存の読込不能な端末保存を上書きしますか？"))return;localStorage.setItem(key,JSON.stringify(data));status("端末保存済み");storageError=""}catch(e){status("保存失敗: "+e.message)}};
 $("download").onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=node("a");a.href=url;a.download="valdia-terrain-effects-draft.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 $("upload").onchange=async()=>{try{const f=$("upload").files[0];if(!f)return;const next=validate(JSON.parse(await f.text()));if(confirm("編集中の設定を読み込んだデータに置き換えますか？")){data=next;refresh();status("読込済み（未保存）")}}catch(e){status("読込拒否: "+e.message)}finally{$("upload").value=""}};
 $("reset").onclick=()=>{if(confirm("編集中の設定を初期仮データに戻しますか？")){data=clone(initial);refresh();status("初期化（未保存）")}};
 refresh();status(storageError||"準備完了（仮データ）");
}catch(e){status("起動失敗: "+e.message);document.querySelectorAll("button,input,select,textarea").forEach(n=>n.disabled=true)}
})();
