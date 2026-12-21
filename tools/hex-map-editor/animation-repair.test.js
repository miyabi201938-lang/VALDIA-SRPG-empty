const assert=require("node:assert/strict"),R=require("./animation-repair.js"),fs=require("node:fs");
const original={id:"obj-tree-stable",name:"valdia-campfire-v2-f1",kind:"object",type:"tree",dataUrl:"data:image/png;base64,iVBORw0KGgo=",width:736,height:600,terrainEffectId:"forest",defaultOffsetY:7,animationMode:"random"};
const map={objects:[{id:original.id,c:1,r:2,scale:80,rotation:60,flip:true},{id:original.id,c:4,r:5,offsetX:12}],cells:{}};const before=JSON.stringify(map),old=JSON.stringify(original);
const anim={frame2DataUrl:"data:image/png;base64,AAAA"};
assert.ok(R.eligible(original));const next=R.plan(original,{name:"樹木",animation:anim,seconds:.5});
assert.equal(next.id,original.id);assert.equal(next.name,"樹木");assert.equal(next.animation.frameMs,500);assert.equal(next.animation.frame2DataUrl,anim.frame2DataUrl);
assert.deepEqual({...next,name:original.name,animation:undefined},{...original,animation:undefined});
assert.equal(JSON.stringify(map),before);assert.equal(JSON.stringify(original),old);
const renamed=R.plan(next,{name:"大樹"});assert.deepEqual(renamed.animation,next.animation);
for(const patch of [{remoteRegistered:true},{archived:true},{purged:true},{connection:{}},{compositeParts:[{}]},{destruction:{}},{type:"bridge"},{lightEffect:"firefly"}]){assert.equal(R.eligible({...original,...patch}),false);assert.throws(()=>R.plan({...original,...patch},{name:"修復",animation:anim,seconds:.8}),/未登録/)}
assert.throws(()=>R.plan(original,{name:"木",animation:{frame2DataUrl:"data:text/plain;base64,AA=="},seconds:.8}),/PNG/);
assert.throws(()=>R.plan(original,{name:"木",animation:anim,seconds:6}),/表示時間/);
let current=structuredClone(original);let writes=0;
const fake={transaction(){const tx={objectStore(){return {get(){const q={result:structuredClone(current)};queueMicrotask(()=>q.onsuccess());return q},put(v){current=structuredClone(v);writes++;queueMicrotask(()=>tx.oncomplete())}}},abort(){queueMicrotask(()=>tx.onabort())}};return tx}};
(async()=>{await R.commit(fake,"tiles",original,next);assert.equal(writes,1);assert.equal(current.id,original.id);assert.equal(current.name,"樹木");await assert.rejects(R.commit(fake,"tiles",original,next),/別画面/);assert.equal(writes,1);
const html=fs.readFileSync(__dirname+"/index.html","utf8");for(const id of ["repairAnimation","animationRepairDialog","animationRepairFile","animationRepairSave"])assert.match(html,new RegExp('id="'+id+'"'));assert.match(html,/ValdiaAnimationRepair\.commit\(db,STORE,original,next\)/);assert.match(html,/await readSecondFrame\(f,original\.kind\|\|"ground",\[first\.naturalWidth,first\.naturalHeight\],seconds\)/);console.log("animation repair regression PASS")})().catch(e=>{console.error(e);process.exitCode=1});
