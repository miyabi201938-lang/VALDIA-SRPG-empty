// 作業中／未採用／公開機能から未接続。
// Read-only player map display helpers. The editor geometry is the source of truth.
(function(root,factory){const common=typeof module==="object"&&module.exports;const api=factory(common?require("../hex-engine/adapters/readonly-editor-adapter.js"):root.ValdiaReadonlyEditorAdapter,common?require("../../tools/hex-map-editor/animation-phase.js"):root.ValdiaAnimationPhase,common?require("../../tools/hex-map-editor/viewport-cull.js"):root.ValdiaViewportCull);if(common)module.exports=api;else root.ValdiaStageMapView=api})(typeof globalThis!=="undefined"?globalThis:this,function(A,Phase,Cull){
"use strict";
const G=A.GEOMETRY,scale=72/G.height,margin=9;
function origin(k){const [c,r]=k.split(",").map(Number);return [margin+(c*G.pitchX+(r%2)*G.oddRowOffsetX)*scale,margin+r*G.pitchY*scale]}
function worldPoint(x,y){return [margin+x*scale,margin+y*scale]}
function center(k){const [x,y]=origin(k);return [x+G.width*scale/2,y+G.height*scale/2]}
function footAt([x,y]){return {x:(x-margin)/scale,y:(y-margin)/scale}}
function vertices(k){const [x,y]=origin(k);return G.vertices.map(([u,v])=>[x+u*scale,y+v*scale])}
// Same exact polygon as the ground and hit-test. Translucent tint preserves terrain artwork.
function cellTint({selected=false,pending=false,affected=false,possible=false,stop=false}={}){
 if(selected)return "#ffd45e66";
 if(pending)return "#ffbb5755";
 if(affected)return "#e79a4055";
 if(stop)return "#ffbd4a55";
 if(possible)return "#318eff55";
 return null
}
function size(cols,rows){return {width:Math.max(600,Math.ceil(margin*2+(cols*G.pitchX+(rows>1?G.oddRowOffsetX:0))*scale)),height:Math.max(340,Math.ceil(margin*2+(G.height+(rows-1)*G.pitchY)*scale))}}
function contains(k,x,y){const pts=vertices(k);let sign=0;for(let i=0;i<pts.length;i++){const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length],v=(c-a)*(y-b)-(d-b)*(x-a);if(Math.abs(v)<1e-8)continue;const s=Math.sign(v);if(sign&&s!==sign)return false;sign=s}return true}
// At most two plausible rows and two plausible columns; retain row-major tie breaking.
function pick(cols,rows,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 const r0=Math.floor((y-margin)/(G.pitchY*scale));
 for(let r=Math.max(0,r0-1);r<=Math.min(rows-1,r0+1);r++){
  const c0=Math.floor((x-margin-(r%2)*G.oddRowOffsetX*scale)/(G.pitchX*scale));
  for(let c=Math.max(0,c0-1);c<=Math.min(cols-1,c0+1);c++){const k=c+","+r;if(contains(k,x,y))return k}
 }
 return null
}
const overlayCache=new WeakMap();
function overlay(svg,ranges,width,height,{steady=false}={}){
 const signature=JSON.stringify([width,height,steady,ranges.move,ranges.attack]);
 if(overlayCache.get(svg)===signature)return;
 svg.setAttribute("viewBox","0 0 "+width+" "+height);
 const ns="http://www.w3.org/2000/svg",frag=document.createDocumentFragment();
 for(const [kind,cells] of [["move",ranges.move],["attack",ranges.attack]])for(const k of cells){const p=document.createElementNS(ns,"polygon");p.setAttribute("points",vertices(k).map(v=>v.join(",")).join(" "));p.setAttribute("class","range-"+kind+(steady&&kind==="attack"?" range-steady":""));frag.append(p)}
 svg.replaceChildren(frag);overlayCache.set(svg,signature)
}

function cancelLevel({attack=false,move=false,selected=false,busy=false}={}){return busy?"none":attack?"attack":move?"move":selected?"selection":"system"}
// On blank terrain, retain cancellation for live actions; passive inspections and
// finished units must not swallow the first system-menu tap.
function blankTap({phase="ally",busy=false,system=false,action=false,actionable=false}={}){return phase!=="ally"||busy?"none":system?"close":action||actionable?"cancel":"system"}
// Player control, not friendliness, determines whose actions remain.
function turnProgress(s,config){
 const player=config?.factions?.find(f=>f.control==="player")?.id;
 const alive=(s?.units??[]).filter(u=>u.hp>0&&(player?u.factionId===player:u.side==="ally"));
 const remaining=alive.filter(u=>!u.acted||u.cantoPending===true).length;
 return {total:alive.length,remaining,complete:alive.length>0&&remaining===0}
}
// UI state only: never runs the enemy turn. Re-arm after a new round or
// newly actionable units, not on repetitive draw/busy notifications.
function createTurnPrompt(){
 let owner=null,round=null,offered=false,mode=null;
 function sync(next,s,config,ready=true){
  if(next!==owner||s?.round!==round){owner=next;round=s?.round;offered=false;mode=null}
  const p=turnProgress(s,config),valid=!!next&&s?.phase==="ally"&&!s.fault&&!s.result;
  if(!valid){offered=false;mode=null;return {...p,mode}}
  if(!p.complete){offered=false;if(mode==="auto")mode=null}
  if(s.busy||!ready){mode=null;return {...p,mode}}
  if(p.complete&&!offered&&!mode){offered=true;mode="auto"}
  return {...p,mode}
 }
 function manual(next,s,config,ready=true){sync(next,s,config,ready);if(next&&s?.phase==="ally"&&!s.busy&&!s.fault&&!s.result&&ready){mode="manual";if(turnProgress(s,config).complete)offered=true;return true}return false}
 function dismiss(){mode=null}
 function accept(next,s,config,ready=true){
  const current=mode,ok=!!current&&owner===next&&round===s?.round&&s?.phase==="ally"&&!s.busy&&!s.fault&&!s.result&&ready&&(current!=="auto"||turnProgress(s,config).complete);
  mode=null;return !!ok
 }
 return {sync,manual,dismiss,accept,isOpen:()=>mode!==null}
}
function masterTiles(index,base){
 if(index?.format!=="valdia-hex-tile-library"||index.version!==3||!Array.isArray(index.tiles))throw Error("マスター索引形式不正");
 const path=v=>typeof v==="string"&&!/[:\\?#%]/.test(v)&&!v.startsWith("/")&&v.split("/").every(s=>s&&s!=="."&&s!=="..")?new URL(v,base).href:"";
 const out=new Map();for(const t of [...index.tiles,...(index.archivedTiles??[])]){
  if(!t?.id||!["ground","decal","object"].includes(t.kind)||!path(t.image)||out.has(t.id))continue;
  out.set(t.id,{...t,image:path(t.image),...(t.destruction?{destruction:{...t.destruction,image:path(t.destruction.image)}}:{}),...(t.animation?{animation:{...t.animation,frame2Src:path(t.animation.frame2Image)}}:{})})
 }return out
}
function placementBox(o,t){
 const road=o.layer==="decoration"&&t.type==="road",k=(Number(o.scale)||100)/100,baseScale=Number(t.baseScalePercent)>0?Math.max(10,Math.min(250,Number(t.baseScalePercent)))/100:1;
 const w=road?G.width*k:(Number(t.width)||240)*k*baseScale,h=road?w*(Number(t.height)||G.height)/(Number(t.width)||G.width):(Number(t.height)||240)*k*baseScale;
 const x=o.c*G.pitchX+(o.r%2)*G.oddRowOffsetX+(G.width-w)/2+(Number(o.offsetX)||0),y=o.r*G.pitchY+(road?(G.height-h)/2:G.height-h)+(Number(o.offsetY)||0);
 return {x,y,w,h,road}
}
// Match editor phase and timing; one scheduler for all ordinary and river frames.
function frameRecord(node,t,c,r,extraPhase=0,overrides=null,phaseTile=t){
 const first=t.image,second=t.animation?.frame2Src;
 if(!first||!second||t.connection)return null;
 const ms=Phase.frameMs(t.animation.frameMs);
 return {node,first,second,ms,phase:Phase.phase(phaseTile,c,r,ms*2,extraPhase,overrides),current:first}
}
function frameAt(a,elapsed,ready,enabled=true){return Phase.frameIndex(a,elapsed,ready,enabled)?a.second:a.first}
 // Resolved field clip: immutable frame URLs and individual durations, not a
 // second asset library. Caller resolves approved asset IDs and chooses pose.
 function fieldClip(m){
  if(!m||typeof m.loop!=="boolean"||!Array.isArray(m.frames)||!m.frames.length||m.frames.length>32)return null;
  if(!m.frames.every(f=>typeof f?.src==="string"&&f.src&&Number.isInteger(f.ms)&&f.ms>=40&&f.ms<=10000))return null;
  return {loop:m.loop,frames:m.frames.map(f=>({src:f.src,ms:f.ms}))}
 }
 function unitFrameAt(clip,elapsed){
  const total=clip.frames.reduce((sum,f)=>sum+f.ms,0);
  let t=Math.max(0,elapsed);if(clip.loop)t%=total;else if(t>=total)return clip.frames[clip.frames.length-1].src;
  for(const f of clip.frames){if(t<f.ms)return f.src;t-=f.ms}return clip.frames[0].src
 }
 function createAnimator({loadImage,now=Date.now,setTimer=setInterval,clearTimer=clearInterval,visible=()=>true,suspended=()=>false,onTerrainTick=()=>{}}){
  let rows=[],units=[],timer=null,enabled=true,preloads=new Map(),start=now(),lastTerrain=-Infinity;
  const ready=src=>{const p=preloads.get(src);return !!(p?.complete&&p.naturalWidth)};
  function set(a,href){if(href!==a.current){a.node.setAttribute("href",href);a.current=href}}
  function tick(force=true){
   if(!visible())return;const time=now();
   // Character motion remains responsive while camera decorations are suspended.
   for(const a of units){if(enabled&&a.visible&&!a.visible())continue;
    const href=enabled?unitFrameAt(a.clip,time-a.start):a.fallback;
    if(!enabled||ready(href))set(a,href)
   }
   if(enabled&&suspended())return;
   if(!force&&time-lastTerrain<100)return;lastTerrain=time;
   const pass=Phase.createFramePass(time-start,enabled,ready);
   for(const a of rows){if(enabled&&(a.cull?.hidden||a.cull?.fire&&a.cull.node.ownerSVGElement?.classList.contains("test-no-fire")))continue;set(a,pass(a)?a.second:a.first)}
   onTerrainTick(time-start,enabled);
  }
  function stop(){if(timer!==null)clearTimer(timer);timer=null}
  function refresh(){stop();tick();if(enabled&&(rows.length||units.length)&&visible())timer=setTimer(()=>tick(false),units.length?40:100)}
  function syncPreloads(){
   const used=new Set([...rows.map(a=>a.second),...units.flatMap(a=>a.clip.frames.map(f=>f.src))]);
   for(const k of preloads.keys())if(!used.has(k))preloads.delete(k);
   for(const k of used)if(!preloads.has(k)){try{preloads.set(k,loadImage(k))}catch(_){preloads.set(k,null)}}
  }
  function replace(next){stop();rows=next.slice();syncPreloads();refresh()}
  function replaceUnits(next){
   if(next.length===units.length&&next.every((a,i)=>a===units[i]))return;
   stop();const time=now();const previous=new Set(units);
   units=next.filter(a=>a&&a.node&&a.clip&&a.fallback);
   for(const a of units)if(!previous.has(a)){a.start=time;a.current=a.node.getAttribute("href")}
   syncPreloads();refresh()
  }
  function toggle(v){enabled=!!v;refresh()}
  return {replace,replaceUnits,refresh,toggle,tick,stats:()=>({frames:rows.length,units:units.length,preloads:preloads.size,timer:timer===null?0:1}),dispose(){stop();rows=[];units=[];preloads.clear()}}
 }
const groundBleedCache=new WeakMap();
function applyGroundBleed(svg,zoom=1){
 // Round up to preserve coverage while avoiding per-frame SVG writes.
 const b=Math.min(4,Math.max(.5,Math.ceil(3/Math.max(.01,zoom))/4));
 if(groundBleedCache.get(svg)===b)return false;
 const sx=(G.width+2*b)/G.width,sy=(G.height+2*b)/G.height;
 for(const p of svg.querySelectorAll("[data-trial-ground-clip]"))p.setAttribute("transform","translate("+(-b)+" "+(-b)+") scale("+sx+" "+sy+")");
 for(const n of svg.querySelectorAll("[data-trial-ground-image]"))for(const [k,v] of Object.entries({x:-b,y:-b,width:G.width+2*b,height:G.height+2*b}))n.setAttribute(k,String(v));
 groundBleedCache.set(svg,b);return true
}

// Cache frame unions per render: placements may share the same source tile.
function depthCoverage(D,t,box,placement,tiles,masks,cache){
 if(!masks||!D?.unionMasks||!D?.componentBox)return {};
 function maskFor(tile){
  if(cache.has(tile))return cache.get(tile);
  const first=masks.get(tile.image),second=tile.animation?.frame2Src;
  const mask=second&&!tile.connection?D.unionMasks([first,masks.get(second)]):first;
  cache.set(tile,mask);return mask
 }
 const parts=t.compositeParts;
 if(Array.isArray(parts)&&parts.length&&parts.every(p=>tiles.has(p.id))){
  try{return {coverage:parts.map(p=>({...D.componentBox(box,placement,p),mask:maskFor(tiles.get(p.id))}))}}catch(_){return {}}
 }
 return {mask:maskFor(t)}
}
function nightHex(color){
 if(!/^#[0-9a-f]{6}$/i.test(color))return null;
 const n=Number.parseInt(color.slice(1),16),rgb=[Math.round((n>>16)*.42),Math.round(((n>>8)&255)*.47),Math.round((n&255)*.70+.035*255)];
 return "#"+rgb.map(c=>c.toString(16).padStart(2,"0")).join("")
}
// A rectangular odd-r board is a single connected region. Cancel shared
// lattice edges, preserving the exact outer outline (subpixel rounding only).
function boardOutline(cols,rows){
 const edges=new Map(),verts=[[1,0],[2,1],[2,3],[1,4],[0,3],[0,1]];
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const p=verts.map(([x,y])=>[2*c+r%2+x,3*r+y].join(","));
  for(let i=0;i<6;i++){const a=p[i],b=p[(i+1)%6],key=a>b?b+"|"+a:a+"|"+b;if(edges.has(key))edges.delete(key);else edges.set(key,[a,b])}
 }
 const next=new Map([...edges.values()]);if(!next.size||next.size!==edges.size)return null;
 const start=next.keys().next().value,loop=[];let at=start;
 do{if(!next.has(at)||loop.length>=edges.size)return null;const [x,y]=at.split(",").map(Number);loop.push([x*G.width/2,y*G.height/4]);at=next.get(at)}while(at!==start);
 if(loop.length!==edges.size)return null;
 return "M"+loop.map(p=>p.join(",")).join(" L")+" Z"
}
function viewportBounds(surface,board,w,h,overscan=90){
 if(!surface||!board||!(surface.width>0&&surface.height>0&&board.width>0&&board.height>0&&w>0&&h>0))return null;
 const sx=w/surface.width,sy=h/surface.height;
 return {x:(board.left-surface.left-overscan)*sx,y:(board.top-surface.top-overscan)*sy,w:(board.width+overscan*2)*sx,h:(board.height+overscan*2)*sy}
}
// Common spatial index; the old path remains a safe fallback if a cached script is absent.
const intersects=Cull?.intersects??((a,b)=>a.x<=b.x+b.w&&a.x+a.w>=b.x&&a.y<=b.y+b.h&&a.y+a.h>=b.y);
const rotatedBox=Cull?.rotatedBox??function(x,y,w,h,rotation=0){const a=rotation*Math.PI/180,ww=Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*h,hh=Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*h;return {x:x+(w-ww)/2,y:y+(h-hh)/2,w:ww,h:hh}};
function legacyViewportCull(){
 const entries=[];let last=null,shown=0;
 function add(node,b,kind){
  if(!node||![b.x,b.y,b.w,b.h].every(Number.isFinite)||b.w<=0||b.h<=0)return null;
  const e={node,b,kind,hidden:false};entries.push(e);shown++;last=null;return e
 }
 function update(view){
  if(!view||![view.x,view.y,view.w,view.h].every(Number.isFinite)||view.w<=0||view.h<=0)return null;
  if(last&&["x","y","w","h"].every(k=>last[k]===view[k]))return null;last={...view};let changed=0,visibleGround=0,visibleObjects=0,visibleConnections=0;
  for(const e of entries){const hide=!intersects(e.b,view);
   if(hide!==e.hidden){e.hidden=hide;changed++;shown+=hide?-1:1;if(hide)e.node.setAttribute("display","none");else e.node.removeAttribute("display")}
   if(!hide){if(e.kind==="ground")visibleGround++;else if(e.kind==="object")visibleObjects++;else if(e.kind==="connection")visibleConnections++}
  }
  return {changed,visible:shown,total:entries.length,visibleGround,visibleObjects,visibleConnections}
 }
 return {add,update,entries}
}
function createViewportCull(){return Cull?.create()??legacyViewportCull()}

function renderTerrain(svg,map,tiles,connection,w,h,{firefly=null,depth=null,depthMasks=null,optimized=false,viewportOptimized=false,animator=null,objectBatch=false,batchActive=()=>true,batchNotify=()=>{},animatedGpu=false,animatedGpuActive=()=>false,animatedGpuNotify=()=>{}}={}){
 const ns="http://www.w3.org/2000/svg",el=(name,attrs={},parent)=>{const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent?.append(n);return n};
 svg.setAttribute("viewBox","0 0 "+w+" "+h);
 const defs=el("defs"),world=el("g",{transform:"translate("+margin+" "+margin+") scale("+scale+")"}),night=map.view?.night===true,points=G.vertices.map(v=>v.join(",")).join(" ");
 const clip=el("clipPath",{id:"boardClip",clipPathUnits:"userSpaceOnUse"},defs),cellClip=el("clipPath",{id:"trialGroundClip"},defs);el("polygon",{points,"data-trial-ground-clip":"true"},cellClip);
 for(const [id,values] of [["nightTone","0.42 0 0 0 0  0 0.47 0 0 0  0 0 0.70 0.035 0  0 0 0 1 0"],["riverMoonTone","0.87 0 0 0 0.059137255  0 0.87 0 0 0.096352941  0 0 0.87 0 0.114196078  0 0 0 1 0"],["riverBankTone","0.48 0 0 0 0.014274510  0 0.48 0 0 0.042823529  0 0 0.48 0 0.071372549  0 0 0 1 0"]])el("feColorMatrix",{type:"matrix",values},el("filter",{id,"color-interpolation-filters":"sRGB"},defs));
 const ground=el("g",{},world),middle=el("g",{"clip-path":"url(#boardClip)"},world),connections=el("g",{},world),objects=el("g",{"clip-path":"url(#boardClip)"},world),missing=new Set(),frames=[],depthEntries=[],maskCache=new Map();
 const middlePlacements=[],batchRows=new Map(),batchArt=new Map(),animatedRows=animatedGpu&&!night?new Map():null;
 const depthGroup=depth?el("g",{"data-depth-group":"true"},objects):null;
 // Render-only optimization. Static ground definitions are shared, and a
 // single night matrix covers the ground until native-resolution textures
 // are ready. Mixed light-source terrain retains individual filters.
 const groundBatch=optimized&&night&&Object.values(map.cells).every(id=>!tiles.get(id)?.lightSource);
 if(groundBatch)ground.setAttribute("filter","url(#nightTone)");
 const groundMasters=new Map(),glowGradients=new Map(),nightImages=[],groundFills=[],culling=viewportOptimized?createViewportCull():null;
 const outline=viewportOptimized?boardOutline(map.cols,map.rows):null;
 if(outline)el("path",{d:outline,"data-board-outline":"true"},clip);
 const logicalBounds=(b,pad=0)=>({x:margin+b.x*scale-pad,y:margin+b.y*scale-pad,w:b.w*scale+2*pad,h:b.h*scale+2*pad});
 let connectionGroup=null,connectionIndexed=false;
 function registerConnectionBounds(){
  if(!culling||connectionIndexed||!connectionGroup?.isConnected||!connectionGroup.getClientRects?.().length)return;
  // Direct route surfaces share the same world coordinate system. Uncertain
  // transform/geometry always stays visible. Effects receive extra padding.
  connectionIndexed=true;
  for(const n of connectionGroup.children){if(!["g","polygon","path","image"].includes(n.localName)||n.hasAttribute("transform")||n.hasAttribute("display")||!n.getBBox)continue;
   try{const b=n.getBBox(),e=culling.add(n,logicalBounds({x:b.x,y:b.y,w:b.width,h:b.height},G.width*scale),"connection");if(e)for(const a of frames)if(n===a.node||n.contains?.(a.node))a.cull=e}catch(_){}
  }
 }
 const tone=(n,t,inGround=false)=>{if(night&&!t?.lightSource&&!(inGround&&groundBatch))n.setAttribute("filter","url(#nightTone)");return n};
 function image(parent,t,x,y,w,h,c,r,phase=0,inGround=false,cull=null,phaseTile=t){const n=el("image",{href:t.image,x,y,width:w,height:h,preserveAspectRatio:t.kind==="ground"?"none":"xMidYMid meet"},parent);const a=frameRecord(n,t,c,r,phase,map.view?.animationModes,phaseTile);if(a){a.cull=cull;frames.push(a)}
 if(optimized&&night&&!t.lightSource)nightImages.push({node:n,first:t.image,second:a?.second,frame:a,inGround});
 return tone(n,t,inGround)}
 function groundFill(parent,t){const color=t?.color||"#38473e",node=tone(el("polygon",{points,fill:color},parent),t,true);
 if(optimized&&night&&!t?.lightSource)groundFills.push({node,color});return node}
 function groundArt(parent,t,c,r,cull=null){groundFill(parent,t);if(t?.kind==="ground"){const layer=el("g",{"clip-path":"url(#trialGroundClip)"},parent);image(layer,t,0,0,G.width,G.height,c,r,0,true,cull).setAttribute("data-trial-ground-image","true")}}

 for(let r=0;r<map.rows;r++)for(let c=0;c<map.cols;c++){
  const x=c*G.pitchX+(r%2)*G.oddRowOffsetX,y=r*G.pitchY,transform="translate("+x+" "+y+")",t=tiles.get(map.cells[c+","+r]),g=el("g",{transform},ground);
  if(!outline)el("polygon",{points,transform},clip);
  const cellCull=culling?.add(g,logicalBounds({x,y,w:G.width,h:G.height},2),"ground");
  if(optimized&&!t?.animation?.frame2Src){
   const key=JSON.stringify([t?.kind,t?.image,t?.color,!!t?.lightSource]);let id=groundMasters.get(key);
   if(!id){id="trialGroundMaster"+groundMasters.size;groundMasters.set(key,id);groundArt(el("g",{id},defs),t,c,r)}
   el("use",{href:"#"+id},g);
  }else groundArt(g,t,c,r,cellCull);
  if(t?.kind!=="ground"&&map.cells[c+","+r])missing.add(map.cells[c+","+r])
 }
 let connected=new Set();
 try{const report=connection?.render(connections,{cols:map.cols,rows:map.rows,cells:map.cells,objects:map.objects,tiles:[...tiles.values()],night},{boundedRiverJunctions:true,meshTolerance:1});if(report?.ok){connected=new Set(report.report.placements.map(p=>p.masterId+"@"+p.col+","+p.row));connectionGroup=report.group??null}else connections.replaceChildren()}catch(_){connections.replaceChildren()}
 function placed(o,i,parent){
  let t=tiles.get(o.id);if(!t){missing.add(o.id);return}
  if(o.bridgeState==="destroyed"&&t.kind==="object"&&t.type==="bridge"&&t.destruction?.kind==="bridge"&&t.destruction?.repairable===true){if(!t.destruction.image){missing.add(o.id+" (破壊後)");return}t={...t,image:t.destruction.image,animation:null}}
  if(o.layer==="decoration"&&connected.has(o.id+"@"+o.c+","+o.r))return;
  if(parent===middle)middlePlacements.push({placement:o,tile:t});
  const {x,y,w,h,road}=placementBox(o,t),cx=x+w/2,cy=y+h/2;
  const airborneFly=t.lightSource&&t.lightEffect==="firefly"&&Number.isInteger(t.fireflyCount)&&firefly;
  const depthObject=depthGroup&&parent===objects&&t.kind==="object"&&!airborneFly&&!(t.lightEffect==="firefly"&&!night);
  const holder=el("g",{},depthObject?depthGroup:parent);
  const fire=!!t.lightSource&&/campfire|焚き?火|たき火/i.test([o.id,t.name,t.sourceName].join(" "));
  if(fire)holder.setAttribute("data-campfire","true");
  // Enclose both the rotated sprite and the glow centered at 80% of its height.
  let objectCull=null;
  if(culling&&!t.compositeParts?.length){
   const pad=t.lightSource&&night?Phase.glowPadding(t,w,h)*scale:0;
   objectCull=culling.add(holder,logicalBounds(rotatedBox(x,y,w,h,Number(o.rotation)||0),2+pad),"object");if(objectCull)objectCull.fire=fire
  }
  if(depthObject){
   const a=t.depthAnchor,anchor=a&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&a.x>=0&&a.x<=1&&a.y>=0&&a.y<=1?a:undefined;
   depthEntries.push(depth.objectEntry({id:"object:"+i,placement:o,tile:t,box:{x,y,w,h},node:holder,anchor,...depthCoverage(depth,t,{x,y,w,h},o,tiles,depthMasks,maskCache)}))
  }
  const batchCandidate=objectBatch&&depthObject&&!road&&globalThis.ValdiaObjectSpriteBatch?.ordinaryStatic?.(t,o);
  if(road){const cp=el("clipPath",{id:"trialRoad"+i,clipPathUnits:"userSpaceOnUse"},defs);el("polygon",{points,transform:"translate("+(o.c*G.pitchX+(o.r%2)*G.oddRowOffsetX)+" "+o.r*G.pitchY+")"},cp);holder.setAttribute("clip-path","url(#trialRoad"+i+")")}
  const g=el("g",{transform:"translate("+cx+" "+cy+") rotate("+(Number(o.rotation)||0)+") scale("+(o.flipX?-1:1)+" "+(o.flipY?-1:1)+") translate("+(-cx)+" "+(-cy)+")"},holder);
  if(t.lightEffect==="firefly"&&!night)return;
  if(t.lightSource&&night){
   const color=/^#[0-9a-f]{6}$/i.test(t.glowColor||"")?t.glowColor:"#ff9a3c";
   let gradientId=glowGradients.get(color);if(!gradientId){gradientId="trialGlow"+i;glowGradients.set(color,gradientId);const gradient=el("radialGradient",{id:gradientId},defs);
    for(const [offset,opacity] of [["0%",.95],["38%",.58],["100%",0]])el("stop",{offset,"stop-color":color,"stop-opacity":opacity},gradient)
   }
   const phase=Phase.phase(t,o.c,o.r,t.lightEffect==="firefly"?3000:2600,0,map.view?.animationModes);
   if(t.lightEffect==="firefly"&&firefly){g.append(firefly.render(document,t,{x,y,w,h},phase,gradientId));return}
   const {radius,intensity,animation}=Phase.glowSpec(t,phase),glow=el("ellipse",{cx:x+w/2,cy:y+h*.8,rx:w*radius,ry:h*.68*radius,fill:"url(#"+gradientId+")",opacity:intensity,"data-night-glow":"true"},g);
   el("animate",animation,glow)
  }

  if(Array.isArray(t.compositeParts)&&t.compositeParts.every(p=>tiles.has(p.id))){for(const p of t.compositeParts){const xx=x+p.x*w,yy=y+p.y*h,ww=p.w*w,hh=p.h*h,px=xx+ww/2,py=yy+hh/2,part=el("g",{transform:"translate("+px+" "+py+") rotate("+(Number(p.rotation)||0)+") scale("+(p.flipX?-1:1)+" "+(p.flipY?-1:1)+") translate("+(-px)+" "+(-py)+")"},g);image(part,tiles.get(p.id),xx,yy,ww,hh,o.c,o.r,Number(p.phase)||0,false,null,t).setAttribute("preserveAspectRatio","none")}}else {const art=image(g,t,x,y,w,h,o.c,o.r,0,false,objectCull);if(batchCandidate){const row={kind:"object",node:holder,art,original:t.image,night,x,y,w,h,rotation:Number(o.rotation)||0,flipX:o.flipX,flipY:o.flipY};batchRows.set(holder,row);batchArt.set(art,row)}if(animatedRows&&depthObject&&!road&&globalThis.ValdiaObjectSpriteBatch?.ordinaryAnimated?.(t,o)){const a=frameRecord(art,t,o.c,o.r,0,map.view?.animationModes);if(a)animatedRows.set(holder,{kind:"object",node:holder,art,first:a.first,second:a.second,ms:a.ms,phase:a.phase,x,y,w,h,rotation:Number(o.rotation)||0,flipX:o.flipX,flipY:o.flipY})}}
 }
 (map.objects??[]).forEach((o,i)=>{if(o.layer==="decoration")placed(o,i,middle)});
 const airborne=o=>{const t=tiles.get(o.id);return !!(t?.lightSource&&t.lightEffect==="firefly"&&Number.isInteger(t.fireflyCount)&&firefly)};
 (map.objects??[]).forEach((o,i)=>{if(o.layer!=="decoration"&&!airborne(o))placed(o,i,objects)});
 (map.objects??[]).forEach((o,i)=>{if(o.layer!=="decoration"&&airborne(o))placed(o,i,objects)});
 svg.replaceChildren(defs,world);groundBleedCache.delete(svg);
 for(const node of svg.querySelectorAll?.("[data-river-animation]")??[]){const a=node.valdiaRiverAnimation;if(a)frames.push({node,...a,phase:0,current:a.first})}
 const scene=depthGroup?createDepthScene(depth,depthGroup,depthEntries,el,animator,objectBatch?batchRows:null,batchActive,batchNotify,animatedRows,animatedGpuActive,animatedGpuNotify):null;
 // Apply atomically per two-frame sprite. No placement, depth, hit-test,
 // or game data changes, and missing conversions retain the original SVG.
 let batchPending=groundBatch;
 const nightSources=[...new Set(nightImages.flatMap(e=>[e.first,e.second].filter(Boolean)))];
 function applyNightTextures(cache){
  if(!optimized||!cache)return false;
  const ready=e=>cache.get(e.first)&&(!e.second||cache.get(e.second));
  const batchReady=batchPending&&nightImages.filter(e=>e.inGround).every(ready)&&groundFills.every(e=>nightHex(e.color)!==null);
  if(batchReady){ground.removeAttribute("filter");batchPending=false}
  let changed=false,batchChanged=false;
  for(const e of groundFills){if(e.done||batchPending)continue;const color=nightHex(e.color);if(color===null)continue;e.node.setAttribute("fill",color);e.node.removeAttribute("filter");e.done=true;changed=true}
  for(const e of nightImages){if(e.done||e.inGround&&batchPending||!ready(e))continue;
   const first=cache.get(e.first),second=e.second?cache.get(e.second):null;
   const current=e.frame?.current===e.second&&second?second:first;
   e.node.setAttribute("href",current);e.node.removeAttribute("filter");
   if(e.frame){e.frame.first=first;e.frame.second=second;e.frame.current=current}
   e.done=true;changed=true;
   const row=batchArt.get(e.node);if(row){row.converted=current;batchChanged=true}
  }
  if(batchChanged)scene?.refreshBatch?.();
  return changed
 }
 // Never alter animation or game state when offscreen. Re-entering the
 // viewport resumes the existing phase on the next animator tick.
 function cullViewport(view){scene?.setViewport(view);if(!culling)return null;registerConnectionBounds();return culling.update(view)}
 return {missing:[...missing],connections:connected.size,frames,ground,middle,middlePlacements,nightSources,applyNightTextures,cullViewport,...(scene?{scene}:{})}
}


// Unit bodies share the original SVG object group; Canvas retains selection and labels.
// Positions passed in logical coordinates; temporary circle dimensions match the old Canvas.
function createDepthScene(D,parent,objects,el,animator,batchRows=null,batchActive=()=>true,batchNotify=()=>{},animatedRows=null,animatedGpuActive=()=>false,animatedGpuNotify=()=>{}){
 const actors=new Map(),radius=21/scale,occluders=objects.filter(o=>o.occludes!==false);
 let previous=null,previousSelected=null,lastRows=[],hidden=new Set(),hiddenCache=new Map(),motions=new Map(),viewport=null;
 const batch=batchRows?globalThis.ValdiaObjectSpriteBatch?.createStaticController({notify:n=>{parent.setAttribute("data-batched-objects",String(n));batchNotify(n)}}):null;
 const gpu=animatedRows?globalThis.ValdiaObjectSpriteBatch?.createAnimatedController({notify:animatedGpuNotify}):null;
 function invalidateBatch(dropCache=false){gpu?.invalidate();batch?.invalidate(dropCache)}
 function scheduleAnimatedGpu(){
  if(!gpu)return;
  if(!animatedGpuActive()){gpu.invalidate();return}
  gpu.schedule(()=>{if(!animatedGpuActive()||!parent.isConnected)return null;const m=parent.getScreenCTM();return m?{rows:lastRows.map(r=>r.opacity===1?animatedRows.get(r.entry.node)??null:null),scale:Math.hypot(m.a,m.b)*Math.min(2,globalThis.devicePixelRatio||1),view:viewport?{x:(viewport.x-margin)/scale,y:(viewport.y-margin)/scale,w:viewport.w/scale,h:viewport.h/scale}:null}:null});
 }
 function scheduleBatch(){
  scheduleAnimatedGpu();
  if(!batch||!batchActive())return;
  batch.schedule(()=>{if(!batchActive()||!parent.isConnected)return null;const m=parent.getScreenCTM();return m?{rows:lastRows.map(r=>{const row=r.opacity===1?batchRows.get(r.entry.node):null;if(!row)return null;const first=globalThis.ValdiaObjectSpriteBatch.staticRasterSource(row.art,row.original,row.night,row.converted);return first?{...row,first}:null}),scale:Math.hypot(m.a,m.b)*Math.min(2,globalThis.devicePixelRatio||1),view:viewport?{x:(viewport.x-margin)/scale,y:(viewport.y-margin)/scale,w:viewport.w/scale,h:viewport.h/scale}:null}:null});
 }
 function attr(node,key,value){const v=String(value);if(node.getAttribute(key)!==v)node.setAttribute(key,v)}
 function update(units,selected=null){
  const prepared=units.map(u=>({id:"unit:"+u.id,foot:u.foot??D.cellFoot(...u.cell.split(",").map(Number)),color:u.color,sprite:u.sprite||"",motion:u.motion??null}));
  const same=previous&&previous.length===prepared.length&&prepared.every((u,i)=>{const p=previous[i];return u.id===p.id&&u.foot.x===p.foot.x&&u.foot.y===p.foot.y&&u.color===p.color&&u.sprite===p.sprite&&u.motion===p.motion});
  if(same&&selected===previousSelected)return lastRows;
  invalidateBatch();const next=new Map(),entries=objects.slice(),nextCache=new Map(),nextHidden=new Set(),nextMotions=new Map();
  for(const u of prepared){
   const {id,foot}=u;let node=actors.get(id);const tag=u.sprite?"g":"circle";if(!node||node.getAttribute("data-placeholder-kind")!==tag){node=el(tag,{"data-depth-unit":id,"data-placeholder-kind":tag,...(u.sprite?{}:{r:radius})});if(u.sprite)node.append(el("circle",{r:radius}),el("image",{}))}
   if(u.sprite){const [badge,art]=node.children;attr(badge,"cx",foot.x);attr(badge,"cy",foot.y);attr(badge,"fill",u.color);const oldMotion=motions.get(id),clip=oldMotion?.source===u.motion?oldMotion.clip:fieldClip(u.motion);if(clip&&animator){const a=oldMotion?.source===u.motion&&oldMotion.node===art&&oldMotion.fallback===u.sprite?oldMotion:{node:art,source:u.motion,clip,fallback:u.sprite,visible:()=>!viewport||intersects(a.bounds,viewport)};a.bounds={x:margin+foot.x*scale-21,y:margin+foot.y*scale-27,w:42,h:48};nextMotions.set(id,a);if(a!==oldMotion)attr(art,"href",u.sprite)}else attr(art,"href",u.sprite);attr(art,"x",foot.x-radius*.75);attr(art,"y",foot.y-radius*1.25);attr(art,"width",radius*1.5);attr(art,"height",radius*1.875)}else{attr(node,"cx",foot.x);attr(node,"cy",foot.y);attr(node,"fill",u.color)}
   const entry=D.unitEntry({id,foot,box:{x:foot.x-radius,y:foot.y-radius,w:radius*2,h:radius*2},node});
   next.set(id,node);entries.push(entry);
   let cached=hiddenCache.get(id);
   if(!cached||cached.x!==foot.x||cached.y!==foot.y){
    const obscured=occluders.some(o=>o.foot.y>foot.y&&(D.occludesTarget?D.occludesTarget(o,entry):D.overlap(o.bounds,entry.bounds)));
    cached={x:foot.x,y:foot.y,obscured}
   }
   nextCache.set(id,cached);if(cached.obscured)nextHidden.add(id.slice(5))
  }
  const rows=D.plan(entries,selected===null?null:"unit:"+selected);
  D.apply(parent,rows);actors.clear();for(const [id,node] of next)actors.set(id,node);
  motions=nextMotions;animator?.replaceUnits?.([...motions.values()]);previous=prepared.map(u=>({...u,foot:{...u.foot}}));previousSelected=selected;lastRows=rows;hidden=nextHidden;hiddenCache=nextCache;scheduleBatch();return rows
 }
 
 // Moving one NPC must not recreate the whole depth plan or test every alpha
 // mask on each frame. Change its coordinates and insert only that node at
 // its interpolated depth. The next ordinary update refreshes cached masks.
 function moveVisual(id,foot){
  const key="unit:"+id,index=lastRows.findIndex(r=>r.entry.id===key);
  if(index<0||!Number.isFinite(foot?.x)||!Number.isFinite(foot?.y))return false;
  invalidateBatch();const old=lastRows[index],node=old.entry.node;
  if(node.getAttribute("data-placeholder-kind")==="g"){
   const [badge,art]=node.children;const a=motions.get(key);if(a)a.bounds={x:margin+foot.x*scale-21,y:margin+foot.y*scale-27,w:42,h:48};attr(badge,"cx",foot.x);attr(badge,"cy",foot.y);attr(art,"x",foot.x-radius*.75);attr(art,"y",foot.y-radius*1.25)
  }else{attr(node,"cx",foot.x);attr(node,"cy",foot.y)}
  const row={...old,entry:D.unitEntry({id:key,foot,box:{x:foot.x-radius,y:foot.y-radius,w:radius*2,h:radius*2},node})};
  lastRows.splice(index,1);let lo=0,hi=lastRows.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(D.compare(lastRows[mid].entry,row.entry)<=0)lo=mid+1;else hi=mid}
  lastRows.splice(lo,0,row);if(parent.children[lo]!==node)parent.insertBefore(node,lastRows[lo+1]?.entry.node??null);
  previous=null;hiddenCache.delete(key);hidden.delete(id);scheduleBatch();return true
 }
 const scene={update,moveVisual,setViewport:v=>{viewport=v;scheduleBatch()},invalidateBatch,suspendBatch:()=>{gpu?.invalidate();batch?.suspend()},tickAnimatedGpu:()=>gpu?.tick(),invalidateAnimatedGpu:()=>gpu?.invalidate(),refreshBatch:()=>{invalidateBatch();scheduleBatch()},hiddenIds:()=>new Set(hidden),clear:()=>update([])};scene.clear();return scene
}

// Camera math and gesture policy are independent from combat state.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function cameraOffset(point,boardWidth,boardHeight,viewportWidth,viewportHeight,ratio){
 return {x:clamp(point[0]*ratio-viewportWidth/2,0,Math.max(0,boardWidth*ratio-viewportWidth)),y:clamp(point[1]*ratio-viewportHeight/2,0,Math.max(0,boardHeight*ratio-viewportHeight))}
}
function visibleMapCenter(scrollX,scrollY,viewWidth,viewHeight,offsetX,offsetY,mapWidth,mapHeight,ratio){
 const axis=(scroll,view,offset,size)=>clamp((Math.max(scroll,offset)+Math.min(scroll+view,offset+size))/2-offset,0,size)/ratio;
 return [axis(scrollX,viewWidth,offsetX,mapWidth),axis(scrollY,viewHeight,offsetY,mapHeight)]
}
function overviewZoom(width,height,vw,vh,base){return Math.min(1,vw/base,vh/(height*base/width))}
function zoomBounds(width,height,vw,vh,base){return {min:Math.max(.05,Math.min(.6,overviewZoom(width,height,vw,vh,base))),max:2.5}}
function actionMenuPosition(x,y,viewWidth,viewHeight,menuWidth,menuHeight,gap=8){
 const right=x+gap,left=x-menuWidth-gap,spaceRight=viewWidth-right,spaceLeft=x-gap;
 const best=spaceRight>=menuWidth||spaceRight>=spaceLeft?right:left,pad=8;
 return {x:clamp(best,pad,Math.max(pad,viewWidth-menuWidth-pad)),y:clamp(y-menuHeight/2,pad,Math.max(pad,viewHeight-menuHeight-pad))}
}
function introFrame(ms){const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};return ms<450?0:ms<1250?ease((ms-450)/800):ms<2150?1:1-ease((ms-2150)/850)}
// A camera owns at most one animation-frame reservation. Input distances
// are summed, never queued as separate operations. Cancellation invalidates
// even a callback which was already dispatched by the browser.
function createCameraScheduler({request,cancel,apply,update}){
 let handle=null,epoch=0,dx=0,dy=0,dirty=false,flushing=false,inputs=0,cycles=0;
 function schedule(){
  dirty=true;if(handle!==null||flushing)return;
  const token=epoch;handle=request(()=>{if(token!==epoch)return;handle=null;run()})
 }
 function run(){
  if(!dirty||flushing)return false;flushing=true;dirty=false;const x=dx,y=dy;dx=dy=0;cycles++;
  try{if(x||y)apply(x,y);update();return true}
  finally{flushing=false;if(dirty)schedule()}
 }
 function enqueue(x,y){if(!Number.isFinite(x)||!Number.isFinite(y)||(!x&&!y))return;dx+=x;dy+=y;inputs++;schedule()}
 function clear(){epoch++;if(handle!==null)cancel(handle);handle=null;dirty=false;dx=dy=0}
 function flush(){if(handle!==null){epoch++;cancel(handle);handle=null}return run()}
 return {enqueue,schedule,flush,clear,stats:()=>({pending:handle===null?0:1,dx,dy,inputs,cycles})}
}
// Only touches beginning inside the battle board are fenced. Tiny taps are
// preserved; native scrolling/pull gestures are cancelled on deliberate move.
function createTouchFence(threshold=8){
 const starts=new Map();let moving=false;
 function start(touches){if(!starts.size)moving=false;for(const t of Array.from(touches))starts.set(t.identifier,{x:t.clientX,y:t.clientY});if(starts.size>1)moving=true}
 function move(touches){let owned=false;for(const t of Array.from(touches)){const a=starts.get(t.identifier);if(!a)continue;owned=true;if(Math.hypot(t.clientX-a.x,t.clientY-a.y)>threshold)moving=true}return owned&&moving}
 function end(touches){for(const t of Array.from(touches))starts.delete(t.identifier);if(!starts.size)moving=false}
 function reset(){starts.clear();moving=false}
 return {start,move,end,reset,size:()=>starts.size}
}
// Single-finger movement starts only after a deliberate drag. After a
// multi-touch gesture, lifting one finger cannot turn the remaining finger into a tap.
function createPan(){
 const points=new Map();let mouse=null,blocked=false,center=null,active=false,touchMode=null;
 const midpoint=()=>{const [a,b]=points.values();return a&&b?[(a.x+b.x)/2,(a.y+b.y)/2]:null};
 function down(id,type,button,x,y,repeatDrag=false){
  if(type==="mouse"){if(button!==1)return false;mouse={id,x,y};blocked=true;active=true;return true}
  if(type!=="touch")return false;
  if(!points.size){blocked=false;center=null;touchMode=null}points.set(id,{x,y,startX:x,startY:y,threshold:repeatDrag?4:8});
  if(points.size>=2){blocked=true;active=true;touchMode="multi";center=points.size===2?midpoint():null;return true}return false
 }
 function move(id,x,y){
  if(mouse?.id===id){const delta={dx:x-mouse.x,dy:y-mouse.y};mouse={id,x,y};return delta}
  const p=points.get(id);if(!p)return null;
  const dx=x-p.x,dy=y-p.y,totalX=x-p.startX,totalY=y-p.startY;
  Object.assign(p,{x,y});
  if(points.size===1&&touchMode!=="multi"){
   if(touchMode==="single")return {dx,dy};
   if(Math.hypot(totalX,totalY)<=p.threshold)return null;
   blocked=true;active=true;touchMode="single";return {dx:totalX,dy:totalY}
  }
  if(points.size!==2){center=null;return null}
  const next=midpoint(),delta=center?{dx:next[0]-center[0],dy:next[1]-center[1]}:null;center=next;return delta
 }
 function up(id,cancel=false){
  if(mouse?.id===id)mouse=null;
  if(points.has(id)){if(cancel)blocked=true;points.delete(id)}
  center=points.size===2?midpoint():null;
  active=!!mouse||points.size>=2||(points.size===1&&touchMode==="single");
  if(!points.size)touchMode=null
 }
 function reset(){points.clear();mouse=null;center=null;active=false;blocked=true;touchMode=null}
 return {down,move,up,reset,has:id=>points.has(id)||mouse?.id===id,active:()=>active,blocked:()=>blocked,stats:()=>({points:points.size,mouse:!!mouse,active}),clearClick(){if(!points.size&&!mouse)blocked=false}}
}


return {cameraOffset,visibleMapCenter,overviewZoom,zoomBounds,actionMenuPosition,introFrame,createCameraScheduler,createTouchFence,createPan,origin,worldPoint,center,footAt,vertices,cellTint,size,pick,contains,overlay,cancelLevel,blankTap,turnProgress,createTurnPrompt,masterTiles,placementBox,depthCoverage,nightHex,boardOutline,viewportBounds,rotatedBox,createViewportCull,renderTerrain,frameRecord,frameAt,fieldClip,unitFrameAt,createAnimator,applyGroundBleed};
});
