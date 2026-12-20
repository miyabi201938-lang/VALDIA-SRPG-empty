const assert=require('node:assert/strict'),A=require('./connection-raster-cache.js'),fs=require('node:fs'),vm=require('node:vm');
class N{
 constructor(){this.attrs=new Map();this.parentNode=null;this.children=[];this.isConnected=true}
 setAttribute(k,v){this.attrs.set(k,v)}
 getAttribute(k){return this.attrs.get(k)??null}
 removeAttribute(k){this.attrs.delete(k)}
 append(n){n.parentNode=this;this.children.push(n)}
 insertBefore(n,g){n.parentNode=this;this.children.splice(this.children.indexOf(g),0,n)}
 remove(){if(this.parentNode){this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null}}
}
global.document={createElementNS(){return new N()}};
const parent=new N(),group=new N();parent.append(group);
const pair={urls:['blob:a','blob:b'],dimensions:{x:0,y:0,w:10,h:20},ms:500};
const record=(ms=500)=>({valdiaRiverAnimation:{first:'a.png',second:'b.png',ms}});
group.querySelectorAll=()=>[record(),record()];assert.equal(A.riverPlan(group).ms,500);
group.querySelectorAll=()=>[record(),record(800)];assert.equal(A.riverPlan(group),null);
assert.equal(A.frameIndex(499,500),0);assert.equal(A.frameIndex(500,500),1);assert.equal(A.frameIndex(500,500,false),0);
const dim=A.pairSize({x:0,y:0,width:6000,height:4000},.12);assert.ok(dim.width*dim.height*2<=4500000);
assert.throws(()=>A.pairSize({x:0,y:0,width:30000,height:30000},.12),/上限/);
const micro=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let signal=new AbortController(),p=A.attachPair(group,pair,signal.signal),wrapper=parent.children[0],[a,b]=wrapper.children;
 a.onload();await micro();assert.equal(group.getAttribute('data-animated-route-source'),null);b.onload();let handle=await p;
 assert.equal(group.getAttribute('data-animated-route-source'),'true');assert.equal(a.getAttribute('opacity'),null);assert.equal(b.getAttribute('opacity'),'0');
 handle.tick(500,true);assert.equal(a.getAttribute('opacity'),'0');assert.equal(b.getAttribute('opacity'),null);
 handle.tick(500,false);assert.equal(a.getAttribute('opacity'),null);assert.equal(b.getAttribute('opacity'),'0');handle.cleanup();
 assert.equal(group.getAttribute('data-animated-route-source'),null);assert.deepEqual(parent.children,[group]);
 p=A.attachPair(group,pair,signal.signal);parent.children[0].children[1].onerror();await assert.rejects(p,/読込失敗/);assert.deepEqual(parent.children,[group]);
 signal=new AbortController();p=A.attachPair(group,pair,signal.signal);signal.abort();await assert.rejects(p,/中断/);assert.deepEqual(parent.children,[group]);
 const revoked=[],status=[];let animated=A.create({motion:true,animated:true,convertPair:async()=>pair,revoke:u=>revoked.push(u),notify:s=>status.push(s)});
 animated.tick(500,true);p=animated.prepare(group,{},1);await micro();wrapper=parent.children[0];wrapper.children.forEach(n=>n.onload());assert.equal(await p,true);
 assert.equal(status.at(-1),'2コマ描画中');assert.equal(wrapper.children[1].getAttribute('opacity'),null);
 animated.clear();assert.deepEqual(revoked,pair.urls);assert.deepEqual(parent.children,[group]);
 animated=A.create({motion:true,animated:true,convertPair:async()=>{throw Error('budget')},convert:async()=>({url:'blob:fallback',dimensions:pair.dimensions}),revoke:u=>revoked.push(u),notify:s=>status.push(s)});
 p=animated.prepare(group,{},1);await micro();parent.children[0].onload();assert.equal(await p,true);assert.equal(status.at(-1),'移動用画像の準備完了');animated.clear();
 // Verify the actual stage animator forwards its existing clock, pause and OFF.
 const context={ValdiaReadonlyEditorAdapter:{GEOMETRY:{height:592.777}},ValdiaAnimationPhase:{},ValdiaViewportCull:{},Date,setInterval,clearInterval};
 vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'integration-map-view.js'),'utf8'),context);
 let now=1000,paused=false,ticks=[];const animator=context.ValdiaStageMapView.createAnimator({loadImage:()=>({}),now:()=>now,suspended:()=>paused,onTerrainTick:(t,on)=>ticks.push([t,on])});
 animator.tick();now=1500;animator.tick();assert.deepEqual(ticks,[[0,true],[500,true]]);paused=true;now=1700;animator.tick();assert.equal(ticks.length,2);animator.toggle(false);assert.deepEqual(ticks.at(-1),[700,false]);animator.dispose();
 console.log('PASS: synchronized river eligibility, two-frame pixel budget, atomic load, frame/animation OFF, cancel/fallback, URLs, stage shared clock');
})().catch(e=>{console.error(e);process.exitCode=1});
