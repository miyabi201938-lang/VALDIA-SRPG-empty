/* Field waist socket adapter v002: projected pelvis FK -> rigid 2D sockets. */
(function(root){"use strict";
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function derive(rest,pose,partOrigins,gain=0.45){
 if(!rest||!pose||!finite(rest.origin)||!finite(pose.origin)||!finite(rest.x)||!finite(pose.x)||!finite(rest.y)||!finite(pose.y)||!Number.isFinite(gain)||gain<=0)throw Error("invalid projected FK frame");
 if(!Array.isArray(partOrigins)||!partOrigins.length||partOrigins.some(p=>!finite(p)))throw Error("invalid part pivots");
 const angle=Math.atan2(pose.x[1],pose.x[0])-Math.atan2(rest.x[1],rest.x[0]);
 const c=Math.cos(angle),s=Math.sin(angle),rotate=p=>[c*p[0]-s*p[1],s*p[0]+c*p[1]];
 const delta=[(pose.origin[0]-rest.origin[0])*gain,(pose.origin[1]-rest.origin[1])*gain];
 const projectedResidual=Math.hypot(pose.y[0]-(c*rest.y[0]-s*rest.y[1]),pose.y[1]-(s*rest.y[0]+c*rest.y[1]));
 const scaleResidual=Math.abs(Math.hypot(...pose.x)/Math.hypot(...rest.x)-1);
 return {angle,delta,projectedResidual,scaleResidual,parts:partOrigins.map(origin=>{
   const v=[origin[0]-rest.origin[0],origin[1]-rest.origin[1]],rv=rotate(v);
   return {origin,translation:[delta[0]+gain*(rv[0]-v[0]),delta[1]+gain*(rv[1]-v[1])],angle};
 })};
}
root.MiraFieldWaistFKAdapterV002={derive};
})(typeof globalThis!=="undefined"?globalThis:this);
