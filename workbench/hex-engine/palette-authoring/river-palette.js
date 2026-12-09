/* Workbench-only river palette authoring. Source masters are never modified. */
(function(root){
"use strict";
const templates=[
 ["decal-river-straight-composite","straight","直線"],
 ["decal-river-curve-w-se","curve","カーブ"],
 ["decal-river-junction-3way","junction","三方向分岐"]
];
function buildRiverSet(library,{name,key,texture,secondTexture=null,frameMs=500,water=240,left=30,right=30}){
 if(typeof name!=="string"||!name.trim()||name.length>60)throw Error("素材名を1〜60文字で入力してね");
 if(!/^[a-z0-9-]{1,60}$/.test(key))throw Error("素材IDが不正だよ");
 if(typeof texture!=="string"||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(texture)||texture.length>800000)throw Error("512×128のPNG画像を使ってね（600KB以下）");
 if(secondTexture!==null&&(!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(secondTexture)||secondTexture.length>800000||!Number.isInteger(frameMs)||frameMs<200||frameMs>5000))throw Error("2枚目のPNGまたは切替時間を確認してね");
 const ids=new Set(library.tiles.map(t=>t.id));
 return templates.map(([sourceId,suffix,label])=>{
  const source=library.tiles.find(t=>t.id===sourceId),id="decal-river-custom-"+key+"-"+suffix;
  if(!source||ids.has(id))throw Error("基準素材がないか、同じIDが登録済みだよ");
  const tile=root.ValdiaRiverWidth.withRiverWidths(source,{water,left,right}),m=tile.connection.material;
  for(const band of ["leftBankMaterial","waterMaterial","rightBankMaterial"])m[band].textureImage=texture;
  if(secondTexture){m.waterMaterial.frame2TextureImage=secondTexture;m.waterMaterial.frameMs=frameMs}else{delete m.waterMaterial.frame2TextureImage;delete m.waterMaterial.frameMs}
  m.materialSource="custom-river-"+key;
  delete tile.image;delete tile.src;delete tile.dataUrl;delete tile.animation;
  return {...tile,id,name:name.trim()+"・"+label,sourceName:"river-texture-512x128.png",addedAt:new Date().toISOString(),workbenchCandidate:true};
 });
}
function previewState(tiles,tile,engine,base){
 const geometry=engine.createGeometry({...base.GEOMETRY,orientation:"odd-r"});
 const c=2,r=2,objects=[{id:tile.id,c,r,layer:"decoration",rotation:0,scale:100,offsetX:0,offsetY:0}];
 if(tile.connection.junction){
  const straight=tiles.find(t=>!t.connection.junction&&t.id.endsWith("-straight"));
  const names=["NE","E","SE","SW","W","NW"],directionNames=["upperRight","right","lowerRight","lowerLeft","left","upperLeft"];
  for(const port of tile.connection.ports){
   const d=names.indexOf(port.direction),neighbor=geometry.neighbor(c,r,directionNames[d]);
   const angle=Math.atan2(port.y-geometry.height/2,port.x-geometry.width/2)*180/Math.PI;
   objects.push({id:straight.id,c:neighbor.col,r:neighbor.row,layer:"decoration",rotation:Math.round(angle/60)*60,scale:100,offsetX:0,offsetY:0});
  }
 }
 return {state:{cols:5,rows:5,cells:{},tiles,objects},origin:geometry.origin(c,r),geometry};
}
// Lightweight palette thumbnails. The map editor still uses the full
// connection runtime. Avoid thousands of SVG patterns in a Safari image.
function thumbnailPaths(tile){
 const c=tile.connection,w=c.logicalCanvas.width,h=c.logicalCanvas.height;
 const center={x:w/2,y:h/2};
 if(c.junction)return c.ports.map(p=>[center,{x:p.x,y:p.y}]);
 const points=c.centerline;
 const n=Math.min(24,points.length-1);
 return [Array.from({length:n+1},(_,i)=>points[Math.round(i*(points.length-1)/n)])];
}
function paintBand(ctx,mesh,atlas){
 if(!mesh)return;
 const period=atlas.width,height=atlas.height,pattern=ctx.createPattern(atlas,"repeat-x");
 if(!pattern)throw Error("河川テクスチャを描画できなかったよ");
 for(let i=0;i<mesh.indices.length;i+=3){
  const q=mesh.indices.slice(i,i+3).map(j=>mesh.vertices[j]),p=q.map(v=>({x:v.u*period,y:v.v*height}));
  const x1=p[1].x-p[0].x,y1=p[1].y-p[0].y,x2=p[2].x-p[0].x,y2=p[2].y-p[0].y,det=x1*y2-x2*y1;
  if(Math.abs(det)<1e-9)continue;
  const u1=q[1].x-q[0].x,v1=q[1].y-q[0].y,u2=q[2].x-q[0].x,v2=q[2].y-q[0].y;
  const A=(u1*y2-u2*y1)/det,B=(v1*y2-v2*y1)/det,C=(u2*x1-u1*x2)/det,D=(v2*x1-v1*x2)/det;
  ctx.save();ctx.beginPath();ctx.moveTo(q[0].x,q[0].y);ctx.lineTo(q[1].x,q[1].y);ctx.lineTo(q[2].x,q[2].y);ctx.closePath();ctx.clip();
  ctx.transform(A,B,C,D,q[0].x-A*p[0].x-C*p[0].y,q[0].y-B*p[0].x-D*p[0].y);
  const lo=Math.floor(Math.min(...p.map(v=>v.x)))-1,hi=Math.ceil(Math.max(...p.map(v=>v.x)))+1;
  ctx.fillStyle=pattern;ctx.fillRect(lo,0,hi-lo,height);ctx.restore();
 }
}
function makeBandAtlas(image,material){
 const crop=material.textureCrop,w=Number(crop.width),h=Number(crop.height),mirror=material.textureRepeatMode==="mirror-x";
 const atlas=document.createElement("canvas");atlas.width=w*(mirror?2:1);atlas.height=h;
 const ac=atlas.getContext("2d");if(!ac)throw Error("テクスチャ処理領域を確保できなかったよ");
 ac.drawImage(image,crop.x,crop.y,w,h,0,0,w,h);
 if(mirror){ac.translate(w*2,0);ac.scale(-1,1);ac.drawImage(image,crop.x,crop.y,w,h,0,0,w,h)}
 return atlas;
}
function preview(tiles,tile,image){
 const c=tile.connection,m=c.material,engine=root.ValdiaHexTerrain,w=c.logicalCanvas.width,h=c.logicalCanvas.height;
 if(!image||!engine)throw Error("河川画像が読み込まれていないよ");
 const canvas=document.createElement("canvas");canvas.width=Math.ceil(w);canvas.height=Math.ceil(h);
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("プレビュー用領域を確保できなかったよ");
 const profile=engine.createRiverProfile({waterWidth:m.waterWidth,leftBankWidth:m.leftBankWidth,rightBankWidth:m.rightBankWidth,waterMaterial:m.waterMaterial,leftBankMaterial:m.leftBankMaterial,rightBankMaterial:m.rightBankMaterial});
 const paths=thumbnailPaths(tile),meshes=paths.map(samples=>engine.buildRiverTexturedMeshes(samples,profile,{miterLimit:2.5,fadeLength:0}));
 const bands=["leftBank","rightBank","water"],atlas=Object.fromEntries(bands.map(key=>[key,makeBandAtlas(image,profile.materials[key])]));
 // Match the hex outline and draw water after both banks.
 ctx.save();ctx.beginPath();const vertices=[[w/2,0],[w,h/4],[w,h*3/4],[w/2,h],[0,h*3/4],[0,h/4]];
 vertices.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
 for(const key of bands){
  // Solid underlay from the selected texture closes tiny canvas triangle seams.
  const ac=atlas[key].getContext("2d"),pixel=ac.getImageData(Math.floor(atlas[key].width/4),Math.floor(atlas[key].height/2),1,1).data;
  ctx.fillStyle="rgba("+pixel[0]+","+pixel[1]+","+pixel[2]+","+pixel[3]/255+")";
  for(const group of meshes){
   const mesh=group[key],outline=mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right));
   ctx.beginPath();outline.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();
  }
  for(const group of meshes)paintBand(ctx,group[key],atlas[key]);
 }
 if(c.junction){
  // Small continuous water patch for the thumbnail only; no full-network SVG.
  const radius=m.waterWidth*.48,patch=document.createElement("canvas");patch.width=patch.height=Math.ceil(radius*2.4);
  const pc=patch.getContext("2d"),half=patch.width/2,crop=m.waterMaterial.textureCrop,side=Math.min(crop.width,crop.height);
  pc.drawImage(image,crop.x+(crop.width-side)/2,crop.y+(crop.height-side)/2,side,side,0,0,patch.width,patch.height);
  pc.globalCompositeOperation="destination-in";const g=pc.createRadialGradient(half,half,radius*.65,half,half,radius);g.addColorStop(0,"#fff");g.addColorStop(1,"rgba(255,255,255,0)");pc.fillStyle=g;pc.fillRect(0,0,patch.width,patch.height);
  ctx.drawImage(patch,w/2-half,h/2-half);
 }
 ctx.restore();return canvas.toDataURL("image/png");
}
const api={buildRiverSet,previewState,thumbnailPaths,preview};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaRiverPalette=api;
})(typeof globalThis!=="undefined"?globalThis:this);
