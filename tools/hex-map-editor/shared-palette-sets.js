// ヘックスマップエディタ統合版（戦闘本体未接続）
(function(root){"use strict";
const canonical=s=>({id:s.id,name:s.name,ids:[...s.ids].sort()});
const equal=(a,b)=>a===null||b===null?a===b:JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function catalog(data,sets){const n=sets.normalize(data);return {...n,active:null}}
function validateMembers(set,index){
 if(!index||index.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles))throw Error("共有素材一覧が不正");
 if(!set.ids.length)throw Error("素材を1件以上選んでね");
 const active=new Map(index.tiles.map(t=>[t.id,t]));
 for(const id of set.ids){const t=active.get(id);if(!t||t.archived||t.connection)throw Error("共有登録済みの通常素材だけ使用できるよ："+id);}
}
function makeRequest(local,id,remote,index,sets){
 const set=sets.normalize(local).sets.find(s=>s.id===id);
 if(!set)throw Error("先にセットを端末に保存してね");
 validateMembers(set,index);
 const previous=catalog(remote,sets).sets.find(s=>s.id===id)||null;
 return {format:"valdia-palette-set-share-request",version:1,action:"upsert",expected:previous,set};
}
function plan(remote,request,index,sets){
 const current=catalog(remote,sets);
 if(!request||request.format!=="valdia-palette-set-share-request"||request.version!==1||request.action!=="upsert"||!Object.prototype.hasOwnProperty.call(request,"expected")||!request.set)throw Error("セット共有依頼の形式が不正");
 const normalized=sets.put(sets.empty(),request.set).sets[0];
 const expected=request.expected===null?null:sets.put(sets.empty(),request.expected).sets[0];
 if(expected&&expected.id!==normalized.id)throw Error("変更前セットID不一致");
 const actual=current.sets.find(s=>s.id===normalized.id)||null;
 if(!equal(actual,expected))throw Error("別の端末で更新されたよ。取り寄せ直してね");
 validateMembers(normalized,index);
 return catalog(sets.put(current,normalized),sets);
}
function merge(local,remote,sets){
 let data=sets.normalize(local);const added=[],conflicts=[];
 for(const s of catalog(remote,sets).sets){const old=data.sets.find(t=>t.id===s.id);if(!old){data=sets.put(data,s);added.push(s.id)}else if(!equal(old,s)){conflicts.push(s.id)}}
 return {data,added,conflicts};
}
function take(local,remote,id,replace,sets){
 const s=catalog(remote,sets).sets.find(t=>t.id===id);if(!s)throw Error("共有セットが見つからない");
 const old=sets.normalize(local).sets.find(t=>t.id===id);
 if(old&&!equal(old,s)&&!replace)throw Error("端末のセットと内容が異なるよ。確認してね");
 return sets.put(local,s);
}
const api=Object.freeze({catalog,equal,makeRequest,plan,merge,take});if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.ValdiaSharedPaletteSets=api;
})(typeof globalThis!=="undefined"?globalThis:this);
