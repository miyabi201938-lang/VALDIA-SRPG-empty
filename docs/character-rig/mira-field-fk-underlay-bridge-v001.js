/* Measured projected FK anchor -> existing multi-pose underlay envelope; no generated art. */
(function(root){"use strict";
function point(p){return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);}
function derive(rest,poses,gain=1){
 if(!point(rest)||!Array.isArray(poses)||!poses.length||!Number.isFinite(gain)||gain<=0)throw Error("invalid FK anchors");
 return poses.map((pose,i)=>{if(!pose||!point(pose.anchor))throw Error("missing measured anchor");
 const x=(pose.anchor[0]-rest[0])*gain,y=(pose.anchor[1]-rest[1])*gain,dx=Math.round(x),dy=Math.round(y);
 return {name:String(pose.name||"pose-"+i),dx,dy,source:pose.source||"measured",rawDelta:[x,y],roundingErrorPx:Math.hypot(dx-x,dy-y)};});
}
function plan(w,h,parts,rest,poses,known,gain=1){
 if(!root.MiraFieldUnderlayEnvelopeV001)throw Error("requires envelope planner");
 const measured=derive(rest,poses,gain),result=root.MiraFieldUnderlayEnvelopeV001.plan(w,h,parts,measured,known);
 return {measured,perPose:result.perPose,unionUnknownPixels:result.unionUnknownPixels,unionBBox:result.unionBBox,unionUnknown:result.unionUnknown};
}
root.MiraFieldFKUnderlayBridgeV001={derive,plan};
})(typeof globalThis!=="undefined"?globalThis:this);
