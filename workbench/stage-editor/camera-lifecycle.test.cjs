// Stress the exact camera scheduler, pan and touch-ownership policies used
// by integration-preview. Browser-host/native sheet gestures are not simulable.
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),V=require("./integration-map-view.js");
let seq=0,live=new Map(),discarded=[],x=0,y=0,updates=0,peak=0;
const queue=V.createCameraScheduler({
 request:cb=>{const id=++seq;live.set(id,cb);peak=Math.max(peak,live.size);return id},
 cancel:id=>{if(live.has(id))discarded.push(live.get(id));live.delete(id)},
 apply:(dx,dy)=>{x+=dx;y+=dy},update:()=>{updates++}
});
const frame=()=>{const pending=[...live.values()];live.clear();for(const fn of pending)fn()};
for(let i=0;i<1000;i++){queue.enqueue(2,-3);queue.schedule()}
assert.equal(live.size,1);assert.equal(queue.stats().pending,1);assert.equal(queue.stats().dx,2000);frame();
assert.deepEqual([x,y,updates],[2000,-3000,1]);assert.equal(queue.stats().pending,0);
for(let i=0;i<100;i++){queue.enqueue(10,20);queue.clear();assert.equal(queue.stats().pending,0);assert.equal(queue.stats().dx,0)}
// A late browser callback after cancellation must be inert, even if a new
// gesture has already scheduled a different frame.
queue.enqueue(11,12);for(const late of discarded.splice(0))late();assert.equal(live.size,1);assert.deepEqual([x,y],[2000,-3000]);
queue.flush();assert.equal(live.size,0);assert.deepEqual([x,y],[2011,-2988]);frame();assert.equal(updates,2);
for(let i=0;i<500;i++){queue.enqueue(1,1);frame();queue.enqueue(-1,-1);queue.flush()}
assert.equal(peak,1);assert.equal(queue.stats().pending,0);assert.deepEqual([x,y],[2011,-2988]);
const f=V.createTouchFence(),touch=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
assert.equal(f.move([touch(1,0,100)]),false,"unowned page swipe untouched");
f.start([touch(1,30,30)]);assert.equal(f.move([touch(1,31,34)]),false,"short tap jitter preserved");
assert.equal(f.move([touch(1,30,45)]),true,"downward deliberate board swipe fenced");
assert.equal(f.move([touch(1,30,31)]),true,"gesture remains fenced even if finger returns");
f.end([touch(1,30,31)]);assert.equal(f.size(),0);assert.equal(f.move([touch(1,30,60)]),false);
f.start([touch(2,0,0),touch(3,4,4)]);assert.equal(f.move([touch(2,0,0)]),true,"two touch fenced");f.reset();assert.equal(f.size(),0);
const pan=V.createPan();for(let i=0;i<1000;i++){pan.down(i,"touch",0,10,10);pan.move(i,10,25);pan.reset();assert.equal(pan.stats().points,0);assert.equal(pan.active(),false);assert.equal(pan.blocked(),true)}
pan.down(1001,"touch",0,0,0);pan.up(1001);assert.equal(pan.blocked(),false,"first tap after cancellation works");
let timers=new Set(),next=0,peakTimers=0,loads=0,visible=true,suspended=false;
const anim=V.createAnimator({loadImage:()=>{loads++;return {complete:true,naturalWidth:10}},setTimer:()=>{const t=++next;timers.add(t);peakTimers=Math.max(peakTimers,timers.size);return t},clearTimer:t=>timers.delete(t),visible:()=>visible,suspended:()=>suspended});
const frames=Array.from({length:138},(_,i)=>({node:{setAttribute(){}},first:"a",second:"b",ms:800,phase:i,current:"a"}));
anim.replace(frames);for(let i=0;i<1000;i++){suspended=true;anim.tick();suspended=false;anim.refresh()}
assert.equal(anim.stats().timer,1);assert.equal(peakTimers,1);assert.equal(loads,1);
visible=false;anim.refresh();assert.equal(timers.size,0);anim.dispose();assert.equal(anim.stats().preloads,0);
const html=fs.readFileSync(require("node:path").join(__dirname,"integration-preview.html"),"utf8"),js=fs.readFileSync(require("node:path").join(__dirname,"integration-preview.js"),"utf8");
for(const id of ["mapPanLeft","mapPanUp","mapPanDown","mapPanRight"])assert.ok(html.includes('id="'+id+'"')&&js.includes('"'+id+'"'));
assert.ok(html.includes("#board{overflow:hidden;overscroll-behavior:none}"));
assert.ok(js.includes('board.addEventListener("touchmove"')&&js.includes("{passive:false,capture:true}"));
console.log("PASS 1000 coalesced inputs / repeated cycles, cancelled and stale callbacks, 1000 interrupted gestures, short taps, two-touch, one animator timer, direction controls; peak pending camera frame:",peak);
