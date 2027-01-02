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
const input={mobileAnimationQuery:{matches:false},state:{zoom:.2},minZoom:.01,pendingWheelZoom:null,zoomFrame:null,mapPan:null,beginZoom(){begins++},requestAnimationFrame(fn){requests.push(fn);return requests.length},setZoom(z){targets.push(z);input.state.zoom=z},wheelZoomStep:()=>.01,clampBoardZoom:z=>Math.max(.01,Math.min(1,z))};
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

// Mobile range previews 100 input events without changing the map.
const elements=new Map();const el=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id)};
const commits=[],screen={cancelQueuedWheelZoom(){},state:{zoom:.08},minZoom:.03,mobileAnimationQuery:{matches:true},boardDimensions:()=>({w:14000,h:9000}),$:el,queueSliderZoom:z=>commits.push(['desktop',z]),beginZoom(){},pendingWheelZoom:null,zoomActive:false,window:{addEventListener(){}},setZoom(z){commits.push(z);screen.state.zoom=z;screen.syncZoomControls()}};
vm.createContext(screen);vm.runInContext(between(html,'function maxBoardZoom(','// The SVG has the same aspect ratio')+'let sliderZoomHeld=false,pendingMobileSliderZoom=null;'+between(html,'$("zoomSlider").onpointerdown=','$("zoomReset").onclick='),screen);
const cap=screen.maxBoardZoom();assert.ok(cap<.2&&cap>.1);assert.ok(14000*cap<=4096&&14000*9000*cap*cap<=4000000);assert.equal(screen.maxBoardZoom({w:14000,h:9000},false),1);
screen.syncZoomControls();assert.equal(el('zoomSlider').max,String(Math.round(cap*1000)/10));
for(let i=0;i<100;i++)screen.handleSliderInput(i/100);assert.equal(commits.length,0);assert.equal(screen.state.zoom,.08);assert.match(el('zoomLabel').textContent,/確定前/);
screen.releaseSliderZoom();assert.deepEqual(commits,[cap]);screen.applyMobileSliderZoom();assert.equal(commits.length,1);
screen.handleSliderInput(.08);screen.cancelSliderZoom();screen.releaseSliderZoom();assert.equal(commits.length,1);assert.equal(screen.state.zoom,cap);
screen.mobileAnimationQuery.matches=false;screen.handleSliderInput(.8);assert.deepEqual(commits[1],['desktop',.8]);
console.log('PASS mobile slider 100 inputs / one commit, cancel, dynamic cap, desktop unchanged');

const nav={zoomActive:false,state:{zoom:.08},mobileAnimationQuery:{matches:true},pendingMobileSliderZoom:null,boardDimensions:()=>({w:14000,h:9000}),clampBoardZoom:z=>z,cancelQueuedWheelZoom(){},viewportZoomCenter:()=>({x:.4,y:.5}),beginZoom(){},finishZoom(){},commitBoardZoom(){nav.commits++},applyZoomBleed(){},syncZoomControls(){},restoreViewportZoomCenter(a,w,h){nav.anchor=[a.x,a.y,w,h]},previewBoardZoom(){nav.previews++},commits:0,previews:0};
vm.createContext(nav);vm.runInContext(between(html,'function setZoom(','function fitBoard()'),nav);nav.setZoom(.12);assert.equal(nav.commits,1);assert.equal(nav.previews,0);assert.deepEqual(nav.anchor,[.4,.5,1680,1080]);nav.setZoom(.12);assert.equal(nav.commits,1);nav.mobileAnimationQuery.matches=false;nav.setZoom(.14);assert.equal(nav.previews,1);
console.log('PASS mobile direct dimensions, no full-board transform, center preserved, desktop preview');
if(process.argv[4]){
 const stage=fs.readFileSync(process.argv[4],'utf8'),nodes=new Map(),el2=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)};
 const tasks=new Map();let id=0;const stageCtx={game:{},mapZoom:1,cameraBusy:false,unitMotion:false,$:el2,matchMedia:()=>({matches:true}),cancelAnimationFrame:i=>tasks.delete(i),requestAnimationFrame:fn=>{tasks.set(++id,fn);return id},changeZoom:v=>{stageCtx.mapZoom=v}};
 vm.createContext(stageCtx);vm.runInContext(between(stage,'let zoomFrame=0,sliderTarget=null;','$("mapFocus").onclick='),stageCtx);
 const range=el2('mapZoomRange');for(let i=0;i<100;i++)range.oninput({target:{valueAsNumber:100+i}});assert.equal(tasks.size,0);assert.equal(stageCtx.mapZoom,1);
 range.onpointerup();range.onchange();assert.equal(tasks.size,1);for(const fn of tasks.values())fn();tasks.clear();assert.equal(stageCtx.mapZoom,1.99);
 range.oninput({target:{valueAsNumber:130}});range.onpointercancel();range.onchange();assert.equal(tasks.size,0);
 console.log('PASS player mobile slider defers, single commit and cancel');
}
