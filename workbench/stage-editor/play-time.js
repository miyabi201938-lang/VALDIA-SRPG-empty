// Foreground play-time clock. Persistence is provided by the existing campaign store.
(function(root){"use strict";
function create({now=()=>performance.now(),maxGap=30000,onError=()=>{}}={}){
 let target=null,expected=null,last=null,pending=0,active=false,conflict=false;
 function sample(){const n=Math.floor(now());if(last!==null&&active){const d=Math.floor(n-last);if(d>=0&&d<=maxGap)pending+=d}last=n}
 function setActive(v){sample();active=!!v&&!!target&&!conflict;last=Math.floor(now())}
 function bind(store,saved){sample();if(target&&target.storageKey===store.storageKey){if(!conflict&&expected!==JSON.stringify(saved))throw Error("プレイ時間保存元が変更されました");target=store;return}
  target=store;expected=JSON.stringify(saved);pending=0;last=Math.floor(now());active=false;conflict=false}
 function adopt(store,saved){if(!target||target.storageKey!==store.storageKey||conflict)return;sample();target=store;expected=JSON.stringify(saved)}
 function flush(){sample();if(!target||conflict||!pending)return !conflict;try{
  const current=target.read();if(JSON.stringify(current)!==expected){conflict=true;active=false;onError("別の操作で保存が変更されたため、プレイ時間の記録を停止しました。");return false}
  const next=target.addPlayTime(pending,expected);expected=JSON.stringify(next);pending=0;return true
 }catch(e){onError("プレイ時間を保存できません："+e.message);return false}}
 function detach(){sample();target=null;expected=null;pending=0;active=false;conflict=false;last=null}
 function view(record){sample();return {...record,playTimeMs:record.playTimeMs+(conflict?0:pending)}}
 return {bind,adopt,setActive,flush,detach,view,isBound:()=>!!target,isConflict:()=>conflict}
}
function format(record){const ms=record.playTimeMs??0,sec=Math.floor(ms/1000),h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h+"時間"+String(m).padStart(2,"0")+"分"+String(s).padStart(2,"0")+"秒"+(record.playTimeExact?"":"以上（旧保存の記録不足）")}
const api={create,format};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaPlayTime=api
})(typeof globalThis!=="undefined"?globalThis:this);
