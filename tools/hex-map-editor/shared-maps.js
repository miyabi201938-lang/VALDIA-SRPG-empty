(function(root){
"use strict";
const PATH="maps/battlefields/",CATALOG=PATH+"catalog.json",validId=id=>typeof id==="string"&&/^map-[a-z0-9-]{1,90}$/.test(id),copy=v=>JSON.parse(JSON.stringify(v));
function catalog(data){
 if(!data||data.format!=="valdia-shared-maps"||data.version!==1||!Array.isArray(data.maps))throw Error("共有マップ一覧の形式が違う");
 const ids=new Set();for(const m of data.maps){if(!validId(m.id)||ids.has(m.id)||typeof m.name!=="string"||!m.name.trim()||typeof m.revision!=="string"||!m.revision||m.path!==PATH+m.id+".json")throw Error("共有マップ情報が不正");ids.add(m.id)}return copy(data);
}
function mapIds(map){if(!map||map.format!=="valdia-hex-map"||!Number.isInteger(map.cols)||!Number.isInteger(map.rows)||map.cols<1||map.rows<1||map.cols>80||map.rows>80||!map.cells||Array.isArray(map.cells)||typeof map.cells!=="object"||!Array.isArray(map.objects))throw Error("マップ形式が違う");
 const ids=new Set();for(const id of [...Object.values(map.cells),...map.objects.map(o=>o?.id)]){if(typeof id!=="string"||!id)throw Error("配置素材IDが不正");ids.add(id)}return [...ids];
}
function dependencies(map,local,index,groupFor=()=>[]){
 const l=new Map(local.map(t=>[t.id,t])),r=new Map([...index.tiles,...(index.archivedTiles||[])].map(t=>[t.id,t])),required=new Set(),pending=new Map(),errors=new Set();
 function visit(id){if(required.has(id))return;required.add(id);const a=l.get(id),b=r.get(id),t=b||a;
  if(!t){errors.add("素材が見つからない："+id);return}
  if(b){if(a&&(!a.remoteRegistered||a.remoteImage!==b.image||a.terrainEffectEdited))errors.add("端末版と共有版の競合・未共有地形設定："+id);}
  else if(!a||a.archived||a.remoteRegistered||a.purged||(index.purgedIds||[]).includes(id))errors.add("共有できない素材："+id);
  else{pending.set(id,a);if(a.connection){const group=groupFor(local,a);if(group.length!==3)errors.add("道路・河川の3形状セットが不足："+id);else for(const g of group)visit(g.id)}}
  for(const p of t.compositeParts||[])visit(p.id);
 }
 for(const id of mapIds(map))visit(id);
 return {required:[...required],pending:[...pending.values()],errors:[...errors]};
}
function save(c,map,id,revision,expected=null){
 const next=catalog(c);mapIds(map);if(!validId(id)||typeof revision!=="string"||!revision||typeof map.name!=="string"||!map.name.trim())throw Error("マップ名・識別子が不正");
 const old=next.maps.find(m=>m.id===id);if(old?(expected!==old.revision):expected!==null)throw Error("別端末で更新されたよ。最新の共有版を確認してね");
 if(next.maps.some(m=>m.id!==id&&m.name===map.name))throw Error("同じ名前の共有マップがあるよ。共有版を読み込んで更新するか、別名にしてね");
 const record={id,name:map.name,path:PATH+id+".json",revision,updatedAt:new Date().toISOString(),cols:map.cols,rows:map.rows};
 next.maps=next.maps.filter(m=>m.id!==id);next.maps.push(record);return {catalog:next,record,map:copy(map)};
}
// Portable, credential-free request. A trusted importer re-plans against latest main.
function request(shared,expected,assetRequest,head){
 if(!/^[a-f0-9]{40}$/.test(head)||!validId(shared.record.id))throw Error("共有依頼情報が不正");
 return {format:"valdia-shared-map-request",version:1,requestedAt:new Date().toISOString(),baseHead:head,id:shared.record.id,expectedRevision:expected??null,revision:shared.record.revision,map:copy(shared.map),assets:assetRequest?copy(assetRequest):null};
}
function requestPlan(req,c,index,batch,storage){
 if(!req||req.format!=="valdia-shared-map-request"||req.version!==1||!validId(req.id)||! /^[a-f0-9]{40}$/.test(req.baseHead||"")||typeof req.revision!=="string"||! /^[a-z0-9-]{1,100}$/.test(req.revision)||!(req.expectedRevision===null||typeof req.expectedRevision==="string"))throw Error("共有マップ依頼の形式が違う");
 const shared=save(c,req.map,req.id,req.revision,req.expectedRevision);
 const a=req.assets;if(a&&(a.action!=="save"||a.nonce!==req.revision))throw Error("素材登録依頼が不正");
 const plan=a?batch.plan(index,a,storage):{index:copy(index),files:[],records:[]};
 const deps=dependencies(shared.map,[],plan.index);if(deps.errors.length||deps.pending.length)throw Error("不足素材："+deps.errors.join("、"));
 if(a){const expected=new Set(deps.required);for(const item of a.items){const t=item.tile;if(!expected.has(t.id)&&!t.connection)throw Error("未使用素材の混入："+t.id)}}
 return {shared,plan};
}
const api={PATH,CATALOG,catalog,mapIds,dependencies,save,request,requestPlan};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaSharedMaps=api;
})(typeof globalThis!=="undefined"?globalThis:this);
