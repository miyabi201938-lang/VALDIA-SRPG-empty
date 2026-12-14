/* U4 v003 shared upper-body portrait projection. Diagnostic only; no formal export. */
function validateArtMaster(m){
 const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(!m||m.schema!=='valdia.character-art-master'||m.schemaVersion!==1||!m.characterId||!m.revision||m.approval!=='test-only'||m.approvedMaster!==null||m.export?.formalAllowed!==false)throw Error('invalid or unapproved master');
 if(m.rig?.parent!=='skull'||!vec(m.rig.faceCenter)||!(m.rig.faceRadius>0)||!vec(m.hair?.center)||!vec(m.hair?.scale)||m.hair.scale.some(x=>x<=0))throw Error('invalid coordinate data');
 const keys=['nearOuter','nearInner','farInner','farOuter','noseTip','lipMid','chin'];
 if(!keys.every(k=>vec(m.face?.landmarks?.[k]))||!(m.face.eyeRadius>0)||!(m.face.lidRadius>m.face.eyeRadius)||!Array.isArray(m.face.rows)||m.face.rows.some(r=>r.length!==4||!r.every(Number.isFinite)))throw Error('invalid face data');
 for(const k of ['field','battle','battleFace','adv'])if(m.outputs?.[k]?.identityOverride!==false)throw Error('identity override forbidden');
 if(!m.materials?.palette||Object.values(m.materials.palette).some(c=>!/^#[0-9a-f]{6}$/i.test(c)))throw Error('invalid palette');
 for(const k of ['hair.base','hair.highlight','skin.base'])if(!m.materials.palette[k])throw Error('missing '+k);
 return m;
}
function loadSharedMeshEngines(bodyHTML,faceHTML,master){
 const m=validateArtMaster(master),script=s=>s.split('<'+'script>')[1],rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 let bodyCode=script(bodyHTML).split('const c=document.getElementById("c")')[0];
 if(!bodyCode.includes('return {rgba,ids,planes,names};'))throw Error('body depth contract mismatch');
 bodyCode=bodyCode.replace('return {rgba,ids,planes,names};','return {rgba,ids,planes,names,depth};');
 if(!bodyCode.includes('if(group<planes[i]||(group===planes[i]&&v<=depth[i]))continue;'))throw Error('body raster contract mismatch');
 bodyCode=bodyCode.replace('function raster(z,yaw=45,omitWeapon=false,profile=z.profile50){','function raster(z,yaw=45,omitWeapon=false,profile=z.profile50,physicalDepth=false){').replace('if(group<planes[i]||(group===planes[i]&&v<=depth[i]))continue;','if(physicalDepth?v<=depth[i]:group<planes[i]||(group===planes[i]&&v<=depth[i]))continue;');
 if(!bodyCode.includes('physicalDepth=false){'))throw Error('viewport raster contract mismatch');
 bodyCode=bodyCode.replace('physicalDepth=false){','physicalDepth=false,viewport=null){\n const W=viewport?viewport.width:320,H=viewport?viewport.height:384;').replace('const project=p=>[W/2+SC*','const project=viewport?viewport.project:p=>[W/2+SC*');
 let fc=script(faceHTML).split('const FEl=')[0];
 const patch=(re,replacement)=>{if(!re.test(fc))throw Error('incompatible face source: '+re);fc=fc.replace(re,replacement);};
 patch(/const MIRA_POINTS=.*?;/,'const MIRA_POINTS=MASTER.face.landmarks;');
 patch(/const ER=.*?;/,'const ER=MASTER.face.eyeRadius,LID_R=MASTER.face.lidRadius;');
 patch(/const Frows=.*?;/,'const Frows=MASTER.face.rows;');
 patch(/const Hcenter=.*?;/,'const Hcenter=MASTER.hair.center,Hscale=MASTER.hair.scale;');
 patch(/const HairObserved=.*?;/,'const HairObserved=MASTER.hair.observations,HairViews=MASTER.face.sourceViews;');
 patch(/const Tviews=.*?;/,'const Tviews=MASTER.face.sourceViews;');
 patch(/sourceView=null,textures=null}=\{\}/,'sourceView=null,textures=null,externalPose=null}={}');
 patch(/const P=poseFace\(yaw,pitch,roll\),D=3\.4/,'const P=externalPose||poseFace(yaw,pitch,roll),D=3.4');
 patch(/return kind==='hairLock'\?\[70\*light,47\*light,47\*light,12\]:\[45\*light,29\*light,30\*light,11\];/,"return [...RGB(MASTER.materials.palette[kind==='hairLock'?'hair.highlight':'hair.base']).map(x=>x*light),kind==='hairLock'?12:11];");
 patch(/\[232\*light,178\*light,150\*light\]/g,"RGB(MASTER.materials.palette['skin.base']).map(x=>x*light)");

 // Target mode uses the body raster's exact orthographic camera and visible depth.
 patch(/externalPose=null}=\{\}/,'externalPose=null,target=null}={}');
 patch(/const rgba=new Uint8ClampedArray\(size\*size\*4\),depth=new Float64Array\(size\*size\).fill\(-Infinity\),ids=new Uint8Array\(size\*size\);/,'const width=target?target.width:size,height=target?target.height:size;const rgba=target?new Uint8ClampedArray(target.base.rgba):new Uint8ClampedArray(width*height*4),depth=target?new Float64Array(target.base.depth):new Float64Array(width*height).fill(-Infinity),ids=new Uint8Array(width*height);');
 patch(/const proj=v=>\{const p=P.world\(v\),w=D-p\[2\];/,'const proj=v=>{if(target)return target.project(v);const p=P.world(v),w=D-p[2];');
 patch(/const texIds=new Uint8Array\(size\*size\);/,'const texIds=new Uint8Array(width*height);');
 patch(/hiX=Math.min\(size-1,/,'hiX=Math.min(width-1,');
 patch(/hiY=Math.min\(size-1,/,'hiY=Math.min(height-1,');
 patch(/i=y\*size\+x;/,'i=y*width+x;');
 patch(/j=>sourceView\?/,'j=>(sourceView||target)?');

 // Fixed framing for current proxy shape: validated against body FK bound corners.
 // Never change source reference projection or body target camera.
 patch(/S=size\*\.80,C=\[size\*\.5,size\*\.49\]/,'S=size*.50,C=[size*.5,size*.585]');
 // Approximate source-image exclusion regions measured on v003 half-resolution grid.
 // These prevent source eyes/brows from being painted over independent procedural eyes.
 patch(/const X=Math.floor\(x\*2\)\+\(group===2\?1254:0\)/,'if(t.protectEyes&&group===1&&SOURCE_EYE_GUARD(t.view,x,y))continue;const X=Math.floor(x*2)+(group===2?1254:0)');
 // source projection remains independent; target camera is used only for final rendering.

 const body=new Function(bodyCode+'\nreturn {pose:bridgePose,raster,transform,N,headCenter:headCenter49,bodyRadius:hairScale49,profile:profile50,width:W,height:H,pixelScale:SC,triangulate:triangles52,crossTriangles:cross52,sampleFK:(t,mode)=>mode==="injured"?injured48(t):mode==="stand"||mode==="ready"?planted42(mode==="stand"?0:t,mode,0,15):gait47(t,mode)};')();
 const legacyRaster=body.raster,profile={...body.profile,characterId:m.characterId,profileId:m.characterId+'.'+m.revision,palette:m.materials.palette};
 for(const key of Object.keys(body.profile.palette))if(!profile.palette[key])throw Error('missing legacy material '+key);
 body.raster=(z,yaw,physicalDepth=false,viewport=null)=>legacyRaster(z,yaw,false,profile,physicalDepth,viewport);
 const face=new Function('MASTER','RGB','SOURCE_EYE_GUARD',fc+'\nreturn {render:faceRender,mesh:faceMesh,hairMesh:Hmesh,hair:Hrest,points:MIRA_POINTS,faceCenter:Hcenter,prepareTexture:Tprepare,textureStats:Tstats,createTailDynamics:Hdyn,createKnotAcceleration:Hacc,knot:HairFit.tie};')(m,rgb,sourceEyeGuard);
 return {body,face,master:m,identity:{characterId:m.characterId,revision:m.revision},profile};
}

function renderUnifiedBody(engines,z,yaw=18,{open=1,hair=engines.face.hair,textures=null,physicalDepth=true,neckCollar=true}={}){
 if(neckCollar)z=withUnifiedNeckCollar(engines,z);
 const {body,face,master}=engines;
 const A=createUnifiedHeadFrame({frames:z.r.F,nodes:body.N,headCenter:body.headCenter,bodyRadius:body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius,cameraYaw:yaw});
 const removed=z.polys.filter(p=>p.id==='head.proxy'||p.id.startsWith('hair.'));
 if(!removed.length)throw Error('legacy head/hair absent');
 const clean={...z,polys:z.polys.filter(p=>p.id!=='head.proxy'&&!p.id.startsWith('hair.'))};
 const base=body.raster(clean,yaw,physicalDepth),o=z.r.ground||z.r.T,ang=yaw*Math.PI/180,c=Math.cos(ang),s=Math.sin(ang),SC=body.pixelScale;
 const project=v=>{const p=A.world(v),x=p[0]-o[0],zz=p[2]-o[2];return [body.width/2+SC*(x*c+zz*s),365+SC*p[1],-x*s+zz*c];};
 const image=face.render({yaw:A.effectiveYaw,open,hair,textures,externalPose:A.cameraPose,target:{width:body.width,height:body.height,project,base}});
 return {...image,base,removedCount:removed.length,retainedCount:clean.polys.length,frame:A,project};
}

/* Convert the actual body FK knot trajectory into v017 research units.
   Apply v019 to the calibrated common head-local tail, not to the old body proxy. */
function createSharedTailTrack(engines,lengthModule,{mode='walk',samples=48,period=1.1}={}){
 const {body,face,master}=engines,dt=period/samples;
 if(!Number.isInteger(samples)||samples<4||!(dt>0&&dt<=.25)||typeof lengthModule.preserveTailLengths!=='function')throw Error('invalid tail track');
 const Facc=face.createKnotAcceleration(),dyn=face.createTailDynamics(),offsets=[],scale=master.hair.scale[0];
 for(let i=0;i<=samples;i++){
  const r=body.sampleFK(i/samples,mode),A=createUnifiedHeadFrame({frames:r.F,nodes:body.N,headCenter:body.headCenter,bodyRadius:body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius});
  const position=A.world(face.knot).map(v=>v/(A.scale*scale)),rotation=[0,1,2].map(j=>A.axes.map(b=>b[j]));
  const offset=dyn.step(dt,Facc.sample(position,rotation,dt)).map((v,j)=>v*master.hair.scale[j]);
  offsets.push(offset);
 }
 const at=phase=>{
  if(!Number.isFinite(phase))throw Error('phase');
  const p=Math.max(0,Math.min(1,phase))*samples,i=Math.min(samples-1,Math.floor(p)),t=p-i;
  const offset=offsets[i].map((v,j)=>v*(1-t)+offsets[i+1][j]*t);
  return face.hair.map(g=>({...g,tail:lengthModule.preserveTailLengths(g.tail,offset)}));
 };
 return {mode,period,samples,offsets,at};
}

/* Approximate protective rectangles in the 627px source calibration space.
   Not measured iris/eyelid contours. Optional diagnostic, not final art. */
const sourceEyeRegions=Object.freeze([
 [[251,194,313,237],[337,194,396,237]],
 [[316,187,386,232],[394,192,435,233]],
 [[388,163,434,211]]
]);
function sourceEyeGuard(view,x,y){
 return (sourceEyeRegions[view]||[]).some(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b);
}
function prepareUnifiedTexture(face,view,atlas,protectEyes=true){
 return {...face.prepareTexture(view,atlas),protectEyes};
}

/* Strict surface crossings with spatial broad phase. A crossing is a review flag,
   not proof of solid penetration. Shared neck seam contact is expected.
   Collar is supplied by the U4 v002 adapter. */
function inspectUnifiedHeadContacts(engines,z,hair=engines.face.hair){
 z=withUnifiedNeckCollar(engines,z);
 const {body,face,master}=engines,A=createUnifiedHeadFrame({frames:z.r.F,nodes:body.N,headCenter:body.headCenter,bodyRadius:body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius});
 const selected=z.polys.filter(q=>q.id==='under.neck'||q.id==='cape'||q.id==='breastplate'||q.id==='inner.torso'||/^shoulder\.[123]\.[LR]$/.test(q.id)||/^collar(?:\.|$)/.test(q.id));
 const armor=body.triangulate(selected),grid=new Map(),cell=32;
 const cells=(lo,hi,fn)=>{for(let x=Math.floor(lo[0]/cell);x<=Math.floor(hi[0]/cell);x++)for(let y=Math.floor(lo[1]/cell);y<=Math.floor(hi[1]/cell);y++)for(let z=Math.floor(lo[2]/cell);z<=Math.floor(hi[2]/cell);z++)fn(x+','+y+','+z);};
 for(const [part,triangles] of Object.entries(armor))for(const t of triangles){const item={part,t};cells(t.lo,t.hi,k=>{if(!grid.has(k))grid.set(k,[]);grid.get(k).push(item);});}
 const counts={},head=[...face.mesh(1),...face.hairMesh(hair)];let candidates=0,tested=0;
 for(const q of head){
  const v=q.v.map(A.world),lo=[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...v.map(p=>p[k]))),t={v,lo,hi},near=new Set();
  cells(lo,hi,k=>{for(const item of grid.get(k)||[])near.add(item);});
  const part=q.kind==='hair'||q.kind==='hairLock'?'hair':'face';
  for(const item of near){candidates++;if(!lo.every((n,k)=>n<=item.t.hi[k]+1e-7&&item.t.lo[k]<=hi[k]+1e-7))continue;tested++;if(body.crossTriangles(t,item.t)){const key=part+' / '+item.part;counts[key]=(counts[key]||0)+1;}}
 }
 return {headTriangles:head.length,bodyParts:Object.keys(armor),collarAvailable:Object.keys(armor).some(k=>k.startsWith('collar')),candidates,tested,crossings:counts,method:'strict triangle surface crossing; not closed-volume collision'};
}

/* All dimensions below are provisional in shared head-local units, not measured from the art.
   Neck follows cervical joints, rigid open collar follows T1. */
const neckCollarDesignU4=Object.freeze({
 neckRings:[
  {parent:'skull',y:.268,z:.115,rx:.142,rz:.125},
  {parent:'cervical.C2',y:.40,z:.075,rx:.168,rz:.146},
  {parent:'cervical.C4',y:.53,z:.060,rx:.174,rz:.153},
  {parent:'cervical.C7',y:.67,z:.025,rx:.196,rz:.177},
  {parent:'thoracic.T1',y:.81,z:.005,rx:.245,rz:.215}
 ],
 collarParent:'thoracic.T1',openingDegrees:42,segments:16,thickness:.012,
 lower:{y:.835,rx:.39,rz:.36,z:.015},
 upper:{sideY:.49,frontY:.59,backY:.48,rx:.255,rz:.255,z:.025},
 trimWidth:.018
});
function withUnifiedNeckCollar(engines,z){
 if(z.neckCollarU4)return z;
 const {body,master}=engines,F=z.r.F,A=createUnifiedHeadFrame({frames:F,nodes:body.N,headCenter:body.headCenter,bodyRadius:body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius});
 const spec=neckCollarDesignU4,out=z.polys.filter(q=>q.id!=='under.neck'),newParts=[];
 const push=(id,v,slot)=>{newParts.push({id,v,materialId:slot,backMaterialId:null,assetId:master.characterId+'/'+id});};
 const point=(p,parent)=>F[parent].apply(A.rest(p));
 const ring=(r,a)=>point([r.rx*Math.sin(a),r.y,r.z+r.rz*Math.cos(a)],r.parent);
 const N=24;
 for(let j=0;j<spec.neckRings.length-1;j++)for(let k=0;k<N;k++){
  const a=2*Math.PI*k/N,b=2*Math.PI*(k+1)/N,r=spec.neckRings[j],s=spec.neckRings[j+1];
  push('under.neck',[ring(r,a),ring(r,b),ring(s,b),ring(s,a)],j===3?'cloth.light':'skin.base');
 }
 const C=spec.collarParent,rad=Math.PI/180;
 function collarPoint(a,t,outer=0){
  const lower=spec.lower,upper=spec.upper,front=Math.max(0,Math.cos(a)),back=Math.max(0,-Math.cos(a));
  const yTop=upper.sideY+(upper.frontY-upper.sideY)*front**2+(upper.backY-upper.sideY)*back**2;
  const rx=lower.rx+(upper.rx-lower.rx)*t+outer,rz=lower.rz+(upper.rz-lower.rz)*t+outer;
  return [rx*Math.sin(a),lower.y+(yTop-lower.y)*t,lower.z+(upper.z-lower.z)*t+rz*Math.cos(a)];
 }
 const cp=(a,t,o)=>point(collarPoint(a,t,o),C);
 for(const sign of [-1,1]){
  const side=sign<0?'R':'L',start=sign*spec.openingDegrees*rad,end=sign*Math.PI,id='collar.panel.'+side,trim='collar.trim.'+side;
  for(let i=0;i<spec.segments;i++){
   const a=start+(end-start)*i/spec.segments,b=start+(end-start)*(i+1)/spec.segments;
   for(const o of [0,spec.thickness])push(id,[cp(a,0,o),cp(b,0,o),cp(b,1,o),cp(a,1,o)],'metal.upper');
   push(trim,[cp(a,.95,spec.thickness+.001),cp(b,.95,spec.thickness+.001),cp(b,1,spec.thickness+.001),cp(a,1,spec.thickness+.001)],'weapon.trim');
   push(trim,[cp(a,1,0),cp(b,1,0),cp(b,1,spec.thickness),cp(a,1,spec.thickness)],'weapon.trim');
   push(id,[cp(a,0,0),cp(b,0,0),cp(b,0,spec.thickness),cp(a,0,spec.thickness)],'metal.upper');
  }
  const b=start+sign*.045;
  push(trim,[cp(start,0,spec.thickness+.001),cp(b,0,spec.thickness+.001),cp(b,1,spec.thickness+.001),cp(start,1,spec.thickness+.001)],'weapon.trim');
  push(trim,[cp(start,0,0),cp(start,0,spec.thickness),cp(start,1,spec.thickness),cp(start,1,0)],'weapon.trim');
 }
 // White inner garment continues through the lower front opening.
 const a=spec.openingDegrees*rad,left=collarPoint(-a,0,0),right=collarPoint(a,0,0);
 const inset=(x,y,z)=>point([x,y,z],C);
 push('collar.inset',[inset(left[0],left[1],left[2]),inset(right[0],right[1],right[2]),inset(.145,.65,.192),inset(-.145,.65,.192)],'cloth.light');
 // One provisional floral clasp on the front of the collar opening. One component,
 // not duplicated on left/right; geometry is attached to T1.
 const center=[0,.835,0],clasp='collar.clasp';
 // Project the clasp backing onto the real front-facing garment surface in the
 // collar parent frame. This is a surface mount, not a camera-facing overlay.
 const restToLocal=p=>p.map((v,i)=>(v-body.headCenter[i])/A.scale+master.rig.faceCenter[i]);
 const backing=out.filter(q=>q.id==='inner.torso'||q.id==='breastplate').map(q=>q.v.map(p=>restToLocal(F[C].inverse(p))));
 function surfaceZ(x,y){
  let front=-Infinity;
  for(const vs of backing)for(let j=1;j<vs.length-1;j++){
   const [a,b,c]=[vs[0],vs[j],vs[j+1]],d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);if(Math.abs(d)<1e-10)continue;
   const u=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/d,v=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/d;
   if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)front=Math.max(front,(1-u-v)*a[2]+u*b[2]+v*c[2]);
  }
  return Number.isFinite(front)?front:null;
 }
 // Keep the backing within the existing garment; a missing surface disables it.
 const baseZ=surfaceZ(center[0],center[1]);
 const p=(x,y,z=0)=>inset(center[0]+x,center[1]+y,(surfaceZ(center[0]+x,center[1]+y)??baseZ)+.006+z);
 if(baseZ!==null)for(let k=0;k<20;k++){let a=k*Math.PI/10,b=(k+1)*Math.PI/10;const r=.046*(1+.13*Math.cos(5*a)),q=.046*(1+.13*Math.cos(5*b));push(clasp,[p(0,0,.012),p(r*Math.sin(a),r*Math.cos(a)),p(q*Math.sin(b),q*Math.cos(b))],'weapon.trim');}
 return {...z,polys:[...out,...newParts],neckCollarU4:{provisional:true,neckRings:spec.neckRings.map(r=>r.parent),collarParent:C,added:newParts.length,openingDegrees:spec.openingDegrees}};
}

/* Same world meshes, same depth buffer, different fixed camera.
   Lower and lateral cropping of torso/shoulders is intentional; head/hair must fit.
   No weapons, hands or separate portrait-only armor. */
function renderUnifiedPortrait(engines,z,yaw=18,{size=300,open=1,hair=engines.face.hair,textures=null,neckCollar=true}={}){
 if(!Number.isInteger(size)||size<80||size>1254)throw Error('invalid portrait resolution');
 if(neckCollar)z=withUnifiedNeckCollar(engines,z);
 const {body,face,master}=engines,A=createUnifiedHeadFrame({frames:z.r.F,nodes:body.N,headCenter:body.headCenter,bodyRadius:body.bodyRadius,faceCenter:master.rig.faceCenter,faceRadius:master.rig.faceRadius,cameraYaw:yaw});
 const selected=z.polys.filter(q=>/^(under\.neck|inner\.torso|breastplate|cape|collar\..+|shoulder\.[123]\.[LR]|sleeve\.[LR]|upperArmor\.[LR])$/.test(q.id));
 const ang=yaw*Math.PI/180,c=Math.cos(ang),s=Math.sin(ang),S=size*.52,C=[size*.5,size*.43];
 const projectWorld=p=>{const [x,y,zz]=p.map((v,i)=>(v-A.origin[i])/A.scale);return [C[0]+S*(x*c+zz*s),C[1]+S*y,-x*s+zz*c];};
 const project=v=>projectWorld(A.world(v));
 const base=body.raster({...z,polys:selected},yaw,true,{width:size,height:size,project:projectWorld});
 const image=face.render({yaw:A.effectiveYaw,open,hair,textures,externalPose:A.cameraPose,target:{width:size,height:size,project,base}});
 const visibleParts={};let headEdge=0;
 for(let i=0;i<image.ids.length;i++){
  if(image.ids[i]){const x=i%size,y=Math.floor(i/size);if(x===0||y===0||x===size-1||y===size-1)headEdge++;continue;}
  const id=base.ids[i];if(id>=0){const name=base.names[id];visibleParts[name]=(visibleParts[name]||0)+1;}
 }
 return {...image,base,visibleParts,headEdge,selectedCount:selected.length,frame:A,camera:{yaw,size,scale:.52,center:[.5,.43],mode:'orthographic-upper-body'}};
}
