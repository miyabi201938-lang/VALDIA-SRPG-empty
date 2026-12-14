/* Production-only multi-pose underlay exposure envelope. No synthetic art pixels. */
(function(root){"use strict";
function plan(w,h,parts,poses,known){
 if(!root.MiraUnderlayPlanV001)throw Error("requires mira-field-underlay-plan-v001.js");
 if(!Array.isArray(poses)||!poses.length)throw Error("poses required");
 const P=root.MiraUnderlayPlanV001,all=new Uint8Array(w*h),perPose=[];
 for(const pose of poses){
  if(!pose||!Number.isInteger(pose.dx)||!Number.isInteger(pose.dy))throw Error("integer pose required");
  const result=P.plan(w,h,parts,pose.dx,pose.dy,known);
  for(let i=0;i<all.length;i++)if(result.unknown[i])all[i]=1;
  perPose.push({name:String(pose.name||"pose"),dx:pose.dx,dy:pose.dy,exposedPixels:result.exposedPixels,unknownPixels:result.unknownPixels,unknownBBox:result.unknownBBox});
 }
 let pixels=0,x0=w,y0=h,x1=-1,y1=-1;
 for(let i=0;i<all.length;i++)if(all[i]){pixels++;let x=i%w,y=(i/w)|0;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
 return {perPose,unionUnknownPixels:pixels,unionBBox:pixels?[x0,y0,x1,y1]:null,unionUnknown:all};
}
root.MiraFieldUnderlayEnvelopeV001={plan};
})(typeof globalThis!=="undefined"?globalThis:this);
