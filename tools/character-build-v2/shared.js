// 作業中・未採用・公開機能から未接続
export function sharedStore(E,D){
 const schema="valdia-shared-build-index",requestSchema="valdia-shared-build-request",clone=x=>JSON.parse(JSON.stringify(x)),ids=Object.keys(E.people),validId=x=>typeof x==="string"&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(x),need=(b,m)=>{if(!b)throw Error(m)};
 const empty=()=>({schema,version:1,entries:[]});
 function cleanState(t){need(E.validate(t),"育成状態が不正");need(t.history.every(k=>typeof k==="string"&&Object.hasOwn(E.S,k)&&E.S[k].kind==="active"&&(!E.S[k].characterIds||E.S[k].characterIds.includes(t.id))&&(E.S[k].unlock.minLevel===null||t.lv>=E.S[k].unlock.minLevel)),"習得履歴不正");need(t.returned.every(k=>typeof k==="string"&&(Object.hasOwn(E.W,k)||Object.hasOwn(E.A,k))),"解除記録不正");return {id:t.id,lv:t.lv,classId:t.classId,auto:[...t.auto],alloc:[...t.alloc],weapons:[...t.weapons],activeWeapon:t.activeWeapon,armor:{...t.armor},owned:{...t.owned},history:[...new Set(t.history)],returned:[...t.returned]}}
 function cleanBuild(x){need(D.check(x),"育成JSON不正");return {...D.fresh(),states:Object.fromEntries(ids.map(id=>[id,cleanState(x.states[id])]))}}
 function entry(e){need(e&&validId(e.id)&&typeof e.name==="string"&&e.name.trim().length>0&&e.name.length<=80&&e.status==="draft","共有ID・名称・状態不正");return {id:e.id,name:e.name.trim(),status:"draft",build:cleanBuild(e.build)}}
 function normalize(x){need(x?.schema===schema&&x.version===1&&Array.isArray(x.entries)&&x.entries.length<=200,"共有索引形式不正");const seen=new Set(),entries=x.entries.map(e=>{const n=entry(e);need(!seen.has(n.id),"共有ID重複");seen.add(n.id);return n});return {schema,version:1,entries}}
 function request(x,id,name,index){const e=entry({id,name,status:"draft",build:x});need(!normalize(index).entries.some(i=>i.id===id),"共有ID登録済み。別IDで保存してね");return {schema:requestSchema,version:1,operation:"add",entry:e}}
 function applyRequest(index,r){need(r?.schema===requestSchema&&r.version===1&&r.operation==="add","登録依頼形式不正");const n=normalize(index),e=entry(r.entry);need(!n.entries.some(i=>i.id===e.id),"共有ID重複。上書き不可");n.entries.push(e);return normalize(n)}
 function copyInto(current,e,selected=ids){need(D.check(current)&&Array.isArray(selected)&&selected.length&&new Set(selected).size===selected.length&&selected.every(id=>ids.includes(id)),"取り込み先不正");const n=D.load(current),b=entry(e).build;for(const id of selected)n.states[id]=clone(b.states[id]);return D.load(n)}
 async function fetchIndex(fetcher){const r=await fetcher("./shared-index.json",{cache:"no-store"});need(r.ok,"共有保管庫取得失敗 HTTP "+r.status);return normalize(await r.json())}
 return {empty,normalize,request,applyRequest,copyInto,fetchIndex,cleanBuild};
}
