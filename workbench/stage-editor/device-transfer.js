// Device migration: reuse story save validation; only explicit game preference keys.
(function(root){"use strict";
const S=typeof module!=="undefined"&&module.exports?require("./campaign-save.js"):root.ValdiaCampaignTrial;
const slots=["1","2","3","4","5"],schema="valdia-device-transfer",maxSize=10000000;
const defaults=Object.freeze({valdia_audio_bgm_enabled_v1:"1",valdia_audio_se_enabled_v1:"1",valdia_audio_bgm_volume_v1:"1",valdia_audio_se_volume_v1:"1",valdia_audio_respect_silent_v1:"1",valdia_audio_master_mute_v1:"0",valdia_option_hex_v1:"1",valdia_option_map_animation_v1:"1",valdia_option_battle_animation_v1:"1"});
const keys=Object.keys(defaults),battleKey="valdia_option_battle_animation_v1",need=(v,m)=>{if(!v)throw Error(m)},own=(o,k)=>Object.hasOwn(o,k);
function validOption(k,v){return typeof v==="string"&&(k===battleKey?["0","1","2","4"].includes(v):k.includes("_volume_")?/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(v):v==="0"||v==="1")}
function create({storage,bridge,story}){
 const route=S.validateStory(story),slotKey=n=>S.storyKey+":"+n,allKeys=[...slots.map(slotKey),...keys];
 const store=(n,target=storage)=>S.create({bridge,storage:target,slot:n,story:route});
 function snapshot(){return Object.fromEntries(allKeys.map(k=>[k,storage.getItem(k)]))}
 function pack(){const saved={};for(const n of slots){const s=store(n).managementSnapshot();need(!s.occupied||s.valid,"スロット"+n+"が読込不可。先に個別バックアップしてください");saved[n]=s.raw===null?null:JSON.parse(s.raw)}
 const options=Object.fromEntries(keys.map(k=>{const v=storage.getItem(k);return [k,validOption(k,v)?v:defaults[k]]}));const json=JSON.stringify({schema,version:1,storyId:route.id,designVersion:route.designVersion,slots:saved,options});need(json.length<=maxSize,"移行ファイルが大きすぎます");return json}
 function parse(json){need(typeof json==="string"&&json.length>0&&json.length<=maxSize,"移行ファイルのサイズ不正");const d=JSON.parse(json);need(d?.schema===schema&&d.version===1&&d.storyId===route.id&&d.designVersion===route.designVersion,"移行ファイル・物語・制作版不一致");need(d.slots&&typeof d.slots==="object"&&!Array.isArray(d.slots)&&Object.keys(d.slots).length===5&&slots.every(n=>own(d.slots,n)),"5枠の形式不正");need(d.options&&typeof d.options==="object"&&!Array.isArray(d.options)&&Object.keys(d.options).every(k=>keys.includes(k))&&keys.every(k=>k===battleKey&&!own(d.options,k)||own(d.options,k)&&validOption(k,d.options[k])),"オプション形式不正");for(const n of slots)if(d.slots[n]!==null)store(n).previewImport(JSON.stringify(d.slots[n]));return d}
 function plan(json,{overwrite=false,includeOptions=true}={}){
 const d=parse(json),before=snapshot(),staged=new Map(Object.entries(before)),shadow={getItem:k=>staged.get(k)??null,setItem:(k,v)=>staged.set(k,v),removeItem:k=>staged.set(k,null)};
 const rows=[];for(const n of slots){const key=slotKey(n),incoming=d.slots[n],prior=store(n,shadow).managementSnapshot();let action="keep";
 if(incoming!==null){if(prior.occupied&&!prior.valid)action="unreadable";else if(prior.occupied&&!overwrite)action="conflict";else{store(n,shadow).restoreSlot(JSON.stringify(incoming),before[key]);action=prior.occupied?"replace":"restore"}}
 rows.push({slot:n,action,completed:incoming?.completed.length??null});}
 if(includeOptions)for(const k of keys)if(own(d.options,k))staged.set(k,d.options[k]);
 const changes=allKeys.filter(k=>staged.get(k)!==before[k]).map(k=>({key:k,old:before[k],next:staged.get(k)}));
 return {rows,includeOptions,options:includeOptions?d.options:null,changes,before}
 }
 function apply(json,settings,expected){
 const p=plan(json,settings);need(expected&&JSON.stringify(p.before)===JSON.stringify(expected),"確認後に保存または設定が変更されました");
 const done=[];try{for(const c of p.changes){need(storage.getItem(c.key)===c.old,"移行中に保存が変更されました");storage.setItem(c.key,c.next);done.push(c)}}catch(e){let failed=false;for(const c of done.reverse())try{if(storage.getItem(c.key)!==c.next){failed=true;continue}if(c.old===null)storage.removeItem(c.key);else storage.setItem(c.key,c.old)}catch(_){failed=true}throw Error(failed?"移行失敗・一部復旧できません。バックアップを確認してください":"移行失敗・変更を取り消しました："+e.message)}
 return {rows:p.rows,options:p.options}
 }
 return {pack,plan,apply}
}
const api={create,defaults,maxSize};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ValdiaDeviceTransfer=api
})(typeof globalThis!=="undefined"?globalThis:this);
