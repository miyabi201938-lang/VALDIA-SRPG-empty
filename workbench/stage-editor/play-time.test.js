const assert=require("node:assert/strict"),P=require("./play-time.js");
let now=0,fail=false,errors=[];const store={storageKey:"slot1",data:{revision:0,playTimeMs:0,playTimeExact:true},read(){return {...this.data}},addPlayTime(ms,expected){assert.equal(expected,JSON.stringify(this.data));if(fail)throw Error("quota");this.data.playTimeMs+=ms;return this.read()}};
const p=P.create({now:()=>now,onError:e=>errors.push(e)});p.bind(store,store.read());now=5000;p.flush();assert.equal(store.data.playTimeMs,0);
p.setActive(true);now=15000;assert.equal(p.flush(),true);assert.equal(store.data.playTimeMs,10000);p.setActive(false);now=25000;p.flush();assert.equal(store.data.playTimeMs,10000);
p.setActive(true);now=30000;assert.equal(p.view(store.read()).playTimeMs,15000);fail=true;assert.equal(p.flush(),false);assert.equal(store.data.playTimeMs,10000);fail=false;assert.equal(p.flush(),true);assert.equal(store.data.playTimeMs,15000);
now=80000;p.flush();assert.equal(store.data.playTimeMs,15000); // large unobserved gap excluded
store.data.revision++;p.adopt(store,store.read());now=81000;p.flush();assert.equal(store.data.playTimeMs,16000);
store.data.revision++;now=82000;assert.equal(p.flush(),false);assert.equal(p.isConflict(),true);assert.equal(store.data.playTimeMs,16000);assert.ok(errors.length>=2);
p.detach();const other={...store,storageKey:"slot2",data:{revision:0,playTimeMs:0,playTimeExact:true}};p.bind(other,other.read());p.setActive(true);now=83000;p.flush();assert.equal(other.data.playTimeMs,1000);assert.equal(store.data.playTimeMs,16000);
assert.equal(P.format({playTimeMs:3723000,playTimeExact:true}),"1時間02分03秒");assert.match(P.format({playTimeMs:0,playTimeExact:false}),/旧保存/);console.log("play time PASS: inactive, foreground, suspend, checkpoint retry, gap, revision, conflict, slot isolation, format");
