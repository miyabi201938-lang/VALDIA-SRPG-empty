/* Workbench-only river palette authoring. Source masters are never modified. */
(function(root){
"use strict";
const templates=[
 ["decal-river-straight-composite","straight","直線"],
 ["decal-river-curve-w-se","curve","カーブ"],
 ["decal-river-junction-3way","junction","三方向分岐"]
];
function buildRiverSet(library,{name,key,texture,water=240,left=30,right=30}){
 if(typeof name!=="string"||!name.trim()||name.length>60)throw Error("素材名を1〜60文字で入力してね");
 if(!/^[a-z0-9-]{1,60}$/.test(key))throw Error("素材IDが不正だよ");
 if(typeof texture!=="string"||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(texture)||texture.length>800000)throw Error("512×128のPNG画像を使ってね（600KB以下）");
 const ids=new Set(library.tiles.map(t=>t.id));
 return templates.map(([sourceId,suffix,label])=>{
  const source=library.tiles.find(t=>t.id===sourceId),id="decal-river-custom-"+key+"-"+suffix;
  if(!source||ids.has(id))throw Error("基準素材がないか、同じIDが登録済みだよ");
  const tile=root.ValdiaRiverWidth.withRiverWidths(source,{water,left,right}),m=tile.connection.material;
  for(const band of ["leftBankMaterial","waterMaterial","rightBankMaterial"])m[band].textureImage=texture;
  m.materialSource="custom-river-"+key;
  delete tile.image;delete tile.src;delete tile.dataUrl;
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
async function preview(tiles,tile){
 const {state,origin,geometry}=previewState(tiles,tile,root.ValdiaHexTerrain,root.ValdiaReadonlyEditorAdapter);
 const NS="http://www.w3.org/2000/svg",make=n=>document.createElementNS(NS,n),svg=make("svg");
 const w=Math.ceil(geometry.width),h=Math.ceil(geometry.height);
 svg.setAttribute("width",w);svg.setAttribute("height",h);svg.setAttribute("viewBox",[origin.x,origin.y,geometry.width,geometry.height].join(" "));
 const defs=make("defs"),clip=make("clipPath"),polygon=make("polygon");
 clip.setAttribute("id","boardClip");clip.setAttribute("clipPathUnits","userSpaceOnUse");
 polygon.setAttribute("points",geometry.vertices.map(p=>[p.x+origin.x,p.y+origin.y].join(",")).join(" "));
 clip.append(polygon);defs.append(clip);svg.append(defs);
 const report=root.ValdiaHexConnectionRuntime.render(svg,state);
 if(!report.ok||!report.report.ok||(tile.connection.junction&&!report.report.junctionNetworks.some(n=>n.network)))throw Error("河川の接続プレビューを生成できなかったよ");
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"}));
 try{
  const im=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error("プレビューの画像化に失敗したよ"));img.src=url});
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("プレビュー用領域を確保できなかったよ");
  ctx.drawImage(im,0,0,w,h);return canvas.toDataURL("image/png");
 }finally{URL.revokeObjectURL(url)}
}
const api={buildRiverSet,previewState,preview};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaRiverPalette=api;
})(typeof globalThis!=="undefined"?globalThis:this);
