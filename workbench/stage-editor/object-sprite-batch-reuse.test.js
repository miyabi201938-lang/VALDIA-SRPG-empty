const A=require("./object-sprite-batch.js"),assert=require("node:assert/strict");
(async()=>{
const delay=ms=>new Promise(r=>setTimeout(r,ms));
let decodes=0,draws=0,encodes=0,live=new Set(),created=0,fail=false;
class Node{
 constructor(){this.attrs=new Map();this.children=[];this.parentNode=null;this.isConnected=true}
 setAttribute(k,v){this.attrs.set(k,v);if(k==="href"&&this.replacement)setTimeout(()=>fail?this.onerror?.():this.onload?.(),1)}
 removeAttribute(k){this.attrs.delete(k)}
 insertBefore(n,b){n.parentNode=this;this.children.splice(this.children.indexOf(b),0,n)}
 remove(){if(this.parentNode){this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null}}
}
class ImageType{constructor(){this.naturalWidth=100;this.naturalHeight=100}set src(s){decodes++;setTimeout(()=>this.onload?.(),1)}}
const doc={createElementNS(){const n=new Node();n.replacement=true;return n},createElement(){return {getContext:()=>({setTransform(){},save(){},restore(){},translate(){},rotate(){},scale(){},drawImage(){draws++}}),toBlob(cb){encodes++;setTimeout(()=>cb({size:100}),1)}}}};
const URLApi={createObjectURL:()=>{const url="blob:output"+(++created);live.add(url);return url},revokeObjectURL:x=>live.delete(x)};
const parent=new Node(),rows=Array.from({length:3},(_,i)=>{const node=new Node();node.parentNode=parent;parent.children.push(node);return {kind:"object",node,first:"https://example.test/tree.png",x:i*20,y:0,w:100,h:100}});
const c=A.createStaticController({doc,URLApi,ImageType,wait:1,cacheMaxBytes:250,cacheMaxEntries:2});
async function paint(scale=1,expected=true){c.schedule(()=>({rows,scale}));await delay(40);assert.equal(rows.every(r=>r.node.attrs.has("data-object-batch-hidden")),expected)}
function restore(drop=false){c.invalidate(drop);assert.equal(live.size,0);assert.ok(rows.every(r=>!r.node.attrs.has("data-object-batch-hidden")))}
await paint();assert.equal(encodes,1);assert.equal(decodes,1);assert.equal(draws,3);restore();
await paint();assert.equal(encodes,1);assert.equal(decodes,1);assert.equal(c.stats().hits,1);restore();
await paint(2);assert.equal(encodes,2);restore();await paint();assert.equal(encodes,2);restore();
// Geometry and source changes must not reuse old pixels.
rows[1].x+=3;await paint();assert.equal(encodes,3);restore();rows[1].x-=3;
await paint();assert.equal(encodes,3);restore(); // recent original survives LRU
await paint(2);assert.equal(encodes,4);restore(); // evicted old zoom
rows[0].first="blob:night";await paint();assert.equal(encodes,5);restore();
rows[0].first="https://example.test/tree.png";await paint();assert.equal(encodes,6);restore();
// A failed SVG load evicts the cached output; originals stay visible.
fail=true;await paint(1,false);assert.equal(encodes,6);restore();fail=false;
await paint();assert.equal(encodes,7);restore(true);assert.equal(c.stats().entries,0);assert.equal(c.stats().bytes,0);
await paint();assert.equal(encodes,8);restore(true);
// Embedded data URL is deliberately not retained as a long-lived key.
for(const r of rows)r.first="data:image/png;base64,abc";
await paint();restore();await paint();assert.equal(encodes,10);restore(true);
assert.equal(c.stats().entries,0);assert.equal(live.size,0);
console.log("PASS: exact-resolution reuse, URL/geometry/night isolation, LRU, failed-load eviction, OFF purge, data URL fallback and URL release");
})().catch(e=>{console.error(e);process.exitCode=1});
