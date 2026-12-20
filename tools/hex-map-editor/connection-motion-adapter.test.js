const assert=require('node:assert/strict'),M=require('./connection-motion-adapter.js');
class N{
 constructor(){this.parentNode=null;this.children=[];this.attrs=new Map();this.isConnected=true;this.classList={toggle:(k,v)=>this.attrs.set(k,v)}}
 getAttribute(k){return this.attrs.get(k)||null}
 setAttribute(k,v){this.attrs.set(k,v)}
 querySelector(){return this.children.find(n=>n.attrs.has('data-connection-raster'))||null}
 insertBefore(n,ref){if(n.parentNode)n.parentNode.children.splice(n.parentNode.children.indexOf(n),1);n.parentNode=this;const idx=this.children.indexOf(ref);this.children.splice(idx<0?this.children.length:idx,0,n)}
 append(n){this.insertBefore(n,null)}
}
const board=new N(),g=new N(),host=new N();g.setAttribute('data-eligible-river','10');host.append(g);
let enabled=true,visible=true,moving=false,calls=0,clears=0,queue=null,scale=0;
const cache={prepare(group,svg,s){calls++;assert.equal(group,g);assert.equal(svg,board);scale=s},clear(){clears++}};
const c=M.create({board,cache,wanted:()=>enabled,canPrepare:()=>visible,moving:()=>moving,scale:()=>0.12,defer:fn=>{queue=fn;return 1},cancel:()=>{queue=null}});
c.afterRender(g,host,c.beforeRender());c.sync();assert.ok(queue);moving=true;c.sync();assert.equal(queue,null);assert.equal(board.attrs.get('route-camera-moving'),true);assert.equal(calls,0);
moving=false;c.sync();queue();queue=null;assert.equal(calls,1);assert.equal(scale,0.12);c.sync();assert.equal(queue,null);
const raster=new N();raster.setAttribute('data-connection-raster','true');host.insertBefore(raster,g);
const old=c.beforeRender(),newHost=new N();newHost.append(g);c.afterRender(g,newHost,old);assert.deepEqual(newHost.children,[raster,g]);assert.equal(clears,0);c.sync();assert.equal(queue,null);
moving=true;c.sync();moving=false;c.sync();assert.equal(calls,1);assert.equal(board.attrs.get('route-camera-moving'),false);
c.invalidate();assert.equal(clears,1);c.sync();assert.ok(queue);enabled=false;c.sync();assert.equal(queue,null);assert.equal(board.attrs.get('route-camera-moving'),false);
enabled=true;visible=false;c.sync();assert.equal(queue,null);visible=true;c.sync();assert.ok(queue);queue();queue=null;c.afterRender(null,newHost,c.beforeRender());assert.equal(clears,2);
console.log('PASS: idle preparation, pan/zoom state, unchanged connection reparent, edit/night invalidation, OFF/hidden cancellation');
