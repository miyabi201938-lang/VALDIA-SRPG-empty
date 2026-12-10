// 作業中・未採用・公開機能から未接続
export function storageManager(D,store,key="valdia-character-build-draft-v2"){
 const previous=key+"-previous",quarantine=key+"-damaged";
 let baseline=null,readable=false,invalid=false,recovery=false;
 function decode(raw){return D.load(JSON.parse(raw))}
 function start(){try{baseline=store.getItem(key);readable=true;if(baseline===null)return {data:D.fresh(),error:""};try{return {data:decode(baseline),error:""}}catch(e){invalid=true;return {data:D.fresh(),error:"保存データが不正。元の保存は保持。復元または有効なv2 JSON読込が必要。"}}}catch(e){readable=false;return {data:D.fresh(),error:"端末保存の読み出し失敗。再読み込みが必要。"}}}
 function currentRaw(){return store.getItem(key)}
 function previousData(){const raw=store.getItem(previous);if(raw===null)throw Error("前回保存がないよ");return decode(raw)}
 function allowRecovery(data){D.load(data);if(!readable)throw Error("保存領域を読み直してね");recovery=true}
 function save(data){if(!readable)throw Error("保存領域を読み直してね");if(invalid&&!recovery)throw Error("破損した保存の上書きは禁止");const raw=JSON.stringify(D.load(data));if(currentRaw()!==baseline)throw Error("別の画面で保存が変更されたよ。JSONに退避してページを再読み込みしてね");if(raw===baseline)return false;
  if(baseline!==null){if(invalid){const existing=store.getItem(quarantine);if(existing!==null&&existing!==baseline)throw Error("既存の破損控えがあるため上書き不可。JSONに退避してね");store.setItem(quarantine,baseline)}else store.setItem(previous,baseline)}
  store.setItem(key,raw);baseline=raw;invalid=false;recovery=false;return true;
 }
 function rawCopy(){return store.getItem(quarantine)??(invalid?baseline:null)}
 function dirty(data){return baseline!==JSON.stringify(data)}
 return {start,save,previousData,allowRecovery,rawCopy,dirty};
}
