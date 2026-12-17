// Presentation-only route animation; no access to gameplay or saved state.
(function(root){
"use strict";
const STEP_MS=180,MIN_FRAME_MS=1000/30;
function pointAt(points,elapsed,stepMs=STEP_MS){
 const end=(points.length-1)*stepMs,t=Math.max(0,Math.min(end,elapsed))/stepMs,i=Math.min(points.length-2,Math.floor(t)),f=t-i;
 const a=points[i],b=points[i+1];return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
}
function play({points,onFrame,enabled=()=>true,stepMs=STEP_MS,now=()=>performance.now(),request=requestAnimationFrame,cancel=cancelAnimationFrame,setTimer=setTimeout,clearTimer=clearTimeout}){
 if(!Array.isArray(points)||points.length<2||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))||!Number.isFinite(stepMs)||stepMs<=0)throw Error("移動演出経路不正");
 const duration=(points.length-1)*stepMs,start=now();let raf=null,timer=null,done=false,last=-Infinity,resolve,reject;
 const promise=new Promise((r,j)=>{resolve=r;reject=j});
 function finish(error=null){if(done)return;done=true;if(raf!==null)cancel(raf);if(timer!==null)clearTimer(timer);raf=timer=null;if(error)reject(error);else resolve()}
 function tick(){
  raf=null;if(done)return;
  try{
   if(!enabled()){finish();return}
   const t=Math.max(0,now()-start);
   if(t>=duration){onFrame(points.at(-1));finish();return}
   if(t-last>=MIN_FRAME_MS){onFrame(pointAt(points,t,stepMs));last=t}
   if(!done)raf=request(tick)
  }catch(e){finish(e)}
 }
 // A throttled/hidden browser must not hold gameplay busy forever.
 try{if(enabled()){onFrame(points[0]);last=0;raf=request(tick);timer=setTimer(()=>finish(),duration+300)}else finish()}catch(e){finish(e)}
 return {promise,stop:()=>finish()}
}
const api={pointAt,play,STEP_MS};if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaUnitMovementView=api;
})(typeof globalThis!=="undefined"?globalThis:this);
