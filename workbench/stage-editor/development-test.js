// Development campaign data lives only in this document. It is never
// copied into Web Storage and disappears when the page is reloaded.
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaDevelopmentTest=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function memoryStorage(){
 const values=new Map();
 return {getItem:key=>values.get(String(key))??null,setItem:(key,value)=>values.set(String(key),String(value)),removeItem:key=>values.delete(String(key)),clear:()=>values.clear(),key:i=>[...values.keys()][i]??null,get length(){return values.size}};
}
function enabled(search){return new URLSearchParams(search).get("devTest")==="1"}
function storageFor(search,ordinary){return enabled(search)?memoryStorage():ordinary}
return {memoryStorage,enabled,storageFor};
});
