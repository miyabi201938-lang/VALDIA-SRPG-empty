/* Repair one ordinary, unregistered master without changing its ID or placements. */
(function(root){"use strict";
const need=(v,m)=>{if(!v)throw Error(m)};
function eligible(t){return !!t&&typeof t.id==="string"&&!!t.id&&!t.remoteRegistered&&!t.archived&&!t.purged&&!t.connection&&!t.compositeParts?.length&&!t.destruction&&t.type!=="bridge"&&t.lightEffect!=="firefly"&&!!(t.dataUrl||t.src)&&["ground","decal","object"].includes(t.kind||"ground")}
function plan(original,{name,animation,seconds}){
 need(eligible(original),"端末の未登録・通常素材だけ修復できます");
 name=String(name??original.name??"").trim();need(name&&name.length<=160,"表示名は1〜160文字にしてください");
 const next={...original,name};
 if(animation){
  need(typeof animation.frame2DataUrl==="string"&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(animation.frame2DataUrl),"2枚目のPNGが不正です");
  need(Number.isFinite(seconds)&&seconds>=.2&&seconds<=5,"表示時間は0.2〜5秒です");
  next.animation={frameMs:Math.round(seconds*1000),frame2DataUrl:animation.frame2DataUrl};
 }
 return next
}
function commit(db,store,original,next){
 need(eligible(original)&&eligible(next)&&next.id===original.id,"素材IDまたは編集条件が変わりました");
 return new Promise((resolve,reject)=>{const tx=db.transaction(store,"readwrite"),s=tx.objectStore(store),q=s.get(original.id);let reason=null;
  q.onsuccess=()=>{if(JSON.stringify(q.result)!==JSON.stringify(original)){reason=Error("別画面で素材が変更されました。開き直してください");tx.abort();return}s.put(next)};
  tx.oncomplete=()=>resolve(next);tx.onabort=tx.onerror=()=>reject(reason||tx.error||Error("素材を保存できません"))
 })
}
const api={eligible,plan,commit};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaAnimationRepair=api;
})(globalThis);
