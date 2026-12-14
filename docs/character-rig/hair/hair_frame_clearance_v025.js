'use strict';
// Research-only time-series diagnostics. Coordinates and radii are hypothetical inputs.
const {scanClearance}=require('./hair_fk_clearance_v024');
function scanFrames(frames,options={}){
 if(!Array.isArray(frames)||frames.length===0)throw Error('frames required');
 const threshold=options.warningClearance===undefined?0:options.warningClearance;
 if(!Number.isFinite(threshold)||threshold<0)throw Error('invalid warning clearance');
 let previous=-Infinity,minimum=Infinity,minimumFrame=null,collisionFrames=0,warningFrames=0,pairCount=null;
 const timeline=[];
 for(let i=0;i<frames.length;i++){
  const f=frames[i];
  if(!f||!Number.isFinite(f.time)||f.time<=previous)throw Error('nonmonotonic frame time');
  previous=f.time;
  const result=scanClearance(f.hairSegments,f.obstacles,f.skullPose,f.bodyPoses);
  if(pairCount!==null&&result.pairCount!==pairCount)throw Error('pair count changed');
  pairCount=result.pairCount;
  const collision=result.hits.some(h=>h.collision);
  const warning=result.hits.some(h=>h.clearance<=threshold);
  if(collision)collisionFrames++;
  if(warning)warningFrames++;
  if(result.minClearance!==null&&result.minClearance<minimum){minimum=result.minClearance;minimumFrame=i;}
  timeline.push({frame:i,time:f.time,minClearance:result.minClearance,collision,warning});
 }
 return {frameCount:frames.length,pairCount,collisionFrames,warningFrames,minClearance:minimumFrame===null?null:minimum,minClearanceFrame:minimumFrame,timeline};
}
module.exports={scanFrames};
