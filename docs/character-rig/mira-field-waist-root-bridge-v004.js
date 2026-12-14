/* Production-only measured root translation bridge v004.
 * Input is real field-rig pose r.T (world root translation), NOT pelvis origin.
 * Uses same fieldProject camera for both poses. Projection must be uncentered.
 * Separate root translation from pelvis sway, never infer it from pelvis delta.
 */
(function(root){"use strict";
const v3=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const v2=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function measure(restRoot,poseRoot,project){
 if(!v3(restRoot)||!v3(poseRoot)||typeof project!=="function")throw Error("real root world vectors and camera projector required");
 const a=project(restRoot),b=project(poseRoot);
 if(!Array.isArray(a)||!Array.isArray(b)||!v2(a.slice(0,2))||!v2(b.slice(0,2)))throw Error("invalid projected root");
 return {rest:a.slice(0,2),pose:b.slice(0,2),motion:[b[0]-a[0],b[1]-a[1]],source:"field-rig:r.T",measured:true};
}
function derive(restPelvis,posePelvis,partOrigins,restRoot,poseRoot,project,gain=0.45){
 if(!root.MiraFieldWaistRootCompV003)throw Error("load waist root comp v003 first");
 const m=measure(restRoot,poseRoot,project);
 // v003 expects art-pixel coordinates before the common display gain.
 const sockets=root.MiraFieldWaistRootCompV003.derive(restPelvis,posePelvis,partOrigins,m.motion,gain);
 return {...sockets,rootMeasurement:m,limitations:[...sockets.limitations,
 "Camera projection is fixed across poses; no camera-follow subtraction.",
 "Root motion is measured from r.T, not from projected pelvis or contact point.",
 "Independent waist plate hinges, actual art pixels, hidden fabric and 3D depth remain unverified."]};
}
root.MiraFieldWaistRootBridgeV004={measure,derive};
})(typeof globalThis!=="undefined"?globalThis:this);
