/* Working drafts are isolated from registered asset libraries. */
(function(root){"use strict";
let opening;
function database(){
 if(!opening)opening=new Promise((resolve,reject)=>{const q=root.indexedDB.open("valdia-editor-working-drafts-v1",1);q.onupgradeneeded=()=>q.result.createObjectStore("drafts");q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error("一時保存庫を開けません"));q.onblocked=()=>reject(Error("一時保存庫が使用中です"))}).catch(e=>{opening=null;throw e});
 return opening;
}
async function read(key){const db=await database();return new Promise((resolve,reject)=>{const q=db.transaction("drafts","readonly").objectStore("drafts").get(key);q.onsuccess=()=>resolve(q.result||null);q.onerror=()=>reject(q.error)})}
async function write(key,record,expected){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction("drafts","readwrite"),s=tx.objectStore("drafts"),q=s.get(key);let conflict=false;q.onsuccess=()=>{if((q.result?.revision??null)!==expected){conflict=true;tx.abort();return}s.put(record,key)};tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(Error(conflict?"別画面で更新されました。復元してから編集してください。":tx.error?.message||"保存に失敗しました"))})}
function create({key,snapshot,restore,notice,reset,rootNode=document.querySelector("main")}){
 let ready=false,blocked=false,revision=null,serial=0,queue=Promise.resolve(),busy=false;
 const say=s=>notice(s),lock=v=>{if(rootNode)rootNode.inert=v};
 function save(){
  if(!ready||busy||blocked)return Promise.resolve(false);
  let data;try{data=structuredClone(snapshot())}catch(e){say("一時保存失敗："+e.message);return Promise.resolve(false)}
  const seq=++serial;say("一時保存中…");
  const task=queue.catch(()=>{}).then(async()=>{if(seq!==serial||blocked)return false;const next={version:1,revision:crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random(),savedAt:Date.now(),data};await write(key,next,revision);revision=next.revision;return true});
  queue=task;
  return task.then(ok=>{if(ok&&seq===serial)say("一時保存済み "+new Date().toLocaleTimeString("ja-JP"));return ok},e=>{blocked=true;say("保存失敗（元データ保護）："+e.message);return false});
 }
 async function start(){
  if(busy)return;busy=true;lock(true);try{await queue.catch(()=>{});const r=await read(key);if(r){if(r.version!==1)throw Error("対応しない保存形式");await restore(r.data);revision=r.revision;say("一時保存から復元しました")}else{revision=null;say("新規（自動保存ON）")}blocked=false;ready=true}
  catch(e){blocked=true;ready=true;say("復元失敗（元データ保護）："+e.message)}
  finally{busy=false;lock(false)}
 }
 function bind({saveButton,restoreButton,resetButton}){
  saveButton.onclick=()=>save();
  restoreButton.onclick=()=>{if(confirm("最後の一時保存を復元しますか？"))start()};
  resetButton.onclick=async()=>{if(!ready||busy||blocked)return;if(!confirm("現在の編集中データを初期化しますか？ 登録済み素材や他のエディタは変更しません。"))return;await reset();await save()};
 }
 return {start,save,bind};
}
root.ValdiaEditorDraft={create,readWorking:async key=>{const r=await read(key);if(r&&r.version!==1)throw Error('対応しない保存形式');return r?.data??null}};
})(globalThis);
