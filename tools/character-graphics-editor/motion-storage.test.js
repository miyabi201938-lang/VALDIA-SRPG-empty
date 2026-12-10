/* node tools/character-graphics-editor/motion-storage.test.js */
"use strict";
const M=require("./motion-model.js"),S=require("./motion-storage.js");
const fs=require("node:fs"),path=require("node:path");
let count=0,seq=0;const uid=()=>("test-"+(++seq)),ok=(b,l)=>{if(!b)throw Error("FAIL "+l);count++},eq=(a,b,l)=>ok(JSON.stringify(a)===JSON.stringify(b),l),reject=(f,l)=>{let hit=false;try{f()}catch{hit=true}ok(hit,l)};
async function test(){
const actual=JSON.parse(fs.readFileSync(path.join(__dirname,"../../assets/character-library/index.json"),"utf8")),actualM=JSON.parse(fs.readFileSync(path.join(__dirname,"../../assets/character-library/motion-index.json"),"utf8"));
ok(S.normalize(actualM).entries.length>=0,"actual motion index schema");ok(S.imageIndex(actual) instanceof Map,"actual image index schema");
const image=(id,extra={})=>({id,character:"mira",category:"battle",path:"characters/mira/battle/"+id+".png",width:1024,height:1024,hasAlpha:true,...extra});
const images={schema:"valdia-github-character-library",version:1,mode:"read-only",assets:[image("a"),image("b"),image("other",{character:"gina"}),image("wrong",{width:512}),image("opaque",{hasAlpha:false}),image("unknown",{hasAlpha:undefined}),image("reference",{category:"reference"}),image("ref2",{status:"参考画像"}),image("bad",{path:"characters/../bad.png"}),image("bad2",{path:"characters/mira/%2e%2e/bad.png"})]};
const index=S.imageIndex(images);eq([...index.keys()],["a","b","other","wrong","opaque","unknown"],"filter reference and unsafe paths");
reject(()=>S.imageIndex({...images,assets:[image("a"),image("a")]}),"duplicate asset ID");
const m=M.blank("mira","sword","attack",uid);m.frames=[{...M.frame(uid),ms:120},{...M.frame(uid),ms:200}];m.impactFrameId=m.frames[1].id;
const original=JSON.stringify(m),empty=S.empty();const draft=S.buildRequest(m,"draft",index,empty);
eq(draft.entry.status,"draft","allow placeholder draft");eq(JSON.stringify(m),original,"request doesn't change source");
reject(()=>S.buildRequest(m,"ready",index,empty),"pending not ready");
const r=S.applyRequest(empty,draft,index);eq(r.entries.length,1,"add request");eq(empty.entries.length,0,"source index unchanged");
reject(()=>S.applyRequest(r,draft,index),"duplicate no overwrite");reject(()=>S.buildRequest(m,"draft",index,r),"duplicate request blocked");
const ready=JSON.parse(JSON.stringify(m));ready.id=uid();ready.frames.forEach((f,i)=>{f.source="github";f.assetId=i?"b":"a"});
ok(S.inspect(ready,index).ready,"ready metadata");eq(S.inspect(ready,index).refs.length,2,"resolve two IDs");
const req=S.buildRequest(ready,"ready",index,r),both=S.applyRequest(r,req,index);
eq(S.asLibrary(both,index).motions.map(x=>x.id),[ready.id],"ready default only");eq(S.asLibrary(both,index,true).motions.length,2,"include drafts explicitly");
eq(M.impactTime(S.asLibrary(both,index).motions[0]),120,"marker survives shared format");
const copy=S.copyForEdit(both.entries[1],uid);ok(copy.id!==ready.id,"copy new ID");eq(copy.frames,ready.frames,"copy keeps frame data");
for(const assetId of ["wrong","opaque","unknown","other","missing"]){const bad=JSON.parse(JSON.stringify(ready));bad.frames[0].assetId=assetId;ok(!S.inspect(bad,index).ready,"reject readiness "+assetId);reject(()=>S.buildRequest(bad,"ready",index,empty),"block ready "+assetId)}
const local=JSON.parse(JSON.stringify(m));local.frames[0].source="local";local.frames[0].assetId="a";reject(()=>S.buildRequest(local,"draft",index,empty),"local ID not portable");
const unknown=JSON.parse(JSON.stringify(ready));unknown.frames[0].assetId="missing";reject(()=>S.buildRequest(unknown,"draft",index,empty),"unknown GitHub ID not portable");
const calls=[];const catalog=await S.fetchCatalog(async (u,o)=>{calls.push([u,o]);return {ok:true,json:async()=>u.endsWith("motion-index.json")?both:images}});
eq(calls.length,2,"only two metadata requests");ok(calls.every(x=>x[1].cache==="no-store"),"fresh index read");eq(catalog.shared.entries.length,2,"catalog loaded");
let fetchFailed=false;try{await S.fetchCatalog(async()=>({ok:false,status:404}))}catch{fetchFailed=true}ok(fetchFailed,"failed fetch");
let loads=0;const loader=S.createLoader(index,async u=>{loads++;return u},1);
eq(loads,0,"no eager image fetch");eq(await loader.get(m,m.frames[0]),null,"pending no fetch");
const [a,b]=await Promise.all([loader.get(ready,ready.frames[0]),loader.get(ready,ready.frames[0])]);eq(a,b,"concurrent same asset");eq(loads,1,"dedup fetch");
await loader.get(ready,ready.frames[1]);eq(loader.size(),1,"bounded cache");await loader.get(ready,ready.frames[0]);eq(loads,3,"eviction refetch");
loader.clear();eq(loader.size(),0,"clear cache");
let tries=0;const retry=S.createLoader(index,async()=>{if(++tries===1)throw Error("failed");return "ok"});let failed=false;try{await retry.get(ready,ready.frames[0])}catch{failed=true}ok(failed,"failed image");eq(await retry.get(ready,ready.frames[0]),"ok","retry failure");eq(tries,2,"failure not cached");
ok(!JSON.stringify(req).includes("data:image"),"no embedded bytes");
console.log("Motion storage: "+count+" assertions passed");
}
test().catch(e=>{console.error(e);process.exitCode=1});