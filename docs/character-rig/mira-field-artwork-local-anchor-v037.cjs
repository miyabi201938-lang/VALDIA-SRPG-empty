/* Mira field production v037 — explicit grip/sheath artwork-local anchors.
 * No PNG pixels or approval. Input points are artwork-local 2D coordinates.
 * Anchors must be measured from the actual verified source before production.
 * Works with v032 transform; wrist proxy is NOT a measured grip.
 */
'use strict';
const {transform}=require('./mira-field-pose-socket-bridge-v032.js');
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function attach(points,artAnchor,socket,approved=false){
 if(approved)throw Error('production artwork approval cannot be inferred from geometry');
 if(!Array.isArray(points)||!points.length||!points.every(point)||!point(artAnchor))throw Error('art geometry and local anchor required');
 if(!socket||!point(socket.pivot)||!point(socket.delta)||!Number.isFinite(socket.angle))throw Error('real socket required');
 // Rebase artwork so its own anchor, rather than its first vertex, follows the socket.
 const rebased=points.map(p=>[p[0]-artAnchor[0]+socket.pivot[0],p[1]-artAnchor[1]+socket.pivot[1]]);
 return transform(rebased,socket.pivot,socket.angle,socket.delta);
}
function connectArtwork({sword,sheath,hand,pelvis}){
 if(!sword||!sheath)throw Error('both artwork parts required');
 return {sword:attach(sword.points,sword.gripAnchor,hand),
 sheath:attach(sheath.points,sheath.mountAnchor,pelvis),
 sourcePixelsVerified:false,artApproved:false,
 calibration:'unmeasured until source PNG/hash and actual grip/mount anchors are confirmed'};
}
module.exports={attach,connectArtwork};
if(require.main===module){
 const assert=require('node:assert/strict');
 const pts=[[7,11],[7,31],[7,61]];
 const sock={pivot:[100,200],delta:[4,-3],angle:Math.PI/2};
 const out=attach(pts,[7,11],sock);
 assert.ok(Math.hypot(out[0][0]-104,out[0][1]-197)<1e-9);
 assert.ok(Math.abs(Math.hypot(out[2][0]-out[0][0],out[2][1]-out[0][1])-50)<1e-9);
 assert.throws(()=>attach(pts,[7,11],sock,true));
 console.log('v037 local anchor synthetic contract PASS; no original artwork verified');
}
