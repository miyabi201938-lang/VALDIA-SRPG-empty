const fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"integration-preview.js"),"utf8"),a=src.indexOf("async function loadDefaultStoryRoute(){"),b=src.indexOf("async function openStoryChapter(",a);assert.ok(a>=0&&b>a);
const load=new Function("fetch","selectStoryRoute","canImportAuthored","blocked","reply",`let loading=false,storySession=null,game={snapshot:()=>({})};const label={textContent:""};let draws=0;const $=()=>label,draw=()=>draws++;${src.slice(a,b)};return async()=>{await loadDefaultStoryRoute();return {loading,draws,label:label.textContent}}`);
async function run(){
 const seen=[],route={id:"example",designVersion:"initial-five-v3",stageIds:["one"],stageFiles:{one:"stages/example/stage.json"}};
 const fetcher=r=>async(u,o)=>{assert.equal(u,"../../stages/story-manifest.json");assert.equal(o.cache,"no-store");return r};
 const valid=await load(fetcher({ok:true,status:200,text:async()=>JSON.stringify(route)}),async d=>seen.push(d),()=>true)();assert.deepEqual(seen,[route]);assert.equal(valid.loading,false);assert.equal(valid.draws,1);
 const missing=await load(fetcher({ok:false,status:404}),async()=>{throw Error("unexpected")},()=>true)();assert.match(missing.label,/未登録/);assert.equal(missing.loading,false);
 const corrupt=await load(fetcher({ok:true,status:200,text:async()=>"{bad"}),async()=>{},()=>true)();assert.match(corrupt.label,/手動読込可能/);assert.equal(corrupt.loading,false);
 const wrong=await load(fetcher({ok:true,status:200,text:async()=>JSON.stringify(route)}),async()=>{throw Error("制作版不一致")},()=>true)();assert.match(wrong.label,/制作版不一致/);
 const blocked=await load(async()=>{throw Error("should not fetch")},async()=>{},()=>false)();assert.equal(blocked.draws,0);
 console.log("story manifest startup PASS: valid, missing, malformed, rejected, busy");
}
run().catch(e=>{console.error(e);process.exitCode=1});
