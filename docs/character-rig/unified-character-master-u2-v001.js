/* U2 shared master loader. Diagnostic only; no formal export. */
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
function loadMasterEngines(bodyHTML,faceHTML,master){
 const m=validateArtMaster(master),script=s=>s.split('<'+'script>')[1],rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 const bodyCode=script(bodyHTML).split('const c=document.getElementById("c")')[0];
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
 // The old whole-body geometry is retained in U2; only its palette is replaced.
 const body=new Function(bodyCode+'\nreturn {pose:bridgePose,raster,transform,N,headCenter:headCenter49,bodyRadius:hairScale49,profile:profile50};')();
 const legacyRaster=body.raster,profile={...body.profile,characterId:m.characterId,profileId:m.characterId+'.'+m.revision,palette:m.materials.palette};
 for(const key of Object.keys(body.profile.palette))if(!profile.palette[key])throw Error('missing legacy material '+key);
 body.raster=(z,yaw)=>legacyRaster(z,yaw,false,profile);
 const face=new Function('MASTER','RGB',fc+'\nreturn {render:faceRender,mesh:faceMesh,hairMesh:Hmesh,hair:Hrest,points:MIRA_POINTS,faceCenter:Hcenter};')(m,rgb);
 return {body,face,master:m,identity:{characterId:m.characterId,revision:m.revision},profile};
}
