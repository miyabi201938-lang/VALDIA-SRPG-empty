(function(root){
"use strict";
const NS="http://www.w3.org/2000/svg";
function polygonFromMesh(mesh){
 if(!mesh||!Array.isArray(mesh.sections)||mesh.sections.length<2)return null;
 return mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right));
}
// Road end treatment is display-only. Keep ports and original mesh immutable.
// A short taper plus a continuous SVG luminance mask avoids a flat cut.
function terminalRoadMesh(mesh,start,end){
 if(!mesh?.sections||mesh.sections.length<2||!mesh.width||!mesh.totalLength||(!start&&!end))return mesh;
 const fade=Math.min(mesh.width*1.8,mesh.totalLength*.28),smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const sections=mesh.sections.map(s=>{const t=Math.min(start?smooth(s.distance/fade):1,end?smooth((mesh.totalLength-s.distance)/fade):1),scale=.38+.62*t;const edge=p=>({x:s.center.x+(p.x-s.center.x)*scale,y:s.center.y+(p.y-s.center.y)*scale});return {...s,left:edge(s.left),right:edge(s.right),offset:s.offset*scale}});
 const vertices=mesh.vertices.map((v,i)=>({...v,...sections[Math.floor(i/2)][i%2?"right":"left"]}));
 return {...mesh,sections,vertices,terminalFade:fade};
}
function roadEndMask(surface,mesh,start,end,prefix){
 if(!mesh?.terminalFade)return;
 const sections=mesh.sections,fade=mesh.terminalFade,w=mesh.width,pts=sections.flatMap(s=>[s.left,s.right]);
 const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),pad=w*2,x=Math.min(...xs)-pad,y=Math.min(...ys)-pad,ww=Math.max(...xs)-x+pad,hh=Math.max(...ys)-y+pad;
 const make=(tag,attrs)=>{const node=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node};
 const defs=make("defs",{}),id=prefix+"-terminal-mask",mask=make("mask",{id,maskUnits:"userSpaceOnUse",maskContentUnits:"userSpaceOnUse",x,y,width:ww,height:hh,"mask-type":"luminance"});
 mask.append(make("rect",{x,y,width:ww,height:hh,fill:"white"}));
 for(const [active,atStart] of [[start,true],[end,false]])if(active){
  const a=sections[atStart?0:sections.length-1].center,b=sections[atStart?1:sections.length-2].center,angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
  const gid=id+(atStart?"-start":"-end"),gradient=make("linearGradient",{id:gid,gradientUnits:"userSpaceOnUse",x1:0,y1:0,x2:fade,y2:0});
  for(const [offset,opacity] of [[0,1],[.2,.94],[.5,.5],[.8,.06],[1,0]])gradient.append(make("stop",{offset,"stop-color":"black","stop-opacity":opacity}));
  defs.append(gradient);mask.append(make("rect",{x:-w*.25,y:-w*.8,width:fade+w*.25,height:w*1.6,fill:"url(#"+gid+")",transform:"translate("+a.x+" "+a.y+") rotate("+angle+")"}));
 }
 defs.append(mask);surface.append(defs);surface.setAttribute("mask","url(#"+id+")");surface.setAttribute("data-road-terminal",start&&end?"both":start?"start":"end");
}
function escapeXml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));}
function affine(source,dest){
 const [p0,p1,p2]=source,[q0,q1,q2]=dest;
 const dx1=p1.x-p0.x,dy1=p1.y-p0.y,dx2=p2.x-p0.x,dy2=p2.y-p0.y;
 const det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-9)return null;
 const ux1=q1.x-q0.x,uy1=q1.y-q0.y,ux2=q2.x-q0.x,uy2=q2.y-q0.y;
 const a=(ux1*dy2-ux2*dy1)/det,c=(ux2*dx1-ux1*dx2)/det;
 const b=(uy1*dy2-uy2*dy1)/det,d=(uy2*dx1-uy1*dx2)/det;
 return {a,b,c,d,e:q0.x-a*p0.x-c*p0.y,f:q0.y-b*p0.x-d*p0.y};
}
function makeRepeatedTexture(source,material,maxU){
 const crop=material.textureCrop||{x:0,y:0,width:material.textureWidthPx,height:material.textureHeightPx};
 const w=Number(material.textureWidthPx),h=Number(material.textureHeightPx);
 if(!source||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return null;
 const mirror=material.textureRepeatMode==="mirror-x",periodW=mirror?w*2:w;
 const count=Math.max(1,Math.ceil(maxU)+1),totalW=count*periodW;
 let resolved=source;try{resolved=new URL(source,document.baseURI).href}catch(_e){}
 const href=escapeXml(resolved);
 const tile='<svg x="0" y="0" width="'+w+'" height="'+h+'" viewBox="'+crop.x+' '+crop.y+' '+crop.width+' '+crop.height+'" preserveAspectRatio="none"><image href="'+href+'" x="0" y="0" width="'+(material.sourceWidth||440)+'" height="'+(material.sourceHeight||560)+'" preserveAspectRatio="none"/></svg>';
 const mirrorTile=mirror?'<g transform="translate('+periodW+' 0) scale(-1 1)">'+tile+'</g>':'';
 const svg='<svg xmlns="'+NS+'" width="'+totalW+'" height="'+h+'" viewBox="0 0 '+totalW+' '+h+'"><defs><pattern id="p" patternUnits="userSpaceOnUse" width="'+periodW+'" height="'+h+'">'+tile+mirrorTile+'</pattern></defs><rect width="'+totalW+'" height="'+h+'" fill="url(#p)"/></svg>';
 return {href:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg),width:totalW,height:h};
}
// Clip each repeat to its own crop. Without a viewport, the full source
// image can overpaint the opposite mirrored half (especially hub/bank crops).
// Accept both legacy inline PNGs and the paired, resolved PNG files in
// the shared river library. Never treat arbitrary URLs as animation frames.
function riverSecondFrame(first,second){
 if(typeof second!=="string")return null;
 if(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]*$/.test(second))return second.length<=8*1024*1024?second:null;
 try{
  const a=new URL(first,document.baseURI),b=new URL(second,document.baseURI);
  if(!/^https?:$/.test(a.protocol)||b.origin!==a.origin||a.username||a.password||b.username||b.password||a.search||b.search||a.hash||b.hash)return null;
  const pattern=/\/maps\/terrain\/masters\/decoration\/decal-river-custom-[a-z0-9-]+\.png$/;
  if(!pattern.test(a.pathname)||!pattern.test(b.pathname))return null;
  const texturePair=a.pathname.replace(/-texture-(?!f2-)/,"-texture-f2-");
  const previewPair=a.pathname.replace(/\.png$/,"-f2.png");
  if(!(texturePair!==a.pathname&&b.pathname===texturePair)&&b.pathname!==previewPair)return null;
  return b.href;
 }catch(_e){return null}
}
function markRiverAnimation(node,first,second,ms){
 if(!Number.isInteger(ms)||ms<200||ms>5000)return;
 second=riverSecondFrame(first,second);if(!second)return;
 node.setAttribute("data-river-animation","true");
 // JS metadata, not extra serialized image attributes in the SVG export.
 node.valdiaRiverAnimation={first,second,ms};
}
function markRiverNight(node,tone,night){
 if(!tone)return node;
 node.setAttribute("data-river-night",tone);
 if(night)node.setAttribute("filter","url(#nightTone)");
 return node;
}
function riverTone(prefix){return prefix.startsWith("river-")?(prefix.includes("water")?"water":"bank"):null}
// Filter the finished river ribbon, never the nested source texture.
function riverSurface(parent,prefix,night){
 const tone=riverTone(prefix);if(!tone)return parent;
 const surface=document.createElementNS(NS,"g");
 surface.setAttribute("data-river-night-surface",prefix);
 markRiverNight(surface,tone,night);parent.append(surface);return surface;
}
function appendCroppedRepeat(parent,href,crop,sourceWidth,sourceHeight,tileWidth,tileHeight,mirror,material,tone,night){
 const makeTile=()=>{
  const viewport=document.createElementNS(NS,"svg");
  viewport.setAttribute("x","0");viewport.setAttribute("y","0");
  viewport.setAttribute("width",String(tileWidth));viewport.setAttribute("height",String(tileHeight));
  viewport.setAttribute("viewBox",[Number(crop.x)||0,Number(crop.y)||0,Number(crop.width),Number(crop.height)].join(" "));
  viewport.setAttribute("preserveAspectRatio","none");viewport.setAttribute("overflow","hidden");
  const image=document.createElementNS(NS,"image");image.setAttribute("href",href);
  image.setAttribute("x","0");image.setAttribute("y","0");
  image.setAttribute("width",String(sourceWidth));image.setAttribute("height",String(sourceHeight));
  image.setAttribute("preserveAspectRatio","none");markRiverAnimation(image,href,material?.frame2TextureImage,material?.frameMs);viewport.append(image);return viewport;
 };
 parent.append(makeTile());
 if(mirror){
  const reflected=document.createElementNS(NS,"g");
  reflected.setAttribute("transform","translate("+(2*tileWidth)+" 0) scale(-1 1)");
  reflected.append(makeTile());parent.append(reflected);
 }
}
// Display-only reduction: keep both ribbon edges within a bounded error
// of the original UV-parametrized mesh. Preserve all fading sections.
function simplifyDisplayMesh(mesh,tolerance){
 if(!(tolerance>0)||!mesh?.sections||mesh.sections.length<3||mesh.vertices.length!==mesh.sections.length*2)return mesh;
 const s=mesh.sections,keep=new Set([0,s.length-1]);
 // Retain the complete fading interval and the bordering opaque section,
 // but still simplify the long, fully opaque interior.
 for(let i=0;i<s.length;i++)if(s[i].opacity<1){
  for(const j of [i-1,i,i+1])if(j>=0&&j<s.length)keep.add(j);
 }
 const fixed=[...keep].sort((a,b)=>a-b),stack=[];
 for(let i=1;i<fixed.length;i++)stack.push([fixed[i-1],fixed[i]]);
 while(stack.length){
  const [a,b]=stack.pop();if(b-a<2)continue;
  const start=s[a],end=s[b],du=end.u-start.u;
  let max=tolerance,split=-1;
  for(let i=a+1;i<b;i++){
   const cur=s[i],t=du>0?(cur.u-start.u)/du:(i-a)/(b-a);
   if(cur.opacity<1||start.opacity<1||end.opacity<1){split=i;break}
   let error=0;
   for(const side of ["left","right"]){
    const p=start[side],q=end[side],v=cur[side];
    error=Math.max(error,Math.hypot(v.x-(p.x+(q.x-p.x)*t),v.y-(p.y+(q.y-p.y)*t)));
   }
   if(error>max){max=error;split=i}
  }
  if(split>=0){keep.add(split);stack.push([a,split],[split,b])}
 }
 const selected=[...keep].sort((a,b)=>a-b);
 if(selected.length===s.length)return mesh;
 const vertices=selected.flatMap(i=>[mesh.vertices[2*i],mesh.vertices[2*i+1]]),indices=[];
 for(let i=0;i<selected.length-1;i++){const a=2*i;indices.push(a,a+1,a+2,a+1,a+3,a+2)}
 return {...mesh,sections:selected.map(i=>s[i]),vertices,indices};
}
function drawFullTexturedMesh(parent,mesh,material,prefix,night){
 if(!mesh||!Array.isArray(mesh.vertices)||!Array.isArray(mesh.indices)||!material)return 0;
 const textureWidth=Number(material.textureWidthPx),textureHeight=Number(material.textureHeightPx);
 const sourceWidth=Number(material.sourceWidth)||textureWidth,sourceHeight=Number(material.sourceHeight)||textureHeight;
 if(!Number.isFinite(textureWidth)||!Number.isFinite(textureHeight)||textureWidth<=0||textureHeight<=0)return 0;
 const crop=material.textureCrop||{x:0,y:0,width:textureWidth,height:textureHeight};
 const mirror=material.textureRepeatMode==="mirror-x",scale=mirror?2:1,periodWidth=textureWidth*scale;
 let href=material.textureImage;
 if(!href)return 0;
 try{href=new URL(href,document.baseURI).href}catch(_e){}
 parent=riverSurface(parent,prefix,night);
 // Cover subpixel cracks between opaque triangles, without expanding the
 // outside of the road/river ribbon. The tiny overlap uses the same UV pattern.
 const outline=polygonFromMesh(mesh);
 let seamClipId=null;
 if(outline&&outline.length>=3){
  seamClipId=prefix+"-seam-clip";
  const defs=document.createElementNS(NS,"defs"),clip=document.createElementNS(NS,"clipPath"),boundary=document.createElementNS(NS,"path");
  clip.setAttribute("id",seamClipId);clip.setAttribute("clipPathUnits","userSpaceOnUse");
  boundary.setAttribute("d","M"+outline.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" L")+" Z");
  clip.append(boundary);defs.append(clip);parent.append(defs);
 }
 // Reuse the same cropped/mirrored source for every UV triangle.
 // SVG pattern href inherits tile content while retaining each triangle's
 // exact affine transform. Keep the definitions inside the retained layer
 // so the existing SVG snapshot PNG exporter can still embed its images.
 const textureDefs=document.createElementNS(NS,"defs");
 const sourcePattern=document.createElementNS(NS,"pattern");
 const sourcePatternId=prefix+"-repeat-source";
 sourcePattern.setAttribute("id",sourcePatternId);
 sourcePattern.setAttribute("patternUnits","userSpaceOnUse");
 sourcePattern.setAttribute("width",String(periodWidth));
 sourcePattern.setAttribute("height",String(textureHeight));
 appendCroppedRepeat(sourcePattern,href,crop,sourceWidth,sourceHeight,textureWidth,textureHeight,mirror,material,riverTone(prefix),night);
 textureDefs.append(sourcePattern);parent.append(textureDefs);
 let count=0;
 for(let i=0;i<mesh.indices.length;i+=3){
  const tri=mesh.indices.slice(i,i+3).map(index=>mesh.vertices[index]);
  if(tri.length!==3)continue;
  const source=tri.map(v=>({x:v.u*periodWidth,y:v.v*textureHeight}));
  const dest=tri.map(v=>({x:v.x,y:v.y}));
  const m=affine(source,dest);if(!m)continue;
  const patternId=prefix+"-pattern-"+count;
  const pattern=document.createElementNS(NS,"pattern");
  pattern.setAttribute("id",patternId);pattern.setAttribute("patternUnits","userSpaceOnUse");
  pattern.setAttribute("width",String(periodWidth));pattern.setAttribute("height",String(textureHeight));
  pattern.setAttribute("patternTransform","matrix("+[m.a,m.b,m.c,m.d,m.e,m.f].map(v=>Number(v).toFixed(8)).join(" ")+")");
  pattern.setAttribute("href","#"+sourcePatternId);
  textureDefs.append(pattern);
  const polygon=document.createElementNS(NS,"polygon");
  polygon.setAttribute("points",dest.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" "));
  polygon.setAttribute("fill","url(#"+patternId+")");
  const opacity=Math.min(...tri.map(v=>Number(v.opacity===undefined?1:v.opacity)));
  if(seamClipId&&opacity>=1){
   polygon.setAttribute("stroke","url(#"+patternId+")");
   polygon.setAttribute("stroke-width","2.4");
   polygon.setAttribute("stroke-linejoin","round");
   polygon.setAttribute("clip-path","url(#"+seamClipId+")");
  }else polygon.setAttribute("stroke","none");
  polygon.setAttribute("opacity",String(opacity));
  parent.append(polygon);count++;
 }
 
 return count;
}
function polygonFromMesh(mesh){
 if(!mesh||!Array.isArray(mesh.sections)||mesh.sections.length<2)return null;
 return mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right));
}
function addPolygon(parent,points,fill){
 if(!Array.isArray(points)||points.length<3)return;
 const node=document.createElementNS(NS,"polygon");
 node.setAttribute("points",points.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" "));
 node.setAttribute("fill",fill);node.setAttribute("stroke","none");parent.append(node);return node;
}
function drawPatternedLoops(parent,loops,material,bandWidth,center,angle,prefix,night){
 if(!Array.isArray(loops)||!loops.length||!material||typeof material!=="object"||!material.textureImage)return 0;
 const width=Number(material.textureWidthPx),height=Number(material.textureHeightPx),band=Number(bandWidth);
 const sourceWidth=Number(material.sourceWidth)||width,sourceHeight=Number(material.sourceHeight)||height;
 if(!Number.isFinite(width)||!Number.isFinite(height)||!Number.isFinite(band)||width<=0||height<=0||band<=0)return 0;
 const crop=material.textureCrop||{x:0,y:0,width,height};
 const mirror=material.textureRepeatMode==="mirror-x";
 const period=Number(material.textureRepeatLength)||band*width/height*(mirror?2:1);
 if(!Number.isFinite(period)||period<=0)return 0;
 let href=material.textureImage;
 try{href=new URL(href,document.baseURI).href}catch(_e){}
 parent=riverSurface(parent,prefix,night);
 const defs=document.createElementNS(NS,"defs"),pattern=document.createElementNS(NS,"pattern");
 const patternId=prefix+"-pattern";
 pattern.setAttribute("id",patternId);pattern.setAttribute("patternUnits","userSpaceOnUse");
 pattern.setAttribute("x",String(center.x-period/2));pattern.setAttribute("y",String(center.y-band/2));
 pattern.setAttribute("width",String(period));pattern.setAttribute("height",String(band));
 pattern.setAttribute("patternTransform","rotate("+Number(angle||0).toFixed(4)+" "+center.x+" "+center.y+")");
 const tileWidth=period/(mirror?2:1);
 appendCroppedRepeat(pattern,href,crop,sourceWidth,sourceHeight,tileWidth,band,mirror,material,riverTone(prefix),night);
 defs.append(pattern);parent.append(defs);
 const d=loops.map(loop=>Array.isArray(loop)&&loop.length>=3?"M"+loop.map(pt=>pt.x.toFixed(3)+","+pt.y.toFixed(3)).join(" L")+" Z":"").filter(Boolean).join(" ");
 if(!d)return 0;
 const path=document.createElementNS(NS,"path");
 path.setAttribute("d",d);path.setAttribute("fill","url(#"+patternId+")");path.setAttribute("fill-rule","evenodd");
 path.setAttribute("stroke","none");path.setAttribute("data-junction-texture",prefix);parent.append(path);
 
 return 1;
}
function buildSource(state){
 const tiles=(state.tiles||[]).map(t=>{
  const image=t.dataUrl||t.src||t.image||("runtime/"+encodeURIComponent(t.id)+".png");
  const record={...t,image,kind:t.kind||"ground",width:Number(t.width)||513.4,height:Number(t.height)||592.777};
  if(record.connection?.textureStorage!=="master-relative-v1")return record;
  // Both editor and player already supply their own resolved preview source.
  return root.ValdiaReadonlyEditorAdapter.resolveSharedConnection(record,t.src||t.image||image,document.baseURI);
 });
 return {library:{format:"valdia-hex-tile-library",version:3,tiles},map:{format:"valdia-hex-map",version:3,name:state.mapName||"",cols:state.cols,rows:state.rows,geometry:{type:"regular-hex-flat-side",cellWidth:513.4,cellHeight:592.777},cells:state.cells||{},objects:(state.objects||[]).map(o=>({...o}))}};
}
// One retained connection layer per persistent board. Never retain old maps,
// duplicate SVG groups, or stringify ordinary image data. A validated edit
// to ground/ordinary objects does not affect the connection adapter's output.
const boardCache=new WeakMap();
function connectionSnapshot(source,state,tolerance,riverJunctionCellLimit,riverJunctionSamples){
 const adapter=root.ValdiaReadonlyEditorAdapter;
 if(!adapter)return null;
 const library=adapter.inspectLibrary(source.library);
 const map=adapter.inspectMap(source.map,library);
 if(!library.ok||!map.ok||library.warnings.length||map.warnings.length)return null;
 const connectionTiles=library.tiles.filter(t=>t.connectionEligible);
 return {
  key:JSON.stringify([source.map.cols,source.map.rows,!!state.night,!!state.exteriorVisible,tolerance,riverJunctionCellLimit,riverJunctionSamples,document.baseURI||"",
   source.library.tiles.map(t=>[t.id,t.name,t.kind,t.type,t.width,t.height,t.connection||null,t.connection?.assetType==="river"?t.animation||null:null]),
   map.connectionCandidates.map(o=>o.placement)]),
  images:connectionTiles.map(t=>t.image)
 };
}
function sameSnapshot(a,b){
 return !!a&&!!b&&a.key===b.key&&a.images.length===b.images.length&&a.images.every((v,i)=>v===b.images[i]);
}
function render(target,state,options){
 if(!target||!state||!root.ValdiaConnectionEditorAdapter)return {ok:false,reason:"ENGINE_NOT_READY"};
 const source=buildSource(state);
 const owner=options?.cacheOwner;
 const cacheable=owner&&typeof owner==="object";
 const tolerance=Math.max(0,Math.min(1,Number(options?.meshTolerance)||0));
 const riverJunctionCellLimit=options?.boundedRiverJunctions?2:0,riverJunctionSamples=options?.boundedRiverJunctions?16:0;
 const snapshot=cacheable?connectionSnapshot(source,state,tolerance,riverJunctionCellLimit,riverJunctionSamples):null;
 const drawTexturedMesh=(parent,mesh,material,prefix)=>drawFullTexturedMesh(parent,simplifyDisplayMesh(mesh,tolerance),material,prefix,state.night);
 const previous=cacheable?boardCache.get(owner):null;
 if(previous&&sameSnapshot(previous.snapshot,snapshot)){
  previous.result.group.setAttribute("data-render-cache","hit");
  target.append(previous.result.group);
  return {...previous.result,cacheHit:true};
 }
 if(cacheable)boardCache.delete(owner);
 const report=root.ValdiaConnectionEditorAdapter.buildConnectionPreview(source.library,source.map,{meshOptions:{miterLimit:2.5,fadeLength:0},riverJunctionCellLimit,riverJunctionSamples});
 const candidateTiles=source.library.tiles.filter(t=>(t.kind||"ground")==="decal"&&(t.type==="road"||t.type==="river"||/road|道|river|川|河/i.test(String(t.id)+" "+String(t.name))));
 const masterAudit=root.ValdiaReadonlyEditorAdapter?root.ValdiaReadonlyEditorAdapter.inspectLibrary(source.library):{tiles:[]};
 const approvedRoadMasters=(masterAudit.tiles||[]).filter(t=>t.connectionEligible&&t.connectionGroup==="road").length;
 const approvedRiverMasters=(masterAudit.tiles||[]).filter(t=>t.connectionEligible&&t.connectionGroup==="river").length;
 const counts={roadCandidates:candidateTiles.filter(t=>t.type==="road"||/road|道/i.test(String(t.id)+" "+String(t.name))).length,
  riverCandidates:candidateTiles.filter(t=>t.type==="river"||/river|川|河/i.test(String(t.id)+" "+String(t.name))).length,
  eligibleRoad:report.placements.filter(p=>p.connectionGroup==="road").length,
  eligibleRiver:report.placements.filter(p=>p.connectionGroup==="river").length,
  approvedRoadMasters,approvedRiverMasters};
 const status=!report.ok?"validation-error":report.placements.length?"active":approvedRoadMasters+approvedRiverMasters?"ready":candidateTiles.length?"awaiting-approved-assets":"no-connection-assets";
 const group=document.createElementNS(NS,"g");group.setAttribute("class","connection-engine-layer");group.setAttribute("data-engine","valdia-hex-terrain-v1");group.setAttribute("data-connection-status",status);
 group.setAttribute("data-road-candidates",String(counts.roadCandidates));group.setAttribute("data-river-candidates",String(counts.riverCandidates));
 group.setAttribute("data-eligible-road",String(counts.eligibleRoad));group.setAttribute("data-eligible-river",String(counts.eligibleRiver));group.setAttribute("data-approved-road-masters",String(counts.approvedRoadMasters));group.setAttribute("data-approved-river-masters",String(counts.approvedRiverMasters));
 group.setAttribute("pointer-events","none");group.setAttribute("clip-path",state.exteriorVisible?"url(#exteriorSceneClip)":"url(#boardClip)");
 const routed=new Set(),roadJunctionOwned=new Set(),riverJunctionOwned=new Set(),colors={road:"#987348",left:"#9a8a60",right:"#8c805e",water:"#4f91ad"};
 let texturedJunctionCount=0,texturedJunctionPolygons=0,texturedRiverMouthCount=0;
 let texturedRoadTriangles=0,texturedRiverTriangles=0;
 const markRoadNight=node=>{node.setAttribute("data-night-tone","true");if(state.night)node.setAttribute("filter","url(#nightTone)");return node};
 const exteriorPort=(cell,direction)=>{const p=report.placements.find(p=>p.connectionGroup===(cell?.connectionGroup||"road")&&p.col===cell?.col&&p.row===cell?.row),n=p?.ports.find(q=>q.direction===direction)?.neighbor;return !!n&&(n.col<0||n.row<0||n.col>=source.map.cols||n.row>=source.map.rows)};
 const roadOpen=(cell,direction)=>!!cell&&!exteriorPort(cell,direction)&&report.unconnectedPorts.some(p=>p.connectionGroup==="road"&&p.col===cell.col&&p.row===cell.row&&p.direction===direction);
 const drawRoad=(mesh,material,key,start=false,end=false)=>{const surface=markRoadNight(document.createElementNS(NS,"g"));surface.setAttribute("data-road-night-surface",key);group.append(surface);const tapered=terminalRoadMesh(mesh,start,end);roadEndMask(surface,tapered,start,end,"road-"+key);const n=drawTexturedMesh(surface,tapered,material,"road-"+key);if(n){texturedRoadTriangles+=n;return}addPolygon(surface,polygonFromMesh(tapered),colors.road)};
 const drawRiver=(meshes,routeKey,parent=group)=>{
  if(!meshes)return;
  const drawBand=(mesh,color,key)=>{
   if(!mesh)return;
   const material=mesh.material;
   if(material&&typeof material==="object"&&material.textureImage){
    const n=drawTexturedMesh(parent,mesh,material,"river-"+routeKey+"-"+key);
    if(n){texturedRiverTriangles+=n;return}
   }
   const poly=addPolygon(parent,polygonFromMesh(mesh),color);if(poly)markRiverNight(poly,key==="water"?"water":"bank",state.night);
  };
  drawBand(meshes.leftBank,colors.left,"left-bank");
  drawBand(meshes.water,colors.water,"water");
  drawBand(meshes.rightBank,colors.right,"right-bank");
 };
 const drawJunctionPreview=placement=>{
  if(!placement||!placement.sourceImage)return false;
  const canvas=placement.logicalCanvas||{width:513.4,height:592.777};
  const baseWidth=Number(canvas.width),baseHeight=Number(canvas.height);
  if(!Number.isFinite(baseWidth)||!Number.isFinite(baseHeight)||baseWidth<=0||baseHeight<=0)return false;
  const origin= root.ValdiaHexTerrain.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]}).origin(placement.col,placement.row);
  const pose=placement.sourcePlacement||{},scale=Math.max(1,Number(pose.scale)||100)/100;
  const width=baseWidth*scale,height=baseHeight*scale;
  const x=origin.x+(baseWidth-width)/2+(Number(pose.offsetX)||0);
  const y=origin.y+(baseHeight-height)/2+(Number(pose.offsetY)||0);
  const cx=x+width/2,cy=y+height/2;
  const image=document.createElementNS(NS,"image");
  image.setAttribute("href",placement.sourceImage);image.setAttribute("x",String(x));image.setAttribute("y",String(y));
  image.setAttribute("width",String(width));image.setAttribute("height",String(height));image.setAttribute("preserveAspectRatio","none");
  const transforms=[];
  const rotation=Number(pose.rotation)||0;
  if(rotation||pose.flipX||pose.flipY)transforms.push("translate("+cx+" "+cy+") rotate("+rotation+") scale("+(pose.flipX?-1:1)+" "+(pose.flipY?-1:1)+") translate("+(-cx)+" "+(-cy)+")");
  if(transforms.length)image.setAttribute("transform",transforms.join(" "));
  if(state.night)image.setAttribute("filter","url(#nightTone)");
  image.setAttribute("data-junction-fallback","true");image.setAttribute("data-master-id",placement.masterId);
  if(placement.connectionGroup==="river"){markRiverNight(image,"water",state.night);const tile=source.library.tiles.find(t=>t.id===placement.masterId);markRiverAnimation(image,placement.sourceImage,tile?.animation?.frame2DataUrl||tile?.animation?.frame2Src,tile?.animation?.frameMs)}
  group.append(image);return true;
 };
 let standaloneJunctionCount=0;
 if(report.ok){
  for(const junction of report.junctionNetworks||[]){
   const network=junction.network;
   if(!network){
    const placement=report.placements.find(p=>p.masterId===junction.masterId&&p.col===junction.col&&p.row===junction.row);
    if(drawJunctionPreview(placement))standaloneJunctionCount++;
    continue;
   }
   const branches=network.branches||network.network?.branches||[];
   const first=branches[0]?.samples;
   const a=first&&first[0],b=first&&first[1];
   const angle=a&&b?Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI:0;
   let rendered=0;
   if(junction.connectionGroup==="road"){
    const material=junction.material||{},meshOptions={
     textureWidthPx:Number(material.textureWidthPx)||0,textureHeightPx:Number(material.textureHeightPx)||0,
     repeatLength:Number(material.textureRepeatLength)||undefined,miterLimit:2.5,fadeStartLength:0,fadeEndLength:0
    };
    const branchMeshes=[];
    // The geometric union is the authoritative outer contour. The extended
    // branch ribbons overlap inside the hub but must never protrude beyond it.
    const junctionPrefix="road-junction-"+junction.col+"-"+junction.row;
    const roadSurface=markRoadNight(document.createElementNS(NS,"g"));
    if(network.unionLoops?.length){
     const defs=document.createElementNS(NS,"defs"),clip=document.createElementNS(NS,"clipPath"),outline=document.createElementNS(NS,"path");
     const id=junctionPrefix+"-union-clip";
     clip.setAttribute("id",id);clip.setAttribute("clipPathUnits","userSpaceOnUse");
     outline.setAttribute("d",network.unionLoops.map(loop=>"M"+loop.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" L")+" Z").join(" "));
     outline.setAttribute("clip-rule","evenodd");clip.append(outline);defs.append(clip);group.append(defs);
     roadSurface.setAttribute("clip-path","url(#"+id+")");
    }
    roadSurface.setAttribute("data-road-junction-surface",junctionPrefix);group.append(roadSurface);
    for(let i=0;i<network.branches.length;i++){
     const branch=network.branches[i];
     const cells=junction.branches[i]?.cells||[],terminal=cells[cells.length-1];
     const directions={upperRight:"NE",right:"E",lowerRight:"SE",lowerLeft:"SW",left:"W",upperLeft:"NW"};
     const open=roadOpen(terminal,directions[terminal?.exitDirection]);
     const mesh=root.ValdiaHexTerrain.buildTexturedRibbonMesh(
      {samples:[network.junction.center,...branch.samples]},network.width,meshOptions
     );
     branchMeshes.push({mesh:terminalRoadMesh(mesh,false,open),open});
    }
    // The complete network owns the branch cells; don't paint their cell
    // meshes again over a curve. Draw the hub last, using the soil-only
    // center of the texture rather than a directional strip with grass edges.
    for(let i=0;i<branchMeshes.length;i++){
     const branchSurface=document.createElementNS(NS,"g"),prefix="road-junction-branch-"+junction.col+"-"+junction.row+"-"+i;roadSurface.append(branchSurface);
     const {mesh,open}=branchMeshes[i];roadEndMask(branchSurface,mesh,false,open,prefix);
     const n=drawTexturedMesh(branchSurface,mesh,material,prefix);
     if(n){texturedRoadTriangles+=n;rendered++}
    }
    // Use one continuous soil patch, not a tiny repeating tile: repetition
    // inside the hub was visible as a checkerboard on the iPhone.
    const tw=Number(material.textureWidthPx),th=Number(material.textureHeightPx);
    const crop=material.textureCrop||{x:0,y:0,width:tw,height:th};
    const xs=network.hub.map(p=>p.x),ys=network.hub.map(p=>p.y);
    const hw=Math.max(...xs)-Math.min(...xs),hh=Math.max(...ys)-Math.min(...ys);
    const hubCenter={x:(Math.max(...xs)+Math.min(...xs))/2,y:(Math.max(...ys)+Math.min(...ys))/2};
    const patchW=hw*1.12,patchH=hh*1.12;
    // Keep the crop inside the middle of the road (no roadside grass) and
    // keep its aspect ratio. The single patch covers the whole hub.
    const hubH=Math.min(th*.44,tw*.9*patchH/patchW);
    const hubW=hubH*patchW/patchH;
    const hubMaterial={...material,sourceWidth:Number(material.sourceWidth)||tw,sourceHeight:Number(material.sourceHeight)||th,
     textureWidthPx:hubW,textureHeightPx:hubH,textureCrop:{x:Number(crop.x||0)+(tw-hubW)/2,y:Number(crop.y||0)+(th-hubH)/2,width:hubW,height:hubH},
     textureRepeatMode:"repeat-x",textureRepeatLength:patchW};
    const hubSurface=document.createElementNS(NS,"g"),defs=document.createElementNS(NS,"defs");
    const mask=document.createElementNS(NS,"mask"),blur=document.createElementNS(NS,"filter"),gaussian=document.createElementNS(NS,"feGaussianBlur"),white=document.createElementNS(NS,"path");
    const maskId=junctionPrefix+"-hub-feather",blurId=maskId+"-blur",pad=network.width*.3;
    mask.setAttribute("id",maskId);mask.setAttribute("maskUnits","userSpaceOnUse");mask.setAttribute("maskContentUnits","userSpaceOnUse");
    mask.setAttribute("x",String(hubCenter.x-hw/2-pad));mask.setAttribute("y",String(hubCenter.y-hh/2-pad));mask.setAttribute("width",String(hw+2*pad));mask.setAttribute("height",String(hh+2*pad));
    blur.setAttribute("id",blurId);blur.setAttribute("x","-50%");blur.setAttribute("y","-50%");blur.setAttribute("width","200%");blur.setAttribute("height","200%");
    gaussian.setAttribute("stdDeviation",String(Math.max(1,network.width*.055)));blur.append(gaussian);defs.append(blur);
    white.setAttribute("d","M"+network.hub.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" L")+" Z");white.setAttribute("fill","white");white.setAttribute("filter","url(#"+blurId+")");mask.append(white);defs.append(mask);roadSurface.append(defs);
    hubSurface.setAttribute("mask","url(#"+maskId+")");hubSurface.setAttribute("data-road-hub-blend","single-patch");roadSurface.append(hubSurface);
    const hubCount=drawPatternedLoops(hubSurface,[network.hub],hubMaterial,patchH,hubCenter,0,
     "road-junction-hub-"+junction.col+"-"+junction.row);
    rendered+=hubCount;
    if(hubCount&&rendered===branchMeshes.length+1){
     for(const branch of junction.branches)for(const cell of branch.cells)roadJunctionOwned.add("road|"+cell.col+","+cell.row);
    }
   }else if(junction.connectionGroup==="river"){
    // River bands follow each branch's UV coordinates, never a single
    // rotation applied to the whole network. Solid union underlays close
    // antialias seams; the water band is painted after both banks.
    const bands=[
     {key:"leftBank",loops:network.leftBankLoops,color:"#a69b70"},
     {key:"rightBank",loops:network.rightBankLoops,color:"#a69b70"},
     {key:"water",loops:network.waterLoops,color:"#43869c"}
    ];
    const prefix="river-junction-"+junction.col+"-"+junction.row;
    for(const band of bands){
     const d=band.loops.map(loop=>"M"+loop.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" L")+" Z").join(" ");
     const underlay=document.createElementNS(NS,"path");
     underlay.setAttribute("d",d);underlay.setAttribute("fill",band.color);underlay.setAttribute("fill-rule","evenodd");
     underlay.setAttribute("stroke","none");underlay.setAttribute("data-junction-band",band.key);markRiverNight(underlay,band.key==="water"?"water":"bank",state.night);group.append(underlay);
     let bandTriangles=0;
     for(let i=0;i<network.branchMeshes.length;i++){
      const mesh=network.branchMeshes[i].meshes[band.key];
      if(mesh)bandTriangles+=drawTexturedMesh(group,mesh,mesh.material,prefix+"-"+band.key+"-"+i);
     }
     if(bandTriangles){rendered++;texturedRiverTriangles+=bandTriangles;}
    }
    // The water hub covers only the meeting point, not the long branches.
    // Use a small crop from the center of the water texture to avoid
    // directional banks or crosswise repeating stripes at the confluence.
    const wm=network.profile.materials.water,tw=Number(wm?.textureWidthPx),th=Number(wm?.textureHeightPx);
    if(tw>0&&th>0&&network.waterHub?.length>=3){
     const crop=wm.textureCrop||{x:0,y:0,width:tw,height:th},w=tw/8,h=th/2,band=network.profile.waterWidth*h/th;
     const hub={...wm,textureWidthPx:w,textureHeightPx:h,textureCrop:{x:Number(crop.x||0)+(tw-w)/2,y:Number(crop.y||0)+(th-h)/2,width:w,height:h},textureRepeatMode:"repeat-x",textureRepeatLength:network.profile.waterWidth*w/th};
     drawPatternedLoops(group,[network.waterHub],hub,band,network.network.junction.center,0,prefix+"-water-hub",state.night);
    }
    if(rendered===3)for(const branch of junction.branches)for(const cell of branch.cells)riverJunctionOwned.add("river|"+cell.col+","+cell.row);
   }
   if(rendered){texturedJunctionCount++;texturedJunctionPolygons+=rendered;}
  }
  for(const route of report.routes){
   const keys=route.placements.map(p=>route.connectionGroup+"|"+p.col+","+p.row);
   // Mixed ownership falls back to the non-owned cell meshes, rather than
   // suppressing an entire route which extends beyond a junction.
   if(keys.some(key=>roadJunctionOwned.has(key)||riverJunctionOwned.has(key)))continue;
   for(const key of keys)routed.add(key);
   if(route.connectionGroup==="road"){const first=route.cells[0],last=route.cells[route.cells.length-1];drawRoad(route.mesh,route.material,"route-"+routed.size,roadOpen(first,first.entryDirection),roadOpen(last,last.exitDirection))}else if(route.connectionGroup==="river")drawRiver(route.meshes,"route-"+routed.size);
  }
  for(const mesh of report.meshes){
   const key=mesh.connectionGroup+"|"+mesh.col+","+mesh.row;
   if(routed.has(key)||roadJunctionOwned.has(key)||riverJunctionOwned.has(key))continue;
   if(mesh.connectionGroup==="road"){const placement=report.placements.find(p=>p.connectionGroup==="road"&&p.masterId===mesh.masterId&&p.col===mesh.col&&p.row===mesh.row);drawRoad(mesh.mesh,mesh.material,"cell-"+mesh.col+"-"+mesh.row,roadOpen(placement,placement?.ports[0]?.direction),roadOpen(placement,placement?.ports[1]?.direction))}else if(mesh.connectionGroup==="river")drawRiver(mesh.meshes,"cell-"+mesh.col+"-"+mesh.row);
  }
 }
 // Outside roads are visual continuations only; no extra connection cells are created.
 if(report.ok&&state.exteriorVisible){
  const outside=document.createElementNS(NS,"g");outside.setAttribute("clip-path","url(#exteriorClip)");outside.setAttribute("data-exterior-roads","true");outside.setAttribute("data-exterior-connections","true");group.append(outside);
  for(const p of report.placements){if(!["road","river"].includes(p.connectionGroup)||p.isRiverMouth)continue;for(const port of p.ports){if(!exteriorPort(p,port.direction))continue;
   const start=port.world,origin={x:p.col*513.4+(p.row%2)*256.7+256.7,y:p.row*444.583+296.3885},dx=start.x-origin.x,dy=start.y-origin.y,len=Math.hypot(dx,dy);if(len<1)continue;
   const finish={x:start.x+dx/len*1200,y:start.y+dy/len*1200},material=p.material||{},tw=Number(material.textureWidthPx)||0,th=Number(material.textureHeightPx)||0;
   if(p.connectionGroup==="river"){
    const width=Number(material.waterWidth||material.bodyWidth||port.bodyWidth);if(!(width>0))continue;
    const profile=root.ValdiaHexTerrain.createRiverProfile({waterWidth:width,leftBankWidth:Number(material.leftBankWidth||0),rightBankWidth:Number(material.rightBankWidth||0),waterMaterial:material.waterMaterial||"river-water",leftBankMaterial:material.leftBankMaterial||"river-left-bank",rightBankMaterial:material.rightBankMaterial||"river-right-bank"});
    // Preserve the orientation of unequal banks at each terminal. Merged routes
    // may traverse the source master in reverse; junction branches run outward.
    const route=report.routes.find(r=>r.connectionGroup==="river"&&r.placements.some(c=>c.col===p.col&&c.row===p.row));
    const routeCell=route?.cells.find(c=>c.col===p.col&&c.row===p.row);
    const junctionBranch=(report.junctionNetworks||[]).some(j=>j.connectionGroup==="river"&&j.branches.some(b=>b.cells.some(c=>c.col===p.col&&c.row===p.row)));
    const reverse=!junctionBranch&&(routeCell?routeCell.entryDirection===port.direction:p.ports[0]?.direction===port.direction);
    const meshes=root.ValdiaHexTerrain.buildRiverTexturedMeshes(reverse?[finish,start]:[start,finish],profile,{});
    drawRiver(meshes,"exterior-"+p.col+"-"+p.row+"-"+port.direction,outside);continue;
   }
   const width=Number(material.bodyWidth||port.bodyWidth);if(!(width>0))continue;
   const mesh=root.ValdiaHexTerrain.buildTexturedRibbonMesh([start,finish],width,{textureWidthPx:tw,textureHeightPx:th,...(Number(material.textureRepeatLength)>0?{repeatLength:Number(material.textureRepeatLength)}:{})});
   const surface=markRoadNight(document.createElementNS(NS,"g"));outside.append(surface);const n=drawTexturedMesh(surface,mesh,material,"exterior-road-"+p.col+"-"+p.row+"-"+port.direction);if(n)texturedRoadTriangles+=n;else addPolygon(surface,polygonFromMesh(mesh),colors.road);
  }}
 }
 // River mouths are part of the live editor render path, not just adapter data.
 // Continue the same water/bank textures through the shoreline bridge and shallow delta.
 if(report.ok){
  for(const mouth of report.riverMouths||[]){
   const placement=report.placements.find(p=>p.masterId===mouth.masterId&&p.col===mouth.col&&p.row===mouth.row);
   const transition=mouth.transition;
   if(!placement||!transition)continue;
   const material=placement.material||{},line=placement.centerline||[];
   const end=line[line.length-1],before=line[Math.max(0,line.length-2)];
   const center=line[Math.floor(line.length/2)]||end||{x:0,y:0};
   const angle=end&&before?Math.atan2(end.y-before.y,end.x-before.x)*180/Math.PI:0;
   const left=material.leftBankMaterial,right=material.rightBankMaterial,water=material.waterMaterial;
   let mouthTextured=0;
   mouthTextured+=drawPatternedLoops(group,transition.continuousBankLoops&&transition.continuousBankLoops.left||[],
    left,Number(material.leftBankWidth)||18,center,angle,"river-mouth-left-"+mouth.col+"-"+mouth.row,state.night);
   mouthTextured+=drawPatternedLoops(group,transition.continuousBankLoops&&transition.continuousBankLoops.right||[],
    right,Number(material.rightBankWidth)||24,center,angle,"river-mouth-right-"+mouth.col+"-"+mouth.row,state.night);
   mouthTextured+=drawPatternedLoops(group,transition.continuousWaterLoops||[],
    water,Number(material.waterWidth)||48,center,angle,"river-mouth-water-"+mouth.col+"-"+mouth.row,state.night);
   if(mouthTextured)texturedRiverMouthCount++;
   for(const zone of transition.shallowZones||[]){
    if(!Array.isArray(zone)||zone.length<3)continue;
    const shallow=document.createElementNS(NS,"polygon");
    shallow.setAttribute("points",zone.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" "));
    shallow.setAttribute("fill","#a8c7b6");shallow.setAttribute("fill-opacity",".38");
    shallow.setAttribute("stroke","none");shallow.setAttribute("data-river-shallow","true");markRiverNight(shallow,"water",state.night);group.append(shallow);
   }
  }
 }
 group.setAttribute("data-road-junction-owned-cells",String(roadJunctionOwned.size));group.setAttribute("data-river-junction-owned-cells",String(riverJunctionOwned.size));group.setAttribute("data-standalone-junction-count",String(standaloneJunctionCount));group.setAttribute("data-textured-road-triangles",String(texturedRoadTriangles));group.setAttribute("data-textured-river-triangles",String(texturedRiverTriangles));group.setAttribute("data-textured-junction-count",String(texturedJunctionCount));group.setAttribute("data-textured-junction-polygons",String(texturedJunctionPolygons));group.setAttribute("data-connected-routes",String(report.routes.length));group.setAttribute("data-junction-count",String((report.junctions||[]).length));group.setAttribute("data-junction-network-count",String((report.junctionNetworks||[]).filter(x=>x.network).length));group.setAttribute("data-junction-branch-count",String((report.junctionNetworks||[]).reduce((sum,x)=>sum+x.branches.length,0)));group.setAttribute("data-river-mouth-count",String((report.riverMouths||[]).length));group.setAttribute("data-textured-river-mouths",String(texturedRiverMouthCount));group.setAttribute("data-eligible-placements",String(report.placements.length));group.setAttribute("data-unconnected-ports",String(report.unconnectedPorts.length));target.append(group);
 const result={ok:report.ok,status,counts,report,group,cacheHit:false};
 group.setAttribute("data-render-cache","miss");
 if(cacheable&&snapshot&&report.ok)boardCache.set(owner,{snapshot,result});
 return result;
}
root.ValdiaHexConnectionRuntime=Object.freeze({render,buildSource,polygonFromMesh,simplifyDisplayMesh});
})(typeof globalThis!=="undefined"?globalThis:this);
