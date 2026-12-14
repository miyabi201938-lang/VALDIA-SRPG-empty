/* Production-side root compensation for measured projected waist FK.
 * Root translation must be separately measured, never inferred from pelvis delta.
 * Returns sockets in rest-image coordinates; no hidden art or approval generated.
 */
(function(root){"use strict";
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function localize(rest,pose,rootMotion){
 if(!rest||!pose||!valid(rest.origin)||!valid(pose.origin)||!valid(rootMotion)||!valid(pose.x)||!valid(pose.y))
   throw Error("measured root translation and projected pelvis frame required");
 return {origin:[pose.origin[0]-rootMotion[0],pose.origin[1]-rootMotion[1]],x:pose.x.slice(),y:pose.y.slice()};
}
function derive(rest,pose,partOrigins,rootMotion,gain=0.45){
 if(!root.MiraFieldWaistFKAdapterV002)throw Error("load waist FK adapter v002 first");
 const local=localize(rest,pose,rootMotion);
 const result=root.MiraFieldWaistFKAdapterV002.derive(rest,local,partOrigins,gain);
 return {...result,rootMotion:rootMotion.slice(),localizedOrigin:local.origin,rootCompensated:true,
  limitations:["Root translation is an externally measured projected 2D vector.",
   "Residual pelvis sway remains; individual plate hinges and 3D depth are not modeled."]};
}
root.MiraFieldWaistRootCompV003={localize,derive};
})(typeof globalThis!=="undefined"?globalThis:this);
