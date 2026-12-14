/* Production-only 2D rigid socket adapter for visible original-art armor.
   The anchor and angle must be measured/projected from a real FK frame.
   No inferred texture, hidden surface, or approval is produced. */
(function(root){"use strict";
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function socket(rest,pose,gain=1){
 if(!rest||!pose||!valid(rest.anchor)||!valid(pose.anchor)||!Number.isFinite(rest.angle)||!Number.isFinite(pose.angle)||!Number.isFinite(gain)||gain<=0)throw Error("invalid measured FK socket");
 const angle=pose.angle-rest.angle,dx=(pose.anchor[0]-rest.anchor[0])*gain,dy=(pose.anchor[1]-rest.anchor[1])*gain;
 return {origin:rest.anchor.slice(),translation:[dx,dy],angle,source:"projected-FK",gain};
}
function transformPoint(p,s){
 if(!valid(p)||!s||!valid(s.origin)||!valid(s.translation)||!Number.isFinite(s.angle))throw Error("invalid rigid transform");
 const c=Math.cos(s.angle),q=Math.sin(s.angle),x=p[0]-s.origin[0],y=p[1]-s.origin[1];
 return [s.origin[0]+s.translation[0]+c*x-q*y,s.origin[1]+s.translation[1]+q*x+c*y];
}
function transformPolygon(poly,s){if(!Array.isArray(poly)||poly.length<3)throw Error("invalid polygon");return poly.map(p=>transformPoint(p,s));}
function sampleInverse(dstX,dstY,s){
 if(!s||!valid(s.origin)||!valid(s.translation)||!Number.isFinite(s.angle))throw Error("invalid rigid transform");
 const c=Math.cos(s.angle),q=Math.sin(s.angle),x=dstX-s.origin[0]-s.translation[0],y=dstY-s.origin[1]-s.translation[1];
 return [s.origin[0]+c*x+q*y,s.origin[1]-q*x+c*y];
}
function renderNearest(src,s){
 if(!src||!Number.isInteger(src.width)||!Number.isInteger(src.height)||src.width<1||src.height<1||!src.data||src.data.length!==src.width*src.height*4)throw Error("invalid source RGBA");
 const {width:w,height:h}=src,out=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const [u,v]=sampleInverse(x,y,s),ix=Math.round(u),iy=Math.round(v);
 if(ix<0||ix>=w||iy<0||iy>=h)continue;
 const j=(y*w+x)*4,i=(iy*w+ix)*4;for(let k=0;k<4;k++)out[j+k]=src.data[i+k];
 }
 return {width:w,height:h,data:out};
}
root.MiraFieldRigidSocketV001={socket,transformPoint,transformPolygon,sampleInverse,renderNearest};
})(typeof globalThis!=="undefined"?globalThis:this);
