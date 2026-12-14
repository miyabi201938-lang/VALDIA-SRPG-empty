/* Production field-rig pose extraction v005: fixed-camera world-space contract.
 * Inject the actual fieldPose and fieldProject functions from mira-field-rig-v001.html.
 * No image pixels, art reconstruction, or new approval is produced.
 */
(function(root){"use strict";
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
function capture(fieldPose,fieldProject,t,mode){
 if(typeof fieldPose!=="function"||typeof fieldProject!=="function")throw Error("real field rig and fixed camera required");
 const pose=fieldPose(t,mode),r=pose&&pose.z&&pose.z.r;
 if(!r||!vec(r.T,3)||!r.F||!r.F.pelvis||typeof r.F.pelvis.apply!=="function")throw Error("invalid real FK pose/root");
 const pelvis=r.F.pelvis;
 const O=pelvis.apply([0,0,0]),X=pelvis.apply([1,0,0]),Y=pelvis.apply([0,1,0]);
 if(![O,X,Y].every(v=>vec(v,3)))throw Error("invalid FK pelvis basis");
 const project=v=>{const a=fieldProject(v);if(!Array.isArray(a)||a.length<2||!Number.isFinite(a[0])||!Number.isFinite(a[1]))throw Error("invalid fixed projection");return a.slice(0,2)};
 const origin=project(O),px=project(X),py=project(Y);
 return {mode,t,rootWorld:r.T.slice(),rootScreen:project(r.T),pelvis:{origin,x:sub(px,origin),y:sub(py,origin)},camera:"fieldProject world-fixed, uncentered",source:"mira-field-rig-v001.html:fieldPose"};
}
function compare(rest,pose,bridge,partOrigins,gain=0.45){
 if(!rest||!pose||rest.camera!==pose.camera||rest.source!==pose.source)throw Error("camera or rig mismatch");
 if(!root.MiraFieldWaistRootCompV003)throw Error("load v002 and v003 adapters");
 const motion=sub(pose.rootScreen,rest.rootScreen);
 const sockets=root.MiraFieldWaistRootCompV003.derive(rest.pelvis,pose.pelvis,partOrigins,motion,gain);
 return {rest,pose,measuredRootMotion:motion,sockets,limits:["No independent plate hinges","No real art pixels","Fixed-camera projection only","World r.T is not ground/contact or display-follow coordinate"]};
}
root.MiraFieldWaistPoseCaptureV005={capture,compare};
})(typeof globalThis!=="undefined"?globalThis:this);
