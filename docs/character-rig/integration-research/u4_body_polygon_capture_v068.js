'use strict';
// Research-only adapter: retain real pre-raster U4 body polygon vertices from body.pose(t,mode).
// Does not claim face/hair capture or approved artwork. No mutation of source pose.
function captureU4BodyPolygons(pose,{time,mode}={}){
 if(!pose||!Array.isArray(pose.polys)||!Number.isFinite(time)||typeof mode!=='string')throw Error('real pose and time required');
 const polygons=[];let vertices=0;
 for(let i=0;i<pose.polys.length;i++){
  const p=pose.polys[i];if(!p||typeof p.id!=='string'||!Array.isArray(p.v)||p.v.length<3)throw Error('polygon shape invalid at '+i);
  const v=p.v.map((point,j)=>{if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))throw Error('nonfinite vertex at '+i+':'+j);return {id:p.id+':'+i+':'+j,world:[...point]}});
  vertices+=v.length;polygons.push({part:p.id,vertices:v});
 }
 if(!polygons.length)throw Error('empty renderer geometry');
 return {schema:'VALDIA_U4_BODY_POLYGONS_V068',time,mode,source:'body.pose(t,mode).polys',polygons,polygonCount:polygons.length,vertexCount:vertices,faceHairCaptured:false,practicalPass:false};
}
if(typeof module!=='undefined')module.exports={captureU4BodyPolygons};
