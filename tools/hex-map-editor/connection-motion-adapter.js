/* Editor bridge for the shared stage route-raster renderer.
 * Connection geometry, hit tests and export remain SVG. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ValdiaEditorRouteMotion=api})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 function create({cache,board,wanted,canPrepare,moving,scale,notify=()=>{},defer=fn=>setTimeout(fn,450),cancel=id=>clearTimeout(id)}){
  let group=null,attempted=false,timer=null;
  function cancelTimer(){if(timer!==null){cancel(timer);timer=null}}
  function invalidate(){cancelTimer();if(attempted){cache.clear();if(wanted())notify("従来表示（準備前）")}attempted=false}
  function beforeRender(){
   return {group,image:group?.parentNode?.querySelector(":scope > [data-connection-raster]")||null};
  }
  function afterRender(next,target,old){
   // The connection engine can move its exact same cached SVG group to a new
   // host on unrelated edits. Keep the corresponding ready or loading image.
   if(next!==group){invalidate();group=next;if(wanted())notify("従来表示（準備前）")}
   else if(next&&old?.group===next&&old.image?.parentNode&&old.image.parentNode!==target)target.insertBefore(old.image,next);
  }
  function eligible(){return group?.isConnected&&Number(group.getAttribute("data-eligible-road")||0)+Number(group.getAttribute("data-eligible-river")||0)>0}
  function idle(){return wanted()&&!moving()&&canPrepare()&&eligible()}
  function sync(){
   const on=wanted();board.classList.toggle("route-camera-moving",on&&moving());
   if(!on){invalidate();return}
   if(!idle()){cancelTimer();return}
   if(attempted||timer!==null)return;
   notify("準備待ち");timer=defer(()=>{timer=null;if(!idle()||attempted)return;attempted=true;void cache.prepare(group,board,scale())});
  }
  return {beforeRender,afterRender,invalidate,sync};
 }
 return {create};
});
