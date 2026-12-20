const assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
function grab(name,next){const i=html.indexOf('function '+name+'('),j=html.indexOf(next,i);assert.ok(i>=0&&j>i);return html.slice(i,j)}
const code=grab('queueSliderZoom','// Mobile slider')+grab('cancelQueuedWheelZoom','function queueWheelZoom')+grab('queueButtonZoom','$("zoomOut")');
(async()=>{
let state={zoom:0.5},pendingWheelZoom=null,mobileButtonZoomTimer=null,zoomFrame=null,mapPan=null;
const mobileAnimationQuery={matches:true};let commits=0,preview=null;
const boardDimensions=()=>({}),syncZoomControls=(d,v)=>{preview=v},clampBoardZoom=x=>x,beginZoom=()=>{throw Error('mobile begin before commit')},setZoom=x=>{commits++;state.zoom=x;cancelQueuedWheelZoom()},cancelAnimationFrame=()=>{};
const {queueButtonZoom,cancelQueuedWheelZoom}=eval('(function(){'+code+';return {queueButtonZoom,cancelQueuedWheelZoom}})()');
for(let i=0;i<10;i++)queueButtonZoom(1);assert.equal(commits,0);assert.equal(preview,0.6);
await new Promise(r=>setTimeout(r,180));assert.equal(commits,1);assert.equal(state.zoom,0.6);
queueButtonZoom(-1);cancelQueuedWheelZoom();await new Promise(r=>setTimeout(r,180));assert.equal(commits,1);
console.log('PASS: 10 mobile zoom taps -> 1 resize, cancellation')
})().catch(e=>{console.error(e);process.exitCode=1});
