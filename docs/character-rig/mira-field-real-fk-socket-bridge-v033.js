/* Mira production v033: projected real FK wrist/pelvis sockets for v032.
 * Wrist is a proxy for hand grip, NOT an approved grip contact point.
 * Uses fieldPose/fieldProject and the original rig's N node pivots.
 * No art pixels or approval are generated. */
'use strict';
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
function frame(pose,project,nodes,id){
 const r=pose&&pose.z&&pose.z.r, f=r&&r.F&&r.F[id], node=nodes&&nodes[id];
 if(!f||typeof f.apply!=='function'||!node||!finite(node.pivot,3)||typeof project!=='function')throw Error('missing real FK node '+id);
 const origin=f.apply(node.pivot),axis=f.apply([node.pivot[0]+1,node.pivot[1],node.pivot[2]]);
 if(!finite(origin,3)||!finite(axis,3))throw Error('invalid FK world');
 const p=project(origin),q=project(axis);
 if(!Array.isArray(p)||!Array.isArray(q)||![p[0],p[1],q[0],q[1]].every(Number.isFinite))throw Error('invalid projection');
 const dx=q[0]-p[0],dy=q[1]-p[1];
 if(Math.hypot(dx,dy)<1e-9)throw Error('projected axis collapsed');
 return {anchor:p.slice(0,2),angle:Math.atan2(dy,dx)};
}
function socket(rest,current){
 return {pivot:rest.anchor,angle:current.angle-rest.angle,delta:[current.anchor[0]-rest.anchor[0],current.anchor[1]-rest.anchor[1]]};
}
function capture(fieldPose,fieldProject,nodes,t,mode,side='R'){
 if(typeof fieldPose!=='function'||typeof fieldProject!=='function'||!['L','R'].includes(side))throw Error('real field rig required');
 const rest=fieldPose(0,'stand'),current=fieldPose(t,mode),handId='wrist.'+side;
 return {hand:socket(frame(rest,fieldProject,nodes,handId),frame(current,fieldProject,nodes,handId)),
 pelvis:socket(frame(rest,fieldProject,nodes,'pelvis'),frame(current,fieldProject,nodes,'pelvis')),
 provenance:{rig:'mira-field-rig-v001.html',handNode:handId,handContact:'wrist proxy; actual grip not measured',camera:'fieldProject fixed',sourcePixelsVerified:false,artApproved:false}};
}
if(typeof module!=='undefined')module.exports={frame,socket,capture};
if(typeof require!=='undefined'&&require.main===module){
 const assert=require('node:assert/strict');
 const nodes={pelvis:{pivot:[0,0,0]},'wrist.R':{pivot:[2,0,0]}};
 const pose=(t,mode)=>({z:{r:{F:Object.fromEntries(Object.keys(nodes).map(k=>[k,{apply:p=>[p[0]+(mode==='stand'?0:3),p[1],p[2]]}]))}}});
 const out=capture(pose,p=>[p[0],p[1]],nodes,0,'walk');
 assert.deepEqual(out.hand.delta,[3,0]);assert.deepEqual(out.pelvis.delta,[3,0]);
 assert.equal(out.provenance.artApproved,false);
 assert.throws(()=>capture(pose,p=>[p[0],p[1]],nodes,0,'walk','X'));
 console.log('v033 synthetic socket-contract smoke test PASS (real field rig not executed)');
}
