'use strict';
const {ponytail}=require('./hair_ponytail_v004');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.hypot(...a);
function segmentPointDistance(a,b,p){const v=sub(b,a),d=dot(v,v),t=d?Math.max(0,Math.min(1,dot(sub(p,a),v)/d)):0;return len(sub(add(a,mul(v,t)),p));}
function segmentSegmentDistance(a,b,c,d){const f=t=>segmentPointDistance(c,d,add(a,mul(sub(b,a),t)));let lo=0,hi=1;for(let i=0;i<48;i++){let x=lo+(hi-lo)/3,y=hi-(hi-lo)/3;if(f(x)<f(y))hi=y;else lo=x;}return Math.min(f(0),f(1),f((lo+hi)/2));}
function audit(model,{headCenter=[0,0,0],headRadius=90,neckA=[0,65,-10],neckB=[0,145,-10],neckRadius=34,epsilon=1e-7}={}){
 if(![...headCenter,...neckA,...neckB,headRadius,neckRadius,epsilon].every(Number.isFinite)||headRadius<=0||neckRadius<=0||epsilon<0)throw Error('invalid proxy');
 let headHits=0,neckHits=0,minHead=Infinity,minNeck=Infinity,rootError=0,tieError=0,segments=0;const headExamples=[],neckExamples=[];
 for(const g of model.guides){
  const points=g.scalpToTie.concat(g.tail.slice(1));
  rootError=Math.max(rootError,len(sub(g.root,points[0])));
  tieError=Math.max(tieError,len(sub(g.tieSlot,g.scalpToTie.at(-1))),len(sub(g.tieSlot,g.tail[0])));
  for(let j=1;j<points.length;j++){
   segments++;const a=points[j-1],b=points[j];
   const head=segmentPointDistance(a,b,headCenter)-headRadius,neck=segmentSegmentDistance(a,b,neckA,neckB)-neckRadius;
   minHead=Math.min(minHead,head);minNeck=Math.min(minNeck,neck);
   if(head < -epsilon){headHits++;if(headExamples.length<8)headExamples.push({id:g.id,segment:j,penetration:-head});}
   if(neck < -epsilon){neckHits++;if(neckExamples.length<8)neckExamples.push({id:g.id,segment:j,penetration:-neck});}
  }
 }
 return {guideCount:model.guides.length,segments,headHits,neckHits,minHeadClearance:minHead,minNeckClearance:minNeck,rootError,tieError,headExamples,neckExamples,proxies:{headCenter,headRadius,neckA,neckB,neckRadius,measured:false},pass:headHits===0&&neckHits===0&&rootError<1e-8&&tieError<1e-8};
}
module.exports={audit,segmentPointDistance,segmentSegmentDistance};
