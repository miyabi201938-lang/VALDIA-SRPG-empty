// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){"use strict";
const FORMAT="valdia-palette-sets",KEY="valdia-palette-sets-candidate-v1";
const empty=()=>({format:FORMAT,version:1,active:null,sets:[]});
function normalize(d){
 if(!d||d.format!==FORMAT||d.version!==1||!Array.isArray(d.sets)||d.sets.length>200)throw Error("セットの形式が違う");
 const ids=new Set(),sets=d.sets.map(s=>{
  if(typeof s.id!=="string"||!s.id||s.id.length>120||ids.has(s.id)||typeof s.name!=="string"||!s.name.trim()||s.name.length>80||!Array.isArray(s.ids)||s.ids.length>10000||s.ids.some(v=>typeof v!=="string"||!v||v.length>200))throw Error("セット情報が不正");
  ids.add(s.id);return {id:s.id,name:s.name.trim(),ids:[...new Set(s.ids)]};
 });
 return {format:FORMAT,version:1,active:ids.has(d.active)?d.active:null,sets};
}
function put(d,s){const n=normalize(d),i=n.sets.findIndex(v=>v.id===s.id);if(i<0)n.sets.push(s);else n.sets[i]=s;return normalize(n)}
function remove(d,id){const n=normalize(d);n.sets=n.sets.filter(s=>s.id!==id);return normalize(n)}
function visible(d,tiles){const ids=d.sets.find(s=>s.id===d.active)?.ids;if(!ids)return tiles;const allowed=new Set(ids);return tiles.filter(t=>t.connection||allowed.has(t.id))}
function load(storage){const raw=storage.getItem(KEY);return raw?normalize(JSON.parse(raw)):empty()}
function save(storage,d){const n=normalize(d);storage.setItem(KEY,JSON.stringify(n));return n}
const api=Object.freeze({empty,normalize,put,remove,visible,load,save});if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaPaletteSets=api;
})(typeof globalThis!=="undefined"?globalThis:this);
