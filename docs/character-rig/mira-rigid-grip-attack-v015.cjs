/* Isolated 2D artwork socket proof for battle sprites. No game or asset registration.
 * Author-entered screen-space positions, NOT actual attack FK or whole-body pose.
 * Both weapon and approved-master glove use one orientation-preserving transform.
 */
'use strict';
const {attach}=require('./mira-field-artwork-local-anchor-v037.cjs');
const assert=require('node:assert/strict');
const scale=.285, anchor=[474,714], width=512,height=512;
const landmarks={grip:anchor,tip:[865,156],guard:[513,650],pommel:[416,797],indexSide:[503,690],littleSide:[443,737]};
const poses=[{name:'準備',grip:[208,237],degrees:-132},{name:'振りかぶり',grip:[188,168],degrees:-135},{name:'高い構え',grip:[233,93],degrees:-160},{name:'斬撃',grip:[336,236],degrees:45},{name:'振り抜き',grip:[345,280],degrees:57},{name:'復帰',grip:[238,274],degrees:-38}];
const nativeAngle=Math.atan2(landmarks.tip[1]-anchor[1],landmarks.tip[0]-anchor[0]);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function socket(p){
 if(!Array.isArray(p?.grip)||p.grip.length!==2||![...p.grip,p.degrees].every(Number.isFinite))throw Error('invalid artwork socket');
 const angle=p.degrees*Math.PI/180-nativeAngle;
 return {pivot:[0,0],delta:[...p.grip],angle};
}
function project(points,p){
 const local=points.map(q=>[(q[0]-anchor[0])*scale,(q[1]-anchor[1])*scale]);
 return attach(local,[0,0],socket(p));
}
function inverse(x,y,p){
 const s=socket(p),dx=x-s.delta[0],dy=y-s.delta[1],c=Math.cos(s.angle),sn=Math.sin(s.angle);
 return [anchor[0]+(c*dx+sn*dy)/scale,anchor[1]+(-sn*dx+c*dy)/scale];
}
function inspect(p){
 const ks=Object.keys(landmarks),q=Object.fromEntries(ks.map((k,i)=>[k,project(Object.values(landmarks),p)[i]]));
 const lengths={blade:dist(q.tip,q.guard),grip:dist(q.guard,q.pommel),overall:dist(q.tip,q.pommel)};
 let error=0;
 for(const k of ks)for(const l of ks)error=Math.max(error,Math.abs(dist(q[k],q[l])-scale*dist(landmarks[k],landmarks[l])));
 const axis=[q.tip[0]-q.pommel[0],q.tip[1]-q.pommel[1]];
 const ordering=(q.indexSide[0]-q.littleSide[0])*axis[0]+(q.indexSide[1]-q.littleSide[1])*axis[1];
 for(const k of ks)assert.ok(dist(inverse(...q[k],p),landmarks[k])<1e-9);
 assert.ok(error<1e-9&&ordering>0);
 assert.ok(Object.values(q).every(([x,y])=>x>=0&&x<width&&y>=0&&y<height));
 return {name:p.name,grip:p.grip,angle:p.degrees,lengths,error,ordering,landmarks:q};
}
function audit(){const rows=poses.map(inspect);return {status:'isolated test, manually authored sockets; no attack FK or finished character',scale,rows,maxError:Math.max(...rows.map(r=>r.error)),bladeRange:Math.max(...rows.map(r=>r.lengths.blade))-Math.min(...rows.map(r=>r.lengths.blade))}}
module.exports={poses,anchor,scale,landmarks,project,inverse,audit,width,height};
if(require.main===module)console.log(JSON.stringify(audit(),null,2));
