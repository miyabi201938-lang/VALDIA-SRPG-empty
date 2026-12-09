(function(root){
"use strict";
const W=513.4,H=592.777;
function rect(layer){
 const w=Number(layer.width),h=Number(layer.height),scale=Number(layer.scale),x=Number(layer.x),y=Number(layer.y);
 if(![w,h,scale,x,y].every(Number.isFinite)||w<1||h<1||w>1536||h>1536||scale<10||scale>250||Math.abs(x)>600||Math.abs(y)>600)throw Error("画像のサイズまたは位置が範囲外だよ");
 const width=w*scale/100,height=h*scale/100;
 return {x:W/2-width/2+x,y:H/2-height+y,width,height};
}
function plan(layers){
 if(!Array.isArray(layers)||layers.length<2||layers.length>3)throw Error("画像を2〜3枚選んでね");
 const rects=layers.map(rect);
 // Include a transparent one-unit border, and use even dimensions so
 // downsampling by 2 preserves exact logical placement and aspect ratio.
 const left=Math.floor(Math.min(...rects.map(r=>r.x)))-2,top=Math.floor(Math.min(...rects.map(r=>r.y)))-2;
 let width=Math.ceil(Math.max(...rects.map(r=>r.x+r.width)))-left+2,height=Math.ceil(Math.max(...rects.map(r=>r.y+r.height)))-top+2;
 width+=width%2;height+=height%2;
 const longest=Math.max(width,height),density=longest<=768?2:longest<=1536?1:longest<=3072?.5:0;
 if(!density)throw Error("合成範囲が大きすぎるよ。素材を縮小するか中心に寄せてね");
 const defaultOffsetX=left+width/2-W/2,defaultOffsetY=top+height-H;
 if(Math.abs(defaultOffsetX)>1536||Math.abs(defaultOffsetY)>1536)throw Error("合成位置が保存範囲外だよ");
 return {rects,left,top,width:width*density,height:height*density,density,baseScalePercent:100/density,defaultOffsetX,defaultOffsetY};
}
const api={W,H,rect,plan};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaCompositeLayout=api;
})(typeof globalThis!=="undefined"?globalThis:this);
