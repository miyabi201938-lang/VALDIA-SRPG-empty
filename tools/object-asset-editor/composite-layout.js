(function(root){
"use strict";
const W=513.4,H=592.777;
function rect(layer){
 const w=Number(layer.width),h=Number(layer.height),scale=Number(layer.scale),x=Number(layer.x),y=Number(layer.y);
 if(![w,h,scale,x,y].every(Number.isFinite)||w<1||h<1||w>1536||h>1536||scale<10||scale>250||Math.abs(x)>600||Math.abs(y)>600)throw Error("画像のサイズまたは位置が範囲外だよ");
 const width=w*scale/100,height=h*scale/100;
 return {x:W/2-width/2+x,y:H/2-height+y,width,height};
}
// Reflect about each part's own center: its placement and bounds stay fixed.
function flipMatrix(layer,r=rect(layer)){
 const sx=layer.flipX?-1:1,sy=layer.flipY?-1:1,angle=(Number(layer.rotation)||0)*Math.PI/180;
 const cos=Math.cos(angle),sin=Math.sin(angle),a=cos*sx,b=sin*sx,c=-sin*sy,d=cos*sy,cx=r.x+r.width/2,cy=r.y+r.height/2;
 return [a,b,c,d,cx-a*cx-c*cy,cy-b*cx-d*cy];
}
function svgTransform(layer,r=rect(layer)){
 return "matrix("+flipMatrix(layer,r).join(" ")+")";
}
function drawPart(ctx,layer,r,p){
 const x=(r.x-p.left)*p.density,y=(r.y-p.top)*p.density,width=r.width*p.density,height=r.height*p.density;
 const matrix=flipMatrix(layer,{x,y,width,height});
 ctx.save();
 try{ctx.transform(...matrix);ctx.drawImage(layer.image,x,y,width,height)}finally{ctx.restore()}
}
function plan(layers){
 if(!Array.isArray(layers)||layers.length<2||layers.length>3)throw Error("画像を2〜3枚選んでね");
 const rects=layers.map(rect);
 const bounds=rects.map((r,i)=>{const [a,b,c,d,e,f]=flipMatrix(layers[i],r),pts=[[r.x,r.y],[r.x+r.width,r.y],[r.x,r.y+r.height],[r.x+r.width,r.y+r.height]].map(([x,y])=>[a*x+c*y+e,b*x+d*y+f]);return {x:Math.min(r.x,...pts.map(p=>p[0])),y:Math.min(r.y,...pts.map(p=>p[1])),right:Math.max(r.x+r.width,...pts.map(p=>p[0])),bottom:Math.max(r.y+r.height,...pts.map(p=>p[1]))}});
 // Include a transparent one-unit border, and use even dimensions so
 // downsampling by 2 preserves exact logical placement and aspect ratio.
 const left=Math.floor(Math.min(...bounds.map(r=>r.x)))-2,top=Math.floor(Math.min(...bounds.map(r=>r.y)))-2;
 let width=Math.ceil(Math.max(...bounds.map(r=>r.right)))-left+2,height=Math.ceil(Math.max(...bounds.map(r=>r.bottom)))-top+2;
 width+=width%2;height+=height%2;
 const longest=Math.max(width,height),density=longest<=768?2:longest<=1536?1:longest<=3072?.5:0;
 if(!density)throw Error("合成範囲が大きすぎるよ。素材を縮小するか中心に寄せてね");
 const defaultOffsetX=left+width/2-W/2,defaultOffsetY=top+height-H;
 if(Math.abs(defaultOffsetX)>1536||Math.abs(defaultOffsetY)>1536)throw Error("合成位置が保存範囲外だよ");
 return {rects,left,top,width:width*density,height:height*density,density,baseScalePercent:100/density,defaultOffsetX,defaultOffsetY};
}
function dragPosition(startX,startY,dx,dy){const limit=v=>Math.max(-600,Math.min(600,Math.round(v)));return {x:limit(startX+dx),y:limit(startY+dy)}}
const api={W,H,rect,plan,flipMatrix,svgTransform,drawPart,dragPosition};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaCompositeLayout=api;
})(typeof globalThis!=="undefined"?globalThis:this);
