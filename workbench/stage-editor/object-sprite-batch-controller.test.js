const A=require('./object-sprite-batch.js'),assert=require('node:assert/strict');
(async()=>{
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let sources=0,revoked=[],draws=0,fail=false,slow=false,created=0,peak=0;
class Node {
 constructor(){this.attrs=new Map();this.parentNode=null;this.children=[];this.isConnected=true}
 setAttribute(k,v){this.attrs.set(k,v);if(k==='href'&&this.replacement)setTimeout(()=>{if(fail)this.onerror?.();else this.onload?.()},slow?80:2)}
 removeAttribute(k){this.attrs.delete(k)}
 insertBefore(n,b){n.parentNode=this;this.children.splice(this.children.indexOf(b),0,n)}
 remove(){if(this.parentNode){this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null}}
}
class ImageType{constructor(){this.naturalWidth=100;this.naturalHeight=100}set src(s){sources++;setTimeout(()=>this.onload?.(),1)}}
const doc={createElementNS(){const n=new Node();n.replacement=true;return n},createElement(){created++;peak=Math.max(peak,created);return {getContext:()=>({setTransform(){},save(){},restore(){},translate(){},rotate(){},scale(){},drawImage(){draws++}}),toBlob(cb){setTimeout(()=>{created--;cb({})},1)}}}};
const URLApi={createObjectURL:()=> 'blob:'+Math.random(),revokeObjectURL:u=>revoked.push(u)};
const parent=new Node();const row=i=>{const node=new Node();node.parentNode=parent;parent.children.push(node);return {kind:'object',node,first:'a.png',x:i*10,y:0,w:100,h:100,rotation:0}};
const rows=[row(0),row(1),row(2),null,row(4),row(5),row(6)];
assert.deepEqual(A.staticRuns(rows,1).map(x=>x.rows.length),[3,3]);
assert.equal(A.staticRuns(rows,100).length,0);
assert.equal(A.staticRuns([row(0),{...row(1),second:'b.png'},row(2)],1).length,0);
const core=rows.filter(Boolean),c=A.createStaticController({doc,URLApi,ImageType,wait:1});
c.schedule(()=>({rows,scale:1}));await delay(50);
assert.equal(core.filter(x=>x.node.attrs.has('data-object-batch-hidden')).length,6);
assert.equal(parent.children.filter(n=>n.replacement).length,2);assert.equal(sources,1);assert.equal(draws,6);
// Selection and zoom must preserve unrelated installed chunks.
c.protect(core[0].node);
assert.equal(parent.children.filter(n=>n.replacement).length,1);
assert.ok(core.slice(0,3).every(r=>!r.node.attrs.has('data-object-batch-hidden')));
assert.ok(core.slice(3).every(r=>r.node.attrs.has('data-object-batch-hidden')));
c.protect(core[0].node);c.suspend();c.schedule(()=>({rows,scale:1}));await delay(30);
assert.equal(parent.children.filter(n=>n.replacement).length,1);
c.invalidate();assert.equal(parent.children.filter(n=>n.replacement).length,0);assert.equal(core.filter(x=>x.node.attrs.has('data-object-batch-hidden')).length,0);
fail=true;c.schedule(()=>({rows,scale:1}));await delay(40);assert.equal(parent.children.filter(n=>n.replacement).length,0);assert.equal(core.filter(x=>x.node.attrs.has('data-object-batch-hidden')).length,0);
c.invalidate();fail=false;slow=true;c.schedule(()=>({rows,scale:1}));await delay(12);c.suspend();assert.equal(parent.children.filter(n=>n.replacement).length,0);await delay(100);assert.equal(core.filter(x=>x.node.attrs.has('data-object-batch-hidden')).length,0);assert.equal(peak,1);c.invalidate();
slow=false;c.schedule(()=>null);await delay(15);c.schedule(()=>({rows,scale:1}));await delay(50);assert.equal(core.filter(x=>x.node.attrs.has('data-object-batch-hidden')).length,6);c.invalidate();
// Install multiple split rasters at the exact first original in painter order.
const large=Array.from({length:12},(_,i)=>row(i)),expected=A.staticRuns(large,10);
assert.ok(expected.length>1);
c.schedule(()=>({rows:large,scale:10}));await delay(80);
assert.equal(parent.children.filter(n=>n.replacement).length,expected.length);
for(const run of expected){const first=run.rows[0].node,i=parent.children.indexOf(first);assert.ok(parent.children[i-1].replacement);assert.ok(run.rows.every(r=>r.node.attrs.has('data-object-batch-hidden')))}
const chosen=new Set(expected.flatMap(r=>r.rows));assert.ok(large.filter(r=>!chosen.has(r)).every(r=>!r.node.attrs.has('data-object-batch-hidden')));
c.invalidate();assert.ok(large.every(r=>!r.node.attrs.has('data-object-batch-hidden')));assert.equal(parent.children.filter(n=>n.replacement).length,0);
console.log('PASS: split insertion, deferred readiness retry, static order/barriers, animation exclusion, pixel budget, source reuse, restoration, failure fallback, stale cancellation');
})().catch(e=>{console.error(e);process.exitCode=1})
