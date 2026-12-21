/* Keep image generations and scene metadata paired during autosave/reload. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaDraftConsistency=api})(globalThis,function(){
"use strict";
const version=r=>r?.assetVersion||"none";
const complete=r=>!!r?.scene&&(version(r)==="none"||!!r.images);
function select(meta,stored){
 if(complete(stored)){
  if(meta?.scene&&meta.savedAt>=stored.savedAt){
   if(version(meta)===version(stored))return {record:{...meta,images:stored.images??null},recovered:false,missing:false};
   // Legacy writer may have published a new generation before IndexedDB commits.
   return {record:stored,recovered:true,missing:false};
  }
  return {record:stored,recovered:false,missing:false};
 }
 const record=meta?.scene?{...meta,images:null}:stored?.scene?stored:null;
 return {record,recovered:false,missing:!!record&&!complete(record)};
}
function metadata(record){const {images,...meta}=record;return meta}
function metadataOnly(record,committedVersion,pending){return !pending&&version(record)===committedVersion}
function imageCount(images){return Object.values(images?.poses||{}).reduce((n,p)=>n+Object.values(p||{}).reduce((m,frames)=>m+(Array.isArray(frames)?frames.length:0),0),0)}
return {version,complete,select,metadata,metadataOnly,imageCount}
});
