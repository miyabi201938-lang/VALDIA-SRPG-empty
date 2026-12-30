/* Local animation preview transport. Not a shared asset index or scene save. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ValdiaPreviewFramePack=api})(globalThis,function(){
'use strict';
const SCHEMA='valdia-battle-preview-frames',MAX=32,MAX_BYTES=16*1024*1024,MAX_PIXELS=16*1024*1024,poses=['idle','ready','move','attack','followup','critical','hit','evade','guard','defeat','recover','sheathe'];
const requireValue=(v,msg)=>{if(!v)throw Error(msg)};
function ordered(files){return Array.from(files).sort((a,b)=>a.name.localeCompare(b.name,'ja',{numeric:true,sensitivity:'base'}))}
// Optional cel timing for the direct studio link. Plain old uniform packs are unchanged.
function timing(meta,count){
 const t={};
 if(meta?.dismount===true)t.dismount=true;
 if(meta?.stowActor!==undefined||meta?.pose==='sheathe'){
   const actor=meta.stowActor??meta.character;
   requireValue(['mira','felix'].includes(actor)&&(!meta.character||meta.character===actor)&&
     (meta.pose==null||meta.pose==='sheathe')&&count>=2,'納刀にはミラかフェリックスの連番が必要です');
   t.stowActor=actor;
 }
 if(meta?.technique!==undefined){
   requireValue(['cleave','breaker','lunge','couch'].includes(meta.technique),'攻撃動作が不正です');
   t.technique=meta.technique;
 }
 if(meta?.figureScale!==undefined){
   requireValue(number(meta.figureScale,.5,2),'人物の表示倍率が範囲外です');
   t.figureScale=meta.figureScale;
 }
 // Old studio packs may repeat a cel to approximate its hold. Repeats
 // already use frameMs, but an unexpanded sheet can keep its exact times.
 const original=!meta?.order||(Array.isArray(meta.order)&&meta.order.length===count&&meta.order.every((n,i)=>n===i));
 if(meta?.durations!==undefined&&original){
   const d=meta.durations;
   requireValue(Array.isArray(d)&&d.length===count&&d.every(ms=>number(ms,40,3000,true)),'コマごとの表示時間が不正です');
   t.durations=[...d];
 }
 if(meta?.weaponAxes!==undefined){
   const axes=meta.weaponAxes;
   requireValue(Array.isArray(axes)&&axes.length===count&&axes.every(row=>
     Array.isArray(row)&&row.length===4&&row.every(x=>number(x,0,1))),'武器の座標が不正です');
   t.weaponAxes=axes.map(row=>[...row]);
 }
 if(meta?.arrowRelease!==undefined){
   const a=meta.arrowRelease;
   requireValue(Array.isArray(a)&&a.length===4&&a.every(x=>number(x,0,1))&&
     Math.hypot(a[2]-a[0],a[3]-a[1])>1e-5,'発射時の矢の座標が不正です');
   t.arrowRelease=[...a];
 }
 if(meta?.shieldEdges!==undefined){
   const edges=meta.shieldEdges;
   requireValue(Array.isArray(edges)&&edges.length===count&&edges.every(row=>
     Array.isArray(row)&&row.length===4&&row.every(x=>number(x,0,1))&&row[2]<=row[1]&&row[1]<=row[3]),
     '盾の接点が不正です');
   t.shieldEdges=edges.map(row=>[...row]);
 }
 if(meta?.impact!=null){
   requireValue(number(meta.impact,0,count-1,true),'命中コマが範囲外です');
   t.impact=meta.impact;
 }
 return t;
}
function track(frames,ms,meta){
 if(!frames?.length)return null;
 const times=meta?.durations??frames.map(()=>ms);
 const duration=times.reduce((sum,n)=>sum+n,0);
 const contact=meta?.impact==null?null:times.slice(0,meta.impact).reduce((sum,n)=>sum+n,0);
 return {duration,contact,...(meta?.technique?{technique:meta.technique,exposures:[...times]}:{}),
   ...(meta?.stowActor?{stowActor:meta.stowActor,exposures:[...times]}:{})};
}
function at(frames,pose,seconds,ms,meta){
 if(!frames?.length)return '';
 const loop=['idle','ready','move'].includes(pose);
 let time=Math.max(0,Number.isFinite(seconds)?seconds:0)*1000+1e-7;
 if(meta?.durations){
   if(loop)time%=track(frames,ms,meta).duration;
   for(let i=0;i<frames.length;i++){
     if(time<meta.durations[i])return frames[i];
     time-=meta.durations[i];
   }
   return frames.at(-1);
 }
 const i=Math.floor(time/ms);
 return frames[loop?i%frames.length:Math.min(i,frames.length-1)];
}
function number(v,min,max,integer=false){return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!integer||Number.isInteger(v))}
async function validate(files,decode){requireValue(files.length>=1&&files.length<=MAX,'PNGは1〜'+MAX+'枚');requireValue(files.reduce((s,f)=>s+f.size,0)<=MAX_BYTES,'PNG合計は16MB以内');let w=0,h=0;const names=new Set();for(const f of files){requireValue(typeof f.name==='string'&&/\.png$/i.test(f.name)&&!names.has(f.name),'PNG名の重複・形式を確認してください');names.add(f.name);const a=new Uint8Array(await f.slice(0,24).arrayBuffer());requireValue(a.length===24&&[137,80,78,71,13,10,26,10].every((v,i)=>a[i]===v)&&String.fromCharCode(...a.slice(12,16))==='IHDR','PNG形式が不正：'+f.name);const d=new DataView(a.buffer),x=d.getUint32(16),y=d.getUint32(20);requireValue(x>0&&y>0&&x<=4096&&y<=4096&&x*y*files.length<=MAX_PIXELS,'画像寸法または総画素数が上限を超えています');if(w)requireValue(w===x&&h===y,'全フレームを同じ寸法にしてください');else{w=x;h=y}const size=await decode(f);requireValue(size.width===x&&size.height===y,'PNGを正常に描画できません：'+f.name)}return {width:w,height:h}}
function metadata(p){requireValue(p?.schema===SCHEMA&&p.version===1&&poses.includes(p.pose),'対応外のフレームJSONです');requireValue(['left','right'].includes(p.facing)&&number(p.frameMs,40,3000,true)&&number(p.anchorX,0,1)&&number(p.anchorY,0,1),'向き・再生時間・足元設定が不正です');requireValue(Array.isArray(p.frames)&&p.frames.length>=1&&p.frames.length<=MAX,'フレーム数が不正です');return {pose:p.pose,facing:p.facing,frameMs:p.frameMs,anchorX:p.anchorX,anchorY:p.anchorY,...timing(p,p.frames.length)}}
async function readPack(raw,decode,makeFile=(bytes,name)=>new File([bytes],name,{type:'image/png'})){const meta=metadata(raw);let total=0;const files=raw.frames.map(f=>{requireValue(typeof f?.name==='string'&&typeof f.pngBase64==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(f.pngBase64)&&f.pngBase64.length%4===0,'PNGデータが不正です');total+=f.pngBase64.length;requireValue(total<=Math.ceil(MAX_BYTES/3)*4+MAX*4,'画像データが上限を超えています');const bin=atob(f.pngBase64);return makeFile(Uint8Array.from(bin,c=>c.charCodeAt(0)),f.name)});return {...meta,...await validate(files,decode),files}}
return {SCHEMA,MAX,MAX_PIXELS,MAX_BYTES,poses,ordered,at,validate,metadata,readPack,timing,track};
});

