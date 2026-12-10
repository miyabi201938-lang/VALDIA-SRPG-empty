// 作業中／未採用。リポジトリの読み取り専用監査。ファイルの削除・更新はしない。
(function(root){"use strict";
function scan(index,entries){
 if(index?.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles)||!Array.isArray(index.archivedTiles||[]))throw Error("共有一覧が不正");
 const records=(index.archivedTiles||[]).map(t=>({id:t.id,name:t.name||t.id,hits:[],paths:[t.image,t.animation?.frame2Image].filter(Boolean)}));
 const skipped=[];
 for(const entry of entries){
  if(typeof entry.path!=="string"||typeof entry.content!=="string"){skipped.push(entry.path||"不明");continue}
  for(const record of records){
   const tokens=[record.id,...record.paths,...record.paths.map(p=>typeof p==="string"?p.split("/").pop():"")].filter(v=>typeof v==="string"&&v.length);
   if(tokens.some(t=>entry.content.includes(t)))record.hits.push(entry.path);
  }
 }
 return {records,skipped,canDelete:false};
}
const api={scan};if(typeof module==="object"&&module.exports)module.exports=api;
if(typeof require==="function"&&typeof module==="object"&&require.main===module){
 const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process");
 const rootDir=cp.execFileSync("git",["rev-parse","--show-toplevel"],{encoding:"utf8"}).trim();
 const indexPath="maps/terrain/masters/library-index.json",index=JSON.parse(fs.readFileSync(path.join(rootDir,indexPath),"utf8"));
 const head=cp.execFileSync("git",["rev-parse","HEAD"],{cwd:rootDir,encoding:"utf8"}).trim();
 const tracked=cp.execFileSync("git",["ls-files","-z"],{cwd:rootDir,maxBuffer:16*1024*1024}).toString().split("\0").filter(Boolean);
 const entries=[],unreadable=[],binary=[];
 // Do not treat the archived record itself as a reference; other index records are checked by the archive-audit model.
 for(const p of tracked){
  if(p===indexPath)continue;
  try{const full=path.join(rootDir,p),stat=fs.lstatSync(full);if(!stat.isFile()||stat.size>32*1024*1024){unreadable.push(p);continue}const b=fs.readFileSync(full);if(b.includes(0)){binary.push(p);continue}entries.push({path:p,content:b.toString("utf8")})}catch(e){unreadable.push(p)}
 }
 const result=scan(index,entries);
 console.log(JSON.stringify({head,tracked:tracked.length,scanned:entries.length,unreadable,binary,...result,scope:"現在のチェックアウトの追跡テキストのみ。バイナリ・未追跡・別端末・外部保存・動的参照は未確認。完全削除を許可しない。"},null,2));
}
})(typeof globalThis!=="undefined"?globalThis:this);
