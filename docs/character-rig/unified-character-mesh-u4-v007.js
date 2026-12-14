/* U4 v007 supported cape drape prototype. Diagnostic only; no formal export. */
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
 z=withCurvedUpperArmor(engines,z);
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
 const clasp='collar.clasp';
 // Project the clasp backing onto the real front-facing garment surface in the
 // collar parent frame. This is a surface mount, not a camera-facing overlay.
 const restToLocal=p=>p.map((v,i)=>(v-body.headCenter[i])/A.scale+master.rig.faceCenter[i]);
 const backing=out.filter(q=>q.id==='inner.torso'||q.id==='breastplate'||q.id==='cape').map(q=>q.v.map(p=>restToLocal(F[C].inverse(p))));
 const anchor=z.curvedUpperU4?.frontClosure?.map(p=>restToLocal(F[C].inverse(p)));
 const center=anchor?anchor[0].map((v,i)=>(v+anchor[1][i])/2):[0,.80,0];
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
 const surfaceBase=surfaceZ(center[0],center[1]);
 const baseZ=anchor?Math.max(center[2],surfaceBase??-Infinity):surfaceBase;
 const p=(x,y,z=0)=>inset(center[0]+x,center[1]+y,Math.max(surfaceZ(center[0]+x,center[1]+y)??baseZ,baseZ)+.012+z);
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

/* T6-local working dimensions. Original design lock supplies qualitative geometry,
   not numeric radii. The cape reuses the original moving lower rows and replaces
   only its upper attachment region with a continuous wrapped sheet. */
function withCurvedUpperArmor(engines,z,referenceOnly=false){
 if(z.curvedUpperU4)return z;
 if(!referenceOnly&&!engines.capeRestLengthsU4){const ref=withCurvedUpperArmor(engines,engines.body.pose(0,'stand'),true);engines.capeRestLengthsU4=ref.curvedUpperU4.edgeLengths.slice();}
 const {body,master}=engines,F=z.r.F["thoracic.T6"],origin=body.N["thoracic.T6"].pivot;
 const local=p=>F.inverse(p).map((v,i)=>v-origin[i]),world=p=>F.apply(p.map((v,i)=>v+origin[i]));
 const out=z.polys.filter(q=>q.id!=="breastplate"&&q.id!=="inner.torso"&&q.id!=="cape"),added=[];
 const push=(id,v,materialId,backMaterialId=null)=>added.push({id,v:v.map(world),materialId,backMaterialId,assetId:master.characterId+"/"+id});
 const N=40,R=12;
 function torso(a,t,armor){
  const front=Math.max(0,Math.cos(a)),side=Math.abs(Math.sin(a));
  const top=-135+38*front**5+8*side**2;
  const bottom=armor?135:170;
  const y=top+(bottom-top)*t;
  const rx=(armor?154:148)+(armor?15:9)*Math.sin(Math.PI*t*.9)-(armor?37:34)*t*t;
  const rz=(armor?122:116)+(armor?20:12)*Math.sin(Math.PI*t*.92)-23*t*t;
  const lobes=armor?17*Math.exp(-(((t-.34)/.32)**2))*Math.exp(-(((side-.43)/.28)**2))*front:0;
  return [rx*Math.sin(a),y,25+rz*Math.cos(a)+lobes];
 }
 // Keep the underlayer inside the chest plate, but let the white neckline show.
 for(const armor of [false,true])for(let j=0;j<R;j++)for(let i=0;i<N;i++){
  const a=2*Math.PI*i/N,b=2*Math.PI*(i+1)/N,t=j/R,u=(j+1)/R;
  const q=(a,t)=>torso(a,t,armor);
  const p=[q(a,t),q(b,t),q(b,u),q(a,u)];
  if(!armor)for(const v of p)v[1]-=5*(1-t);
  push(armor?"breastplate":"inner.torso",p,armor?"metal.chest":"cloth.light");
 }
 // Thin central silver seam, on the actual curved front. No extra belts or ornament.
 for(let j=0;j<R;j++){
  const p=[torso(-.010,j/R,true),torso(.010,j/R,true),torso(.010,(j+1)/R,true),torso(-.010,(j+1)/R,true)];
  for(const v of p)v[2]+=1.5;
  push("breastplate",p,"weapon.blade");
 }
 const old=z.polys.filter(q=>q.id==="cape");
 if(old.length!==48)throw Error("legacy cape topology changed");
 const rows=[];
 for(let j=0;j<9;j++){
  const row=[];
  for(let i=0;i<=6;i++)row.push(local(j===8?(i===6?old[47].v[2]:old[42+i].v[3]):(i===6?old[j*6+5].v[1]:old[j*6+i].v[0])));
  rows.push(row);
 }
 const shoulder=(side)=>{const p=z.polys.filter(q=>q.id==="shoulder.1."+side).flatMap(q=>q.v.map(local));
  return [0,1,2].map(k=>[Math.min(...p.map(v=>v[k])),Math.max(...p.map(v=>v[k]))]);};
 const L=shoulder("L"),Q=shoulder("R"),anchor=(b,front)=>[(b[0][0]+b[0][1])/2,b[1][0]-9,front?b[2][1]+7:b[2][0]-9];
 const top=[[-3,-112,170],anchor(Q,true),anchor(Q,false),[0,-155,-150],anchor(L,false),anchor(L,true),[3,-112,170]];
 const interp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
 const subdiv=row=>Array.from({length:13},(_,i)=>i%2?interp(row[(i-1)/2],row[(i+1)/2],.5):row[i/2]);

 // A radial path around the torso, rather than a straight chord through it.
 const cols=25,refine=row=>Array.from({length:cols},(_,i)=>{const t=i/(cols-1)*(row.length-1),k=Math.min(row.length-2,Math.floor(t));return interp(row[k],row[k+1],t-k);});
 const start=refine(top),join=refine(rows[2]),centerZ=25;
 const polar=p=>({a:Math.atan2(p[0],p[2]-centerZ),r:Math.hypot(p[0],p[2]-centerZ),y:p[1]});
 // Unwrap right-to-left along the back, with the center at -PI.
 const unwrap=(a,i)=>i>=(cols-1)/2&&a>0?a-2*Math.PI:a;
 const polarRow=row=>row.map((p,i)=>{const q=polar(p);return {...q,a:unwrap(q.a,i)};});
 const A=polarRow(start),B=polarRow(join);
 // Legacy lower cape is ordered left-to-right in x. At the back the same order
 // corresponds to descending unwrapped angle.
 const solids=[...added.filter(q=>q.id==="breastplate"||q.id==="inner.torso"),...out.filter(q=>/^shoulder\.[123]\.[LR]$/.test(q.id)||/^upperArmor\.[LR]$/.test(q.id))];
 const tris=solids.flatMap(q=>{const v=q.v.map(local),ts=[];for(let j=1;j<v.length-1;j++){const t=[v[0],v[j],v[j+1]];ts.push({v:t,lo:Math.min(...t.map(p=>p[1])),hi:Math.max(...t.map(p=>p[1]))});}return ts;});
 // Intersect a horizontal plane with real armor triangles, then intersect
 // its 2D segments with the outward radial ray. No assumed collider ellipse.
 function envelope(a,y){
  const dx=Math.sin(a),dz=Math.cos(a);let far=0;
  for(const t of tris){if(y<t.lo||y>t.hi)continue;const p=[];
   for(let i=0;i<3;i++){const u=t.v[i],v=t.v[(i+1)%3],dy=v[1]-u[1];if(Math.abs(dy)<1e-9)continue;const k=(y-u[1])/dy;if(k>=0&&k<=1)p.push([u[0]+k*(v[0]-u[0]),u[2]+k*(v[2]-u[2])-centerZ]);}
   if(p.length<2)continue;
   const [u,v]=p,ex=v[0]-u[0],ez=v[1]-u[1],det=dx*ez-dz*ex;if(Math.abs(det)<1e-9)continue;
   const r=(u[0]*ez-u[1]*ex)/det,k=(u[0]*dz-u[1]*dx)/det;
   if(k>=-1e-7&&k<=1+1e-7&&r>far)far=r;
  }return far;
 }

 // Upper support is sampled vertically on the actual moving shoulder plates.
 // Work in T6 coordinates; local +Y is downward, not a gravity integration.
 const shoulderTris=out.filter(q=>/^shoulder\.1\.[LR]$/.test(q.id)).flatMap(q=>{const v=q.v.map(local),ts=[];for(let i=1;i<v.length-1;i++)ts.push([v[0],v[i],v[i+1]]);return ts;});
 function supportY(x,z){
  let top=Infinity;
  for(const [a,b,c] of shoulderTris){const d=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]);if(Math.abs(d)<1e-9)continue;
   const u=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/d,v=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/d;
   if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)top=Math.min(top,(1-u-v)*a[1]+u*b[1]+v*c[1]);}
  return Number.isFinite(top)?top:null;
 }

 let supportCount=0,maxSupportDrop=0;const supportIndices=[];
 // Choose four real upper shoulder vertices nearest the original attachment
 // locations, rejecting lower faces of the shoulder shell.
 for(const i of [4,8,16,20]){
  const p=start[i],side=i<12?"R":"L";
  const verts=out.filter(q=>q.id==="shoulder.1."+side).flatMap(q=>q.v.map(local));
  const minY=Math.min(...verts.map(v=>v[1]));
  const candidates=verts.filter(v=>v[1]<=minY+24).sort((a,b)=>Math.hypot(a[0]-p[0],a[2]-p[2])-Math.hypot(b[0]-p[0],b[2]-p[2]));
  if(!candidates.length)continue;
  const v=candidates[0],y=v[1]-5;
  // Support points are on the real shoulder's upper band, with a small gap.
  const q=[v[0],y,v[2]],change=Math.hypot(...q.map((x,k)=>x-p[k]));
  if(change>95)continue;
  maxSupportDrop=Math.max(maxSupportDrop,Math.abs(y-p[1]));start[i]=q;
  const n=polar(q);A[i]={...n,a:unwrap(n.a,i)};supportCount++;supportIndices.push(i);
 }
 // Blend the anchor changes across the first row to avoid a kink.
 for(let i=1;i<cols-1;i++)if(![4,8,16,20].includes(i)){
  const k=Math.floor(i/4)*4,l=Math.min(cols-1,k+4),t=(i-k)/(l-k);
  if(k===8||k===12||l===12)continue;
  start[i]=interp(start[k],start[l],t);const n=polar(start[i]);A[i]={...n,a:unwrap(n.a,i)};
 }
 const raw=[];
 for(let j=0;j<=12;j++){const t=j/12,w=Math.sin(Math.PI*t);
  raw.push(A.map((p,i)=>{const edge=Math.abs(i-(cols-1)/2)/((cols-1)/2),sag=9*w*(.35+.65*edge*edge);
   return {a:p.a+(B[i].a-p.a)*t,y:p.y+(B[i].y-p.y)*t+12*w+sag,r:p.r+(B[i].r-p.r)*t};}));
 }

 for(const row of rows.slice(3))raw.push(polarRow(refine(row)));

 let projected=0,maxLift=0;
 const req=raw.map(row=>row.map(p=>{let e=0;for(const da of [-.035,0,.035])for(const dy of [-4,0,4])e=Math.max(e,envelope(p.a+da,p.y+dy));return Math.max(p.r,e?e+5:p.r);}));
 const radii=req.map((row,j)=>row.map((r,i)=>{let v=r;for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const q=req[j+dj]?.[i+di];if(q!==undefined)v=Math.max(v,q-30*Math.hypot(di,dj));}return v;}));
 const fixed=(j,i)=>j===0&&(i===0||i===cols-1||supportIndices.includes(i));
 const point=(j,i)=>{if(fixed(j,i))return start[i];const p=raw[j][i],r=radii[j][i];return [r*Math.sin(p.a),p.y,centerZ+r*Math.cos(p.a)];};
 const box=v=>({v,lo:[0,1,2].map(k=>Math.min(...v.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(p=>p[k])))});
 const colliders=tris.map(t=>box(t.v)),bins=new Map(),binSize=24;
 for(const t of colliders)for(let k=Math.floor(t.lo[1]/binSize);k<=Math.floor(t.hi[1]/binSize);k++){if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t);}
 const findContacts=()=>{
  const bad=new Set();let count=0;
  for(let j=0;j<raw.length-1;j++)for(let i=0;i<cols-1;i++){
   const ij=[[j,i],[j,i+1],[j+1,i+1],[j+1,i]],v=ij.map(([j,i])=>point(j,i));
   for(const tri of [[v[0],v[1],v[2]],[v[0],v[2],v[3]]]){
    const t=box(tri),near=new Set();
    for(let k=Math.floor(t.lo[1]/binSize);k<=Math.floor(t.hi[1]/binSize);k++)for(const q of bins.get(k)||[])near.add(q);
    for(const q of near)if(body.crossTriangles(t,q)){count++;for(const [j,i] of ij)if(!fixed(j,i))bad.add(j*cols+i);}
   }
  }return {bad,count};
 };
 let contact=findContacts(),initialContacts=contact.count,passes=0;
 // Resolve only intersecting cells, keeping the attachment points fixed.
 for(;passes<12&&contact.count;passes++){
  const hit=[...contact.bad];for(const k of hit){const j=Math.floor(k/cols),i=k%cols;radii[j][i]+=7;}
  contact=findContacts();
 }

 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const edges=[];for(let j=0;j<raw.length;j++)for(let i=0;i<cols;i++){if(i+1<cols)edges.push([j,i,j,i+1]);if(j+1<raw.length)edges.push([j,i,j+1,i]);}
 const lengths=()=>edges.map(([j,i,k,l])=>distance(point(j,i),point(k,l)));
 const neutral=referenceOnly?null:engines.capeRestLengthsU4;
 const strain=v=>neutral&&neutral.length===v.length?v.map((x,i)=>(x-neutral[i])/Math.max(neutral[i],1e-6)):null;
 const mean=v=>v?v.reduce((s,x)=>s+Math.abs(x),0)/v.length:null;
 const beforeStrain=mean(strain(lengths()));let lengthPasses=0;
 if(neutral&&neutral.length===edges.length&&contact.count===0){
  const adjacent=Array.from({length:raw.length*cols},()=>[]);
  edges.forEach(([j,i,k,l],id)=>{adjacent[j*cols+i].push({j:k,i:l,id});adjacent[k*cols+l].push({j,i,id});});
  const score=(j,i)=>adjacent[j*cols+i].reduce((sum,q)=>{const l=distance(point(j,i),point(q.j,q.i)),ref=neutral[q.id];return sum+((l-ref)/Math.max(ref,12))**2;},0);
  // Conservative scalar position constraints: no change to the angular or vertical
  // cloth coordinates, no change to fixed closure; reject collision regressions.
  for(let pass=0;pass<5;pass++){
   const saved=radii.map(row=>row.slice()),startScore=mean(strain(lengths()));
   for(let j=0;j<raw.length;j++)for(let i=0;i<cols;i++){
    if(fixed(j,i))continue;const old=radii[j][i];let best=old,bestScore=score(j,i);
    for(const d of [-4,-2,2,4]){const cand=Math.max(req[j][i],old+d);if(cand>old+4)continue;radii[j][i]=cand;const v=score(j,i);if(v<bestScore){bestScore=v;best=cand;}}
    radii[j][i]=best;
   }
   const next=mean(strain(lengths())),test=findContacts();
   if(test.count||next>startScore+1e-10){for(let j=0;j<radii.length;j++)for(let i=0;i<cols;i++)radii[j][i]=saved[j][i];break;}
   contact=test;lengthPasses++;
  }
 }
 const cloth=raw.map((row,j)=>row.map((p,i)=>{const r=radii[j][i],lift=r-p.r;if(lift>1e-8){projected++;maxLift=Math.max(maxLift,lift);}return point(j,i);}));
 const edgeLengths=lengths(),edgeStrain=strain(edgeLengths);
 const lengthStats={beforeMeanAbsStrain:beforeStrain,acceptedPasses:lengthPasses,sum:edgeLengths.reduce((a,b)=>a+b,0),meanAbsStrain:edgeStrain?edgeStrain.reduce((s,v)=>s+Math.abs(v),0)/edgeStrain.length:null,maxAbsStrain:edgeStrain?Math.max(...edgeStrain.map(Math.abs)):null};
 for(let j=0;j<cloth.length-1;j++)for(let i=0;i<cols-1;i++){
  const v=[cloth[j][i],cloth[j][i+1],cloth[j+1][i+1],cloth[j+1][i]];
  // Back-side material remains a separate surface property of the same sheet.
  push("cape",v,"cape.outer","cape.lining");
 }

 return {...z,polys:[...out,...added],curvedUpperU4:{provisional:true,chestRings:R+1,capeRows:cloth.length,capeColumns:cols,oneSheet:true,frontClosure:[world(cloth[0][0]),world(cloth[0][cols-1])],clearance:{projected,maxLift,initialContacts,remainingContacts:contact.count,passes},support:{count:supportCount,maxSupportDrop,sagAmplitude:9,maxFinalOffset:Math.max(0,...supportIndices.map(i=>Math.hypot(...point(0,i).map((v,k)=>v-start[i][k]))))},edgeLengths,lengthStats,oldCapePolys:old.length,newCapePolys:(cloth.length-1)*(cols-1),added:added.length}};
}
