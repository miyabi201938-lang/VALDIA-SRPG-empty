'use strict';
// Editable art-direction mask; NOT anatomical measurements.
const {roots}=require('./hair_root_v001');
const DEFAULT={radius:90,frontal:1.02,temporal:1.14,nape:1.28,whorlAzimuth:0,whorlPolar:0.18,whorlStrength:0.25};
function evaluate(settings={}){
 const c={...DEFAULT,...settings};
 if(Object.values(c).some(v=>!Number.isFinite(v))||c.radius<=0||['frontal','temporal','nape'].some(k=>c[k]<=0||c[k]>=Math.PI)||c.whorlPolar<0||c.whorlPolar>=Math.PI||Math.abs(c.whorlStrength)>1)throw Error('invalid mask settings');
 const accepted=[],rejected=[],counts={frontal:0,temporal:0,nape:0};
 for(const s of roots()){
  const p=[s.root[0]*c.radius,-s.root[1]*c.radius,s.root[2]*c.radius];
  const polar=Math.acos(Math.max(-1,Math.min(1,-p[1]/c.radius))),azimuth=Math.atan2(p[2],p[0]);
  // Front (+Z) and rear (-Z) are PROVISIONAL, not verified against Mira artwork.
  const zone=Math.sin(azimuth)>0.5?'frontal':Math.sin(azimuth)<-0.5?'nape':'temporal';
  const item={id:s.id,root:p,zone,polar,azimuth};counts[zone]++;
  (polar<=c[zone]?accepted:rejected).push(item);
 }
 return {schema:'hair-mask-v012',parent:'skull',coordinate:'+Y inferior; -Z rear provisional',measured:false,visualApproved:false,parameters:c,counts,accepted,rejected,whorl:{azimuth:c.whorlAzimuth,polar:c.whorlPolar,strength:c.whorlStrength,appliedToGeometry:false}};
}
module.exports={DEFAULT,evaluate};
if(require.main===module)console.log(JSON.stringify(evaluate(),null,2));
