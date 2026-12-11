// 作業中／未採用／公開機能から未接続。
// Read-only player map display helpers. The editor geometry is the source of truth.
(function(root,factory){const common=typeof module==="object"&&module.exports;const api=factory(common?require("../hex-engine/adapters/readonly-editor-adapter.js"):root.ValdiaReadonlyEditorAdapter);if(common)module.exports=api;else root.ValdiaStageMapView=api})(typeof globalThis!=="undefined"?globalThis:this,function(A){
"use strict";
const G=A.GEOMETRY,scale=72/G.height,margin=9;
function origin(k){const [c,r]=k.split(",").map(Number);return [margin+(c*G.pitchX+(r%2)*G.oddRowOffsetX)*scale,margin+r*G.pitchY*scale]}
function center(k){const [x,y]=origin(k);return [x+G.width*scale/2,y+G.height*scale/2]}
function vertices(k){const [x,y]=origin(k);return G.vertices.map(([u,v])=>[x+u*scale,y+v*scale])}
function size(cols,rows){return {width:Math.max(600,Math.ceil(margin*2+(cols*G.pitchX+(rows>1?G.oddRowOffsetX:0))*scale)),height:Math.max(340,Math.ceil(margin*2+(G.height+(rows-1)*G.pitchY)*scale))}}
function contains(k,x,y){const pts=vertices(k);let sign=0;for(let i=0;i<pts.length;i++){const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length],v=(c-a)*(y-b)-(d-b)*(x-a);if(Math.abs(v)<1e-8)continue;const s=Math.sign(v);if(sign&&s!==sign)return false;sign=s}return true}
function pick(cols,rows,x,y){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const k=c+","+r;if(contains(k,x,y))return k}return null}
function overlay(svg,ranges,width,height,{steady=false}={}){
 svg.setAttribute("viewBox","0 0 "+width+" "+height);
 const ns="http://www.w3.org/2000/svg",frag=document.createDocumentFragment();
 for(const [kind,cells] of [["move",ranges.move],["attack",ranges.attack]])for(const k of cells){const p=document.createElementNS(ns,"polygon");p.setAttribute("points",vertices(k).map(v=>v.join(",")).join(" "));p.setAttribute("class","range-"+kind+(steady&&kind==="attack"?" range-steady":""));frag.append(p)}
 svg.replaceChildren(frag)
}

function cancelLevel({attack=false,move=false,selected=false,busy=false}={}){return busy?"none":attack?"attack":move?"move":selected?"selection":"system"}
function masterTiles(index,base){
 if(index?.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles))throw Error("マスター索引形式不正");
 const path=v=>typeof v==="string"&&!/[:\\?#%]/.test(v)&&!v.startsWith("/")&&v.split("/").every(s=>s&&s!=="."&&s!=="..")?new URL(v,base).href:"";
 const out=new Map();for(const t of [...index.tiles,...(index.archivedTiles??[])]){
  if(!t?.id||!["ground","decal","object"].includes(t.kind)||!path(t.image)||out.has(t.id))continue;
  out.set(t.id,{...t,image:path(t.image),...(t.animation?{animation:{...t.animation,frame2Src:path(t.animation.frame2Image)}}:{})})
 }return out
}
function placementBox(o,t){
 const road=o.layer==="decoration"&&t.type==="road",k=(Number(o.scale)||100)/100,baseScale=Number(t.baseScalePercent)>0?Math.max(10,Math.min(250,Number(t.baseScalePercent)))/100:1;
 const w=road?G.width*k:(Number(t.width)||240)*k*baseScale,h=road?w*(Number(t.height)||G.height)/(Number(t.width)||G.width):(Number(t.height)||240)*k*baseScale;
 const x=o.c*G.pitchX+(o.r%2)*G.oddRowOffsetX+(G.width-w)/2+(Number(o.offsetX)||0),y=o.r*G.pitchY+(road?(G.height-h)/2:G.height-h)+(Number(o.offsetY)||0);
 return {x,y,w,h,road}
}
function renderTerrain(svg,map,tiles,connection,w,h){
 const ns="http://www.w3.org/2000/svg",el=(name,attrs={},parent)=>{const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent?.append(n);return n};
 svg.setAttribute("viewBox","0 0 "+w+" "+h);
 const defs=el("defs"),world=el("g",{transform:"translate("+margin+" "+margin+") scale("+scale+")"}),night=map.view?.night===true,points=G.vertices.map(v=>v.join(",")).join(" ");
 const clip=el("clipPath",{id:"boardClip",clipPathUnits:"userSpaceOnUse"},defs),cellClip=el("clipPath",{id:"trialGroundClip"},defs);el("polygon",{points},cellClip);
 for(const [id,values] of [["nightTone","0.42 0 0 0 0  0 0.47 0 0 0  0 0 0.70 0.035 0  0 0 0 1 0"],["riverMoonTone","0.87 0 0 0 0.059137255  0 0.87 0 0 0.096352941  0 0 0.87 0 0.114196078  0 0 0 1 0"],["riverBankTone","0.48 0 0 0 0.014274510  0 0.48 0 0 0.042823529  0 0 0.48 0 0.071372549  0 0 0 1 0"]])el("feColorMatrix",{type:"matrix",values},el("filter",{id,"color-interpolation-filters":"sRGB"},defs));
 const ground=el("g",{},world),middle=el("g",{"clip-path":"url(#boardClip)"},world),connections=el("g",{},world),objects=el("g",{"clip-path":"url(#boardClip)"},world),missing=new Set();
 const tone=(n,t)=>{if(night&&!t?.lightSource)n.setAttribute("filter","url(#nightTone)");return n};
 function image(parent,t,x,y,w,h){const n=el("image",{href:t.image,x,y,width:w,height:h,preserveAspectRatio:t.kind==="ground"?"none":"xMidYMid meet"},parent);return tone(n,t)}
 for(let r=0;r<map.rows;r++)for(let c=0;c<map.cols;c++){
  const x=c*G.pitchX+(r%2)*G.oddRowOffsetX,y=r*G.pitchY,transform="translate("+x+" "+y+")",t=tiles.get(map.cells[c+","+r]),g=el("g",{transform},ground);
  el("polygon",{points,transform},clip);tone(el("polygon",{points,fill:t?.color||"#38473e"},g),t);
  if(t?.kind==="ground"){const layer=el("g",{"clip-path":"url(#trialGroundClip)"},g);image(layer,t,0,0,G.width,G.height)}else if(map.cells[c+","+r])missing.add(map.cells[c+","+r])
 }
 let connected=new Set();
 try{const report=connection?.render(connections,{cols:map.cols,rows:map.rows,cells:map.cells,objects:map.objects,tiles:[...tiles.values()],night},{boundedRiverJunctions:true,meshTolerance:1});if(report?.ok)connected=new Set(report.report.placements.map(p=>p.masterId+"@"+p.col+","+p.row));else connections.replaceChildren()}catch(_){connections.replaceChildren()}
 function placed(o,i,parent){
  const t=tiles.get(o.id);if(!t){missing.add(o.id);return}
  if(o.layer==="decoration"&&connected.has(o.id+"@"+o.c+","+o.r))return;
  const {x,y,w,h,road}=placementBox(o,t),cx=x+w/2,cy=y+h/2;
  const holder=el("g",{},parent);
  if(road){const cp=el("clipPath",{id:"trialRoad"+i,clipPathUnits:"userSpaceOnUse"},defs);el("polygon",{points,transform:"translate("+(o.c*G.pitchX+(o.r%2)*G.oddRowOffsetX)+" "+o.r*G.pitchY+")"},cp);holder.setAttribute("clip-path","url(#trialRoad"+i+")")}
  const g=el("g",{transform:"translate("+cx+" "+cy+") rotate("+(Number(o.rotation)||0)+") scale("+(o.flipX?-1:1)+" "+(o.flipY?-1:1)+") translate("+(-cx)+" "+(-cy)+")"},holder);
  if(t.lightEffect==="firefly"&&!night)return;
  if(Array.isArray(t.compositeParts)&&t.compositeParts.every(p=>tiles.has(p.id))){for(const p of t.compositeParts){const xx=x+p.x*w,yy=y+p.y*h,ww=p.w*w,hh=p.h*h,px=xx+ww/2,py=yy+hh/2,part=el("g",{transform:"translate("+px+" "+py+") rotate("+(Number(p.rotation)||0)+") scale("+(p.flipX?-1:1)+" "+(p.flipY?-1:1)+") translate("+(-px)+" "+(-py)+")"},g);image(part,tiles.get(p.id),xx,yy,ww,hh)}}else image(g,t,x,y,w,h)
 }
 (map.objects??[]).forEach((o,i)=>{if(o.layer==="decoration")placed(o,i,middle)});
 (map.objects??[]).forEach((o,i)=>{if(o.layer!=="decoration")placed(o,i,objects)});
 svg.replaceChildren(defs,world);return {missing:[...missing],connections:connected.size}
}

return {origin,center,vertices,size,pick,contains,overlay,cancelLevel,masterTiles,placementBox,renderTerrain};
});
