/* U1 shared skull frame adapter. Provisional scale, not anatomical measurement. */
function createUnifiedHeadFrame({frames,nodes,headCenter,bodyRadius,faceCenter=[0,-.06,.015],faceRadius=.35,cameraYaw=0}){
 const F=frames.skull;if(!F||!F.apply||!F.inverse||!Number.isFinite(bodyRadius)||bodyRadius<=0||!Number.isFinite(faceRadius)||faceRadius<=0||!Number.isFinite(cameraYaw))throw Error('invalid skull contract');
 const scale=bodyRadius/faceRadius;
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s);
 const rest=q=>add(headCenter,mul(sub(q,faceCenter),scale)),world=q=>F.apply(rest(q)),inverse=p=>add(faceCenter,mul(sub(F.inverse(p),headCenter),1/scale));
 const origin=world([0,0,0]),axes=[[1,0,0],[0,1,0],[0,0,1]].map(v=>mul(sub(world(v),origin),1/scale));
 const ang=cameraYaw*Math.PI/180,c=Math.cos(ang),s=Math.sin(ang);
 const rotate=p=>[p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c];
 const basis=axes.map(rotate),camera=p=>rotate(mul(sub(world(p),origin),1/scale));
 const neck=['cervical.C7','cervical.C6','cervical.C5','cervical.C4','cervical.C3','cervical.C2','cervical.C1','skull'].map(id=>({id,world:frames[id].apply(nodes[id].pivot)}));
 return {scale,origin,axes,world,inverse,rest,neck,cameraPose:{basis,delta:[0,0,0],world:camera},effectiveYaw:Math.atan2(basis[2][0],basis[2][2])*180/Math.PI};
}
function loadUnifiedEngines(bodyHTML,faceHTML){
 const script=s=>{const a=s.split('<'+'script>');if(a.length!==2)throw Error('unexpected source format');return a[1];};
 const bodyCode=script(bodyHTML).split('const c=document.getElementById("c")')[0];
 const faceCode=script(faceHTML).split('const FEl=')[0].replace('sourceView=null,textures=null}={}','sourceView=null,textures=null,externalPose=null}={}').replace('const P=poseFace(yaw,pitch,roll),D=3.4','const P=externalPose||poseFace(yaw,pitch,roll),D=3.4');
 if(!faceCode.includes('externalPose||poseFace')||!faceCode.includes('externalPose=null'))throw Error('face adapter incompatible');
 return {body:new Function(bodyCode+'\nreturn {pose:bridgePose,raster,transform,N,headCenter:headCenter49,bodyRadius:hairScale49,width:W,height:H};')(),face:new Function(faceCode+'\nreturn {render:faceRender,mesh:faceMesh,hairMesh:Hmesh,hair:Hrest,points:MIRA_POINTS,faceCenter:Hcenter};')()};
}
