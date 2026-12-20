const assert=require('node:assert/strict'),A=require('./connection-raster-cache.js');
class N{
 constructor(){this.attrs=new Map();this.parentNode=null;this.isConnected=true;this.children=[]}
 setAttribute(k,v){this.attrs.set(k,v)}
 getAttribute(k){return this.attrs.get(k)??null}
 removeAttribute(k){this.attrs.delete(k)}
 insertBefore(n,g){n.parentNode=this;this.children.splice(this.children.indexOf(g),0,n)}
 remove(){if(this.parentNode){this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null}}
}
let created;
global.document={createElementNS(){created=new N();return created}};
const group=new N(),parent=new N();group.parentNode=parent;parent.children=[group];
const raster={url:'blob:mock',dimensions:{x:0,y:0,w:10,h:20}};
const micro=()=>new Promise(r=>setImmediate(r));
(async()=>{
 const ctrl=new AbortController();
 let p=A.attach(group,raster,ctrl.signal,true);
 assert.equal(group.getAttribute('data-motion-source'),null);
 assert.equal(created.getAttribute('opacity'),'0');
 created.onload();const cleanup=await p;
 assert.equal(created.getAttribute('data-motion-route'),'true');assert.equal(group.getAttribute('data-motion-source'),'true');assert.equal(created.getAttribute('opacity'),null);
 cleanup();assert.deepEqual(parent.children,[group]);assert.equal(group.getAttribute('data-motion-source'),null);
 p=A.attach(group,raster,ctrl.signal,true);created.onerror();await assert.rejects(p,/読込失敗/);assert.deepEqual(parent.children,[group]);
 const abort=new AbortController();p=A.attach(group,raster,abort.signal,true);abort.abort();await assert.rejects(p,/中断/);assert.deepEqual(parent.children,[group]);
 let revoked=0,mode,events=[];const cache=A.create({motion:true,convert:async(g,s,z,signal,m)=>{mode=m;return raster},revoke:()=>revoked++,notify:s=>events.push(s)});
 p=cache.prepare(group,{},1);await micro();assert.equal(mode,true);assert.equal(group.getAttribute('data-motion-source'),null);cache.clear();assert.equal(await p,false);assert.equal(revoked,1);assert.deepEqual(parent.children,[group]);
 p=cache.prepare(group,{},1);await micro();created.onload();assert.equal(await p,true);assert.equal(events.at(-1),'移動用画像の準備完了');cache.clear();assert.equal(revoked,2);
 assert.equal(group.getAttribute('data-motion-source'),null);
 const size=A.motionSize({x:0,y:0,width:6000,height:4000},.12);assert.ok(size.width*size.height<=4500000);
 console.log('PASS: actual SVG load before swap, animation source retained, failure and abort fallback, URL cleanup, motion raster budget');
})().catch(e=>{console.error(e);process.exitCode=1});
