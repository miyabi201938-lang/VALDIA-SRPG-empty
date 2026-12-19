const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'index.html'),'utf8');
function between(s,a,b){const start=s.indexOf(a),end=s.indexOf(b,start);assert(start>=0&&end>start);return s.slice(start,end)}
const attrs=new Map([['data-ground-bleed','4']]);let writes=0,queries=0;
const node={setAttribute(){writes++}};
const board={hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),querySelectorAll(){queries++;return [node]}};
const cached={g:{parentNode:board},signature:[0,1,2,3,4,5,6,7,4]};
const ctx={state:{zoom:.15},BASE:{w:560,h:640},groundCellCache:new Map([['1',cached]]),$:()=>board};
vm.createContext(ctx);vm.runInContext(between(html,'function groundBleedForZoom()','function applyOutlineView()'),ctx);
ctx.applyZoomBleed();assert.equal(writes,0);assert.equal(queries,0);
ctx.state.zoom=.4;ctx.applyZoomBleed();assert.equal(attrs.get('data-ground-bleed'),'2');assert.equal(writes,5);assert.equal(cached.signature[8],2);assert.equal(ctx.groundCellCache.get('1'),cached);
ctx.state.zoom=.41;ctx.applyZoomBleed();assert.equal(writes,5);assert.equal(queries,2);
for(let z=.01;z<=1;z+=.001){ctx.state.zoom=z;const actual=ctx.groundBleedForZoom(),exact=Math.min(4,Math.max(.5,.75/z));assert.ok(actual+1e-9>=exact&&actual-exact<.251)}
let boundsCalls=0;const bc={state:{cols:22,rows:16,exteriorVisible:true},ValdiaMapExterior:{bounds:(...args)=>{boundsCalls++;return {args}}}};
vm.createContext(bc);vm.runInContext(between(html,'let boardBoundsCache=null;','let connectionWarning'),bc);
for(let i=0;i<100;i++)bc.boardBounds();assert.equal(boundsCalls,1);bc.state.exteriorVisible=false;bc.boardBounds();assert.equal(boundsCalls,2);bc.state.cols=23;bc.boardBounds();assert.equal(boundsCalls,3);
let requests=[],begins=0,targets=[];
const input={state:{zoom:.2},minZoom:.01,pendingWheelZoom:null,zoomFrame:null,mapPan:null,beginZoom(){begins++},requestAnimationFrame(fn){requests.push(fn);return requests.length},setZoom(z){targets.push(z);input.state.zoom=z},wheelZoomStep:()=>.01};
vm.createContext(input);vm.runInContext(between(html,'function queueWheelZoom(','function setZoom(')+between(html,'function queueButtonZoom(','$("zoomOut").onclick')+between(html,'function queueSliderZoom(','$("zoomSlider").onpointerdown'),input);
input.queueButtonZoom(1);input.queueButtonZoom(1);input.queueButtonZoom(1);assert.equal(requests.length,1);requests.shift()();assert.deepEqual(targets,[.23]);
input.queueWheelZoom(1,100,0);input.queueWheelZoom(1,100,0);assert.equal(requests.length,1);requests.shift()();assert.ok(Math.abs(targets[1]-.25)<1e-9);
input.queueSliderZoom(.8);input.queueSliderZoom(.9);assert.equal(requests.length,1);requests.shift()();assert.equal(targets[2],.9);
input.state.zoom=1;input.queueButtonZoom(1);assert.equal(requests.length,0);
console.log('PASS zoom input coalescing, cumulative wheel/button steps, bounds, seam coverage, bleed cache reuse');
// Player map uses the same conservative quantization.
const gamePath=process.argv[3]||path.join(__dirname,'../../workbench/stage-editor/integration-map-view.js');
const source=fs.readFileSync(gamePath,'utf8'),gc={G:{width:560,height:640}};vm.createContext(gc);
vm.runInContext(between(source,'const groundBleedCache=','// Cache frame unions'),gc);
writes=0;queries=0;assert.equal(gc.applyGroundBleed(board,.4),true);assert.equal(writes,5);assert.equal(gc.applyGroundBleed(board,.41),false);assert.equal(writes,5);
assert.equal(gc.applyGroundBleed(board,.6),true);assert.equal(writes,10);
console.log('PASS player map bleed skips repeated writes within bucket');
