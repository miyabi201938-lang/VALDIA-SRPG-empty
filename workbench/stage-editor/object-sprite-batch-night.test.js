const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const B=require("./object-sprite-batch.js"),V=require("./integration-map-view.js"),D=require("./depth-order.js");
class N{
 constructor(tag,attrs={}){this.localName=tag;this.attrs={...attrs};this.children=[];this.isConnected=true}
 getAttribute(k){return this.attrs[k]??null} hasAttribute(k){return k in this.attrs}
 setAttribute(k,v){this.attrs[k]=String(v)} removeAttribute(k){delete this.attrs[k]}
 append(n){this.insertBefore(n,null)}
 insertBefore(n,b){if(n.parentNode)n.parentNode.removeChild(n);const i=b?this.children.indexOf(b):-1;this.children.splice(i<0?this.children.length:i,0,n);n.parentNode=this}
 removeChild(n){this.children.splice(this.children.indexOf(n),1);n.parentNode=null}
 replaceChildren(...ns){for(const n of [...this.children])this.removeChild(n);for(const n of ns)this.append(n)}
 getScreenCTM(){return{a:.1,b:0}}
}
const original="tree.png",night="blob:night-tree";
const art=new N("image",{href:original});
assert.equal(B.staticRasterSource(art,original,false,night),original);
assert.equal(B.staticRasterSource(art,original,true,night),null);
art.setAttribute("href",night);art.setAttribute("filter","url(#nightTone)");
assert.equal(B.staticRasterSource(art,original,true,night),null);
art.removeAttribute("filter");
assert.equal(B.staticRasterSource(art,original,true,night),night);
assert.equal(B.staticRasterSource(art,original,false,night),null);
assert.equal(B.staticRasterSource(art,original,true,"blob:wrong"),null);
art.setAttribute("href",original);assert.equal(B.staticRasterSource(art,original,true,original),null);

// Actual stage renderer + depth engine, with a captured static-controller input.
let next=null,invalidations=0;
global.ValdiaObjectSpriteBatch={...B,createStaticController:()=>({schedule:f=>{next=f},invalidate:()=>{next=null;invalidations++}})};
global.document={createElementNS:(ns,tag)=>new N(tag)};
const tiles=new Map([
 ["tree",{id:"tree",kind:"object",image:original,width:200,height:200}],
 ["bush",{id:"bush",kind:"object",image:"bush.png",width:200,height:200}],
 ["animated",{id:"animated",kind:"object",image:"a.png",width:200,height:200,animation:{frame2Src:"b.png",frameMs:800}}],
 ["fire",{id:"fire",kind:"object",image:"fire.png",width:200,height:200,lightSource:true}],
]);
const map={cols:7,rows:1,cells:{},view:{night:true},objects:["tree","tree","tree","bush","animated","fire"].map((id,c)=>({id,c,r:0}))};
const svg=new N("svg"),v=V.renderTerrain(svg,map,tiles,null,600,340,{depth:D,optimized:true,objectBatch:true});
assert.equal(next().rows.filter(Boolean).length,0);
const before=invalidations,cache=new Map([[original,night],["a.png","blob:a"],["b.png","blob:b"]]);
assert.equal(v.applyNightTextures(cache),true);assert.ok(invalidations>before);
let rows=next().rows;
assert.equal(rows.filter(Boolean).length,3);
assert.ok(rows.filter(Boolean).every(r=>r.first===night&&!r.art.hasAttribute("filter")));
assert.equal(B.staticRuns(rows,.1).flatMap(r=>r.rows).length,3);
const tree=rows.find(Boolean);tree.art.setAttribute("filter","url(#nightTone)");assert.equal(next().rows.filter(Boolean).length,2);tree.art.removeAttribute("filter");
cache.set("bush.png","blob:bush");v.applyNightTextures(cache);assert.equal(next().rows.filter(Boolean).length,4);
assert.equal(v.frames.length,1);assert.equal(v.frames[0].first,"blob:a");
const old=invalidations;assert.equal(v.applyNightTextures(cache),false);assert.equal(old,invalidations);
v.scene.invalidateBatch();assert.equal(next,null);
const day=V.renderTerrain(svg,{...map,view:{night:false}},tiles,null,600,340,{depth:D,optimized:true,objectBatch:true});
assert.equal(next().rows.filter(Boolean).length,4);assert.ok(next().rows.filter(Boolean).some(r=>r.first===original));

// Exercise the real editor batch adapter, not a duplicate of its predicate.
const html=fs.readFileSync(require("node:path").join(__dirname,"../../tools/hex-map-editor/index.html"),"utf8"),start=html.indexOf("function scheduleObjectBatch(){"),end=html.indexOf('\n$("objectBatchToggle").disabled',start);
const objects=[{id:"tree"},{id:"bush"},{id:"animated"}],nodes=objects.map((o,i)=>{const n=new N("image",{"data-edit-image":String(i),href:tiles.get(o.id).image,x:0,y:0,width:100,height:100});n.matches=()=>false;n.childElementCount=0;return n});
nodes[0].setAttribute("href",night);
nodes[1].setAttribute("filter","url(#nightTone)");
nodes[2].setAttribute("href","blob:a");
const editorGroup={children:nodes,getScreenCTM:()=>({a:.1,b:0})};
let editorSpec,editorInvalidations=0;
const ctx={objectBatchEnabled:true,objectBatch:{schedule:f=>{editorSpec=f},invalidate:()=>{editorSpec=null;editorInvalidations++}},state:{night:true,objects,tiles:[...tiles.values()]},document:{hidden:false},boardVisible:true,zoomActive:false,panSession:false,objectScaleEdit:null,pendingObjectDrag:null,lightView:true,nightRasterEligible:()=>true,nightRasterBusy:false,nightRasterTimer:null,nightRasterCache:cache,selectedObject:()=>null,imageSource:t=>t.image,$:id=>id==="board"?{querySelector:()=>editorGroup}:{open:false},window:{ValdiaObjectSpriteBatch:B,devicePixelRatio:1}};
vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);ctx.scheduleObjectBatch();
assert.equal(editorSpec().rows.filter(Boolean).length,1);assert.equal(editorSpec().rows[0].first,night);
ctx.nightRasterBusy=true;assert.equal(editorSpec(),null);ctx.nightRasterBusy=false;
ctx.state.night=false;nodes[0].setAttribute("href",original);nodes[1].removeAttribute("filter");assert.equal(editorSpec().rows.filter(Boolean).length,2);
ctx.zoomActive=true;ctx.scheduleObjectBatch();assert.equal(editorSpec,null);assert.equal(editorInvalidations,1);
// Viewport adapters must use the same logical world scale and scroll origin.
const G=require("../hex-engine/adapters/readonly-editor-adapter.js").GEOMETRY,k=72/G.height;
day.scene.setViewport({x:9+k*100,y:9+k*200,w:k*300,h:k*400});
const sv=next().view;for(const [a,b] of [[sv.x,100],[sv.y,200],[sv.w,300],[sv.h,400]])assert.ok(Math.abs(a-b)<1e-8);
ctx.zoomActive=false;ctx.boardBounds=()=>({minX:-50,minY:-100,w:2000,h:1500});
ctx.$=id=>id==="board"?{querySelector:()=>editorGroup,getBoundingClientRect:()=>({left:-20,top:-40,width:1000,height:750})}:id==="boardWrap"?{getBoundingClientRect:()=>({left:20,top:30}),clientLeft:2,clientTop:3,clientWidth:300,clientHeight:200}:{open:false};
ctx.scheduleObjectBatch();assert.deepEqual(JSON.parse(JSON.stringify(editorSpec().view)),{x:-166,y:-154,w:1000,h:800});
console.log("PASS: exact source and filter, stage cache readiness and replan, animation/effect barriers, day restore, editor adapter, zoom and viewport projection");
