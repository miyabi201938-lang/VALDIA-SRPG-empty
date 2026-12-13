'use strict';
// v015: explicit 2D landmark calibration; never claims approved-art measurements.
const {project}=require('./hair_projection_v013');
function fit(view,landmarks){
 if(!['front','back','left','right'].includes(view))throw Error('invalid view');
 if(!Array.isArray(landmarks)||landmarks.length<3)throw Error('three or more paired landmarks required');
 const ids=new Set(),s={x:0,y:0,u:0,v:0,xx:0,xy:0,yy:0,xu:0,yu:0,xv:0,yv:0};
 for(const p of landmarks){
  if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||![p.model,p.pixel].every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)))throw Error('invalid or duplicate landmark');
  ids.add(p.id);const [x,y]=p.model,[u,v]=p.pixel;
  s.x+=x;s.y+=y;s.u+=u;s.v+=v;s.xx+=x*x;s.xy+=x*y;s.yy+=y*y;s.xu+=x*u;s.yu+=y*u;s.xv+=x*v;s.yv+=y*v;
 }
 const n=landmarks.length,mx=s.x/n,my=s.y/n,mu=s.u/n,mv=s.v/n;
 const a=s.xx-n*mx*mx,b=s.xy-n*mx*my,c=s.yy-n*my*my,det=a*c-b*b;
 if(det<=1e-12*Math.max(1,a*c))throw Error('collinear landmarks');
 const ax=((s.xu-n*mx*mu)*c-(s.yu-n*my*mu)*b)/det,bx=((s.yu-n*my*mu)*a-(s.xu-n*mx*mu)*b)/det;
 const ay=((s.xv-n*mx*mv)*c-(s.yv-n*my*mv)*b)/det,by=((s.yv-n*my*mv)*a-(s.xv-n*mx*mv)*b)/det;
 const tx=mu-ax*mx-bx*my,ty=mv-ay*mx-by*my;
 if(!Number.isFinite(tx+ty+ax+bx+ay+by)||Math.abs(ax*by-bx*ay)<1e-12)throw Error('degenerate transform');
 const errors=landmarks.map(p=>Math.hypot(ax*p.model[0]+bx*p.model[1]+tx-p.pixel[0],ay*p.model[0]+by*p.model[1]+ty-p.pixel[1]));
 return {schema:'hair-art-landmarks-v015',view,pairedLandmarks:n,affine:[ax,bx,tx,ay,by,ty],rmsPixel:Math.sqrt(errors.reduce((v,e)=>v+e*e,0)/n),maxErrorPixel:Math.max(...errors),mirrored:ax*by-bx*ay<0,measuredFromApprovedArt:false,visualApproved:false};
}
function overlay(view,landmarks){
 const alignment=fit(view,landmarks),v=project().views[view],[a,b,tx,c,d,ty]=alignment.affine;
 const map=p=>[a*p.x+b*p.y+tx,c*p.x+d*p.y+ty];
 return {alignment,roots:v.roots.map(p=>({id:p.id,allowed:p.allowed,visible:p.visible,pixel:map(p)})),whorlPixel:map(v.whorl)};
}
module.exports={fit,overlay};
