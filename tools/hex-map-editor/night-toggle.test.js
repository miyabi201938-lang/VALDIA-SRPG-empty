const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const html=fs.readFileSync(process.argv[2]||require('node:path').join(__dirname,'index.html'),'utf8');
function between(a,b){const start=html.indexOf(a),end=html.indexOf(b,start);assert(start>=0&&end>start);return html.slice(start,end)}
const code=between('function restoreNightRaster(','function nightRasterEligible(')+between('function updateObjectFrame(','function refreshAnimationTimer()')+between('function applyNightView()','function refreshObjectTransform(');
function node(href){const attrs=new Map([['href',href],['data-night-tone','true']]);return {getAttribute:k=>attrs.get(k)??null,hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),querySelectorAll:()=>[]}}
const tree=node('night2'),still=node('night1'),river=node('river1');
const a={node:tree,first:'day1',second:'day2',nightPair:['night1','night2'],current:'night2',phase:0,ms:800};
const ra={node:river,first:'river1',second:'river2',current:'river1',phase:0,ms:800};
const nodes=[tree,still,river],board={getAttribute:()=>null,querySelectorAll:s=>s==='image'||s.includes('data-night-tone')?nodes:[]};
let now=800;const state={night:false};const ctx={state,scheduleObjectBatch(){},syncEditorRouteMotion(){},refreshEditorPixi:()=>{},animationFrameReady:k=>!!ctx.preloadedFrames.get(k)?.complete,editorRouteMotion:null,objectBatchEnabled:false,editorRouteCache:null,animatedGpu:null,
 ValdiaAnimationPhase:require('./animation-phase'),canvasGround:null,groundCellCache:new Map(),nightRasterOriginal:new Map([['night1','day1'],['night2','day2']]),animatedNodes:[a],riverAnimatedNodes:[ra],$:id=>id==='board'?board:{open:false},scheduleNightRaster:()=>{},objectScaleEdit:false,zoomActive:false,panSession:false,document:{hidden:false},boardVisible:true,animationStart:0,Date:{now:()=>now},mobileAnimationQuery:{matches:false},animationObserver:null,previewAnimation:true,preloadedFrames:new Map([['day2',{complete:true,naturalWidth:1}],['river2',{complete:true,naturalWidth:1}]])};
vm.createContext(ctx);vm.runInContext(code,ctx);ctx.applyNightView();
assert.equal(tree.getAttribute('href'),'day2');assert.equal(a.current,'day2');assert.equal(a.nightPair,undefined);assert.equal(still.getAttribute('href'),'day1');assert.equal(tree.getAttribute('filter'),null);
for(const t of [800,1600,2400]){now=t;ctx.tickAnimation();assert.equal(tree.getAttribute('href'),t%1600===0?'day1':'day2');assert.equal(river.getAttribute('href'),t%1600===0?'river1':'river2')}
state.night=true;ctx.applyNightView();assert.equal(tree.getAttribute('filter'),'url(#nightTone)');assert.equal(a.current,'day2');assert.equal(a.phase,0);
a.nightPair=['night1','night2'];now=1600;ctx.tickAnimation();assert.equal(tree.getAttribute('href'),'night1');
state.night=false;ctx.applyNightView();now=2400;ctx.tickAnimation();assert.equal(tree.getAttribute('href'),'day2');assert.equal(a.nightPair,undefined);
tree.setAttribute('data-object-viewport-hidden','true');now=3200;ctx.tickAnimation();assert.equal(tree.getAttribute('href'),'day2');tree.removeAttribute('data-object-viewport-hidden');ctx.updateObjectFrame(a);assert.equal(tree.getAttribute('href'),'day1');
// Patterns are not visible to IntersectionObserver even with painted pixels.
ctx.mobileAnimationQuery.matches=true;ctx.animationObserver={};ctx.visibleAnimations=new Set();
now=4000;ctx.tickAnimation();assert.equal(river.getAttribute('href'),'river2');assert.equal(tree.getAttribute('href'),'day1');
now=4800;ctx.tickAnimation();assert.equal(river.getAttribute('href'),'river1');
ctx.visibleAnimations.add(a);now=5600;ctx.tickAnimation();assert.equal(tree.getAttribute('href'),'day2');assert.equal(river.getAttribute('href'),'river2');
ctx.zoomActive=true;now=6400;ctx.tickAnimation();assert.equal(river.getAttribute('href'),'river2');ctx.zoomActive=false;ctx.tickAnimation();assert.equal(river.getAttribute('href'),'river1');
ctx.previewAnimation=false;now=7200;ctx.tickAnimation();assert.equal(river.getAttribute('href'),'river1');
console.log('PASS mobile river without observer intersection, pause/resume and OFF');
console.log('PASS night/day animated frame restoration, static restoration, phase, repeat toggle, hidden/reentry');
