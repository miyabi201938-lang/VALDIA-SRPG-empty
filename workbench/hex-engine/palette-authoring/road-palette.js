/* Workbench only: unapproved road-palette generator. No live editor changes. */
(function(root){
"use strict";
const templates=[
 ["decal-road-reference-440x560","straight","直線"],
 ["decal-road-curve-w-se-provisional","curve","カーブ"],
 ["decal-road-junction-3way","junction","三方向分岐"]
];
// Fade only across the road width, never along the connected ends.
// Mirrored horizontal repeats preserve the same edge at the join.
function edgeAlpha(x,y,w=512,h=128,feather=22){
 const u=x/Math.max(1,w-1);
 const wave=2.6*Math.cos(u*Math.PI*8)+1.8*Math.cos(u*Math.PI*22)+.9*Math.cos(u*Math.PI*46);
 const other=2.3*Math.cos(u*Math.PI*12+.8)+1.7*Math.cos(u*Math.PI*26+1.4);
 const top=Math.max(3,feather+wave),bottom=Math.max(3,feather+other);
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 return smooth(y/top)*smooth((h-1-y)/bottom);
}
function prepareTexture(image,{trim=16,soft=true}={}){
 if(image.width!==512||image.height!==128)throw Error("画像サイズを512×128pxにしてね");
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("画像処理を開始できなかったよ");
 if(!Number.isInteger(trim)||trim<0||trim>24)throw Error("縁の削減量は0〜24pxで指定してね");
 // Crop equally in both axes to keep the source artwork aspect ratio.
 // This is an optional texture edit, not a change to any geometry or port.
 const h=128-2*trim,w=4*h;
 ctx.drawImage(image,(512-w)/2,trim,w,h,0,0,512,128);
 if(!soft)return canvas;
 const feather=trim>0?12:22;
 const pixels=ctx.getImageData(0,0,512,128);
 for(let y=0;y<128;y++)for(let x=0;x<512;x++){
  const i=(y*512+x)*4+3;
  pixels.data[i]=Math.round(pixels.data[i]*edgeAlpha(x,y,512,128,feather));
 }
 ctx.putImageData(pixels,0,0);return canvas;
}
function softenEdges(image){return prepareTexture(image,{trim:0,soft:true})}
function buildRoadSet(library,{name,key,texture,width=260}){
 if(typeof name!=="string"||!name.trim()||name.length>60)throw Error("素材名を1〜60文字で入力してね");
 if(!/^[a-z0-9-]{1,60}$/.test(key))throw Error("素材IDが不正だよ");
 if(typeof texture!=="string"||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(texture)||texture.length>800000)throw Error("512×128のPNG画像を使ってね（600KB以下）");
 if(!Number.isFinite(width)||width<40||width>280)throw Error("道幅は40〜280の範囲で指定してね");
 const ids=new Set(library.tiles.map(t=>t.id));
 return templates.map(([sourceId,suffix,label])=>{
  const source=library.tiles.find(t=>t.id===sourceId),id="decal-road-custom-"+key+"-"+suffix;
  if(!source?.connection||ids.has(id))throw Error("基準素材がないか、同じIDが登録済みだよ");
  const connection=JSON.parse(JSON.stringify(source.connection));
  connection.ports.forEach(p=>p.bodyWidth=width);
  connection.material={bodyWidth:width,textureImage:texture,textureWidthPx:512,textureHeightPx:128,textureCrop:{x:0,y:0,width:512,height:128},sourceWidth:512,sourceHeight:128,textureRepeatMode:"mirror-x",textureRepeatLength:width*8,materialSource:"custom-road-"+key};
  return {id,name:name.trim()+"・"+label,type:"road",kind:"decal",size:"medium",width:source.width,height:source.height,color:"#987348",connection,addedAt:new Date().toISOString(),workbenchCandidate:true};
 });
}
function preview(tile,image,engine){
 const c=tile.connection,w=c.logicalCanvas.width,h=c.logicalCanvas.height,width=c.material.bodyWidth;
 const canvas=document.createElement("canvas");canvas.width=Math.ceil(w);canvas.height=Math.ceil(h);
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("画像描画を開始できなかったよ");
 const atlas=document.createElement("canvas");atlas.width=1024;atlas.height=128;const ac=atlas.getContext("2d");
 ac.drawImage(image,0,0,512,128);ac.translate(1024,0);ac.scale(-1,1);ac.drawImage(image,0,0,512,128);
 const pattern=ctx.createPattern(atlas,"repeat-x");if(!pattern)throw Error("道路の模様を作れなかったよ");
 const center={x:w/2,y:h/2};
 const paths=c.junction?c.ports.map(p=>[center,{x:p.x,y:p.y}]):[c.centerline];
 function paint(mesh){
  for(let i=0;i<mesh.indices.length;i+=3){
   const [a,b,d]=mesh.indices.slice(i,i+3).map(j=>mesh.vertices[j]);
   const p=[a,b,d].map(v=>({x:v.u*1024,y:v.v*128})),q=[a,b,d];
   const x1=p[1].x-p[0].x,y1=p[1].y-p[0].y,x2=p[2].x-p[0].x,y2=p[2].y-p[0].y,det=x1*y2-x2*y1;
   if(Math.abs(det)<1e-9)continue;
   const u1=q[1].x-q[0].x,v1=q[1].y-q[0].y,u2=q[2].x-q[0].x,v2=q[2].y-q[0].y;
   const A=(u1*y2-u2*y1)/det,B=(v1*y2-v2*y1)/det,C=(u2*x1-u1*x2)/det,D=(v2*x1-v1*x2)/det;
   ctx.save();ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.clip();
   ctx.setTransform(A,B,C,D,a.x-A*p[0].x-C*p[0].y,a.y-B*p[0].x-D*p[0].y);
   ctx.fillStyle=pattern;ctx.fillRect(Math.floor(Math.min(...p.map(v=>v.x)))-1,0,Math.ceil(Math.max(...p.map(v=>v.x))-Math.min(...p.map(v=>v.x)))+3,128);ctx.restore();
  }
 }
 for(const samples of paths)paint(engine.buildTexturedRibbonMesh({samples},width,{textureWidthPx:512,textureHeightPx:128,repeatLength:width*8}));
 // Standalone junction thumbnail only; connected maps use the actual shared runtime.
 if(c.junction){
  // One continuous crop from the soil, feathered at the edge.
  const patch=document.createElement("canvas");patch.width=patch.height=Math.ceil(width*1.5);
  const pc=patch.getContext("2d"),half=patch.width/2,radius=width*.6;
  pc.drawImage(image,228,36,56,56,0,0,patch.width,patch.height);
  pc.globalCompositeOperation="destination-in";
  const fade=pc.createRadialGradient(half,half,radius*.65,half,half,radius);
  fade.addColorStop(0,"rgba(0,0,0,1)");fade.addColorStop(1,"rgba(0,0,0,0)");
  pc.fillStyle=fade;pc.fillRect(0,0,patch.width,patch.height);
  ctx.drawImage(patch,center.x-half,center.y-half);
 }
 return canvas.toDataURL("image/png");
}
const api={buildRoadSet,preview,edgeAlpha,softenEdges,prepareTexture};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaRoadPalette=api;
})(typeof globalThis!=="undefined"?globalThis:this);
