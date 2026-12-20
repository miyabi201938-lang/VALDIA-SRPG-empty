/* v007: original-art rigid upper-body group; temporarily lock head to collar/chest to prevent stretch.
 * This is a small-pose production experiment, not independently articulated neck or complete 3D mesh. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const rigDir=process.env.VALDIA_RIG_DIR||path.resolve(__dirname,'../../docs/character-rig');
const {attach}=require(path.join(rigDir,'mira-field-artwork-local-anchor-v037.cjs'));
const W=1025,H=1535,hash=b=>crypto.createHash('sha256').update(b).digest('hex'),pivot=[527,477];
const smooth=(l,h,x)=>{let t=Math.max(0,Math.min(1,(x-l)/(h-l)));return t*t*(3-2*t);};
// Expanded visible chest and belt contour: gold bands inside, feather only outside contour.
const chest=[[405,410],[430,382],[460,366],[489,372],[525,378],[557,383],[584,378],[609,371],[640,385],[670,408],[686,434],[674,480],[662,514],[653,546],[650,576],[653,609],[650,639],[618,668],[590,667],[558,643],[528,635],[498,630],[466,627],[458,612],[461,584],[452,554],[439,531],[425,508],[414,487],[408,466],[407,443]];
function sd(x,y,p){let inside=false,m=Infinity;for(let i=0,j=p.length-1;i<p.length;j=i++){let [a,b]=p[j],[c,d]=p[i],dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));m=Math.min(m,Math.hypot(x-a-t*dx,y-b-t*dy));if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;}return inside?m:-m;}
function socket(frames,f){const rest=frames[0],a=rest.nodes['thoracic.T6'],b=f.nodes['thoracic.T6'],rp=rest.nodes.pelvis.anchor,np=f.nodes.pelvis.anchor,sy=(1460-164)/((rest.nodes['foot.talus.R'].anchor[1]+rest.nodes['foot.talus.L'].anchor[1])/2-rest.nodes.skull.anchor[1]),sx=sy*.4539985638739945/.911615274409227,angle=q=>Math.atan2(-q.vertical[0]*sx,q.vertical[1]*sy);return {pivot,delta:[(b.anchor[0]-np[0]-(a.anchor[0]-rp[0]))*sx,(b.anchor[1]-np[1]-(a.anchor[1]-rp[1]))*sy],angle:angle(b)-angle(a)};}
function map(s){let [A,B,C]=attach([pivot,[pivot[0]+1,pivot[1]],[pivot[0],pivot[1]+1]],pivot,s),u=[B[0]-A[0],B[1]-A[1]],v=[C[0]-A[0],C[1]-A[1]];let err=Math.max(Math.abs(Math.hypot(...u)-1),Math.abs(Math.hypot(...v)-1),Math.abs(u[0]*v[0]+u[1]*v[1]));assert.ok(err<1e-9);return {err,inv:(x,y)=>[pivot[0]+(x-A[0])*u[0]+(y-A[1])*u[1],pivot[1]+(x-A[0])*v[0]+(y-A[1])*v[1]]};}
function sample(src,x,y){let ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,a=0,c=[0,0,0];for(let j=0;j<2;j++)for(let k=0;k<2;k++){let xx=ix+k,yy=iy+j;if(xx<0||xx>=W||yy<0||yy>=H)continue;let q=(yy*W+xx)*4,w=(k?fx:1-fx)*(j?fy:1-fy)*src[q+3]/255;a+=w;for(let m=0;m<3;m++)c[m]+=src[q+m]*w;}return a<1/510?[0,0,0,0]:[...c.map(z=>Math.round(z/a)),Math.round(a*255)];}
function nearBlade(blade,x,y){let xx=Math.floor(x),yy=Math.floor(y);for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){let a=xx+dx,b=yy+dy;if(a>=0&&a<W&&b>=0&&b<H&&blade[4*(b*W+a)+3]>12)return true;}return false;}
function weight(x,y){
 // Entire visible head and hair, neck, collar: a single rigid source transform.
 // Collar and gold clasp inside the full weight zone; only soft cape margins feather.
 if(y<280)return 1-smooth(675,700,x);
 let side=smooth(385,435,x)*(1-smooth(620,685,x));
 let top=side*(1-smooth(380,405,y));
 if(y<307)top=Math.max(top,(1-smooth(274,307,y))*(1-smooth(675,700,x)));
 const plate=smooth(-10,0,sd(x,y,chest));
 return Math.max(top,plate);
}
// Trace lower cloth edge independently; cloth above this line may cover the
// shoulder plate in the foreground. A color gate rejects gold/metal edge pixels.
const capeEdge=[[310,391],[320,374],[340,352],[360,345],[380,347],[400,352],[420,357],[440,364],[455,369],[470,375],[490,379],[510,374],[530,376],[545,378],[560,383],[580,378],[600,369],[620,370],[640,382],[660,394],[680,411]];
function edgeY(x){for(let i=1;i<capeEdge.length;i++)if(x<=capeEdge[i][0]){let [a,b]=capeEdge[i-1],[c,d]=capeEdge[i];return b+(d-b)*(x-a)/(c-a);}return 410;}
function render(src,base,blade,plate,oldArm,arm,weapon,s){
 let {err,inv}=map(s),dst=Buffer.from(base),stats={rigidError:err,rigidCore:0,feather:0,bladeBacking:0,unresolvedBacking:0,foregroundKept:0,oldCollarSilhouetteLoss:0,transformedCollarInteriorHoles:0,collarCore:0,visibleRigidCore:0,oldArmRejected:0,edgeKept:0,capeForeground:0};
 for(let y=0;y<700;y++)for(let x=245;x<780;x++){
  let i=(y*W+x)*4,[sx,sy]=inv(x+.5,y+.5);
  // The destination of the transformed region OR the previous pose's region is covered
  // to clear old head pixels rather than leave a doubled silhouette.
  let w=Math.max(weight(sx,sy),weight(x+.5,y+.5));
  if(w<=0)continue;
  const c=sample(src,sx-.5,sy-.5);
  const capeFront=sy>305&&sx>315&&sx<680&&sy<edgeY(sx)-2&&c[3]>245&&c[0]<105&&c[1]<100&&c[2]<115&&Math.abs(c[0]-c[2])<36;
  const fg=capeFront?weapon[i+3]:Math.max(arm[i+3],weapon[i+3]);if(capeFront&&arm[i+3]>0)stats.capeForeground++;
  if(fg>230){stats.foregroundKept++;continue;}w*=1-fg/255;
  let p;
  if(!capeFront&&sy>340&&sample(oldArm,sx-.5,sy-.5)[3]>55){stats.oldArmRejected++;continue;}
  if(nearBlade(blade,sx,sy)){
   p=sample(plate,sx-.5,sy-.5);
   if(p[3]<230){stats.unresolvedBacking++;continue;}stats.bladeBacking++;
  }else p=c;
  // Chest polygon shouldn't overwrite the red cloak or outside body with empty data.
  if(y>325&&p[3]<200){continue;}
  // Keep the existing cape/shoulder outer silhouette until the cape is separated.
  // Avoid a feathered double edge in the region outside the collar and chest.
  if(y>300&&(x<430||x>620)&&(base[i+3]<245||p[3]<245)){stats.edgeKept++;continue;}
  // Alpha-aware crossfade, so the head silhouette is correctly replaced.
  const old=base[i+3]/255,an=p[3]/255,a=old*(1-w)+an*w;
  if(a<1/510)dst.fill(0,i,i+4);else{for(let c=0;c<3;c++)dst[i+c]=Math.round((base[i+c]*old*(1-w)+p[c]*an*w)/a);dst[i+3]=Math.round(a*255);}
  if(w>.999){stats.rigidCore++;if(p[3]>230)stats.visibleRigidCore++;if(sx>=440&&sx<=581&&sy>=265&&sy<=341)stats.collarCore++;}else stats.feather++;
 }
 for(let y=280;y<=340;y++)for(let x=450;x<=580;x++){let i=(y*W+x)*4;if(src[i+3]>240&&dst[i+3]===0)stats.oldCollarSilhouetteLoss++;}
 // New collar is moved as a rigid group. Test the *transformed* interior rather
 // than counting the intentionally vacated old collar silhouette as a hole.
 for(let y=260;y<360;y++)for(let x=420;x<625;x++){
  let [sx,sy]=inv(x+.5,y+.5),xx=Math.floor(sx),yy=Math.floor(sy);
  if(!(xx>=450&&xx<=580&&yy>=270&&yy<=340))continue;
  let solid=true;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(src[((yy+dy)*W+xx+dx)*4+3]<240)solid=false;
  if(solid&&dst[(y*W+x)*4+3]===0)stats.transformedCollarInteriorHoles++;
 }
 assert.equal(stats.transformedCollarInteriorHoles,0);
 return {dst,stats};
}
function read(f){const b=fs.readFileSync(f);assert.equal(b.length,W*H*4);return b;}
function main(){
 const [png,raw,fk,v4,v5,v6,out]=process.argv.slice(2);
 assert.equal(hash(fs.readFileSync(png)),'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36');
 const src=read(raw);assert.equal(hash(src),'d9558dd581ecb37b17580890de634ff9cca4b09a17c665bf9a54a65cfaf35160');
 const frames=JSON.parse(fs.readFileSync(fk)),blade=read(path.join(v4,'blade-guard.rgba')),plate=read(path.join(v5,'chest-texture.rgba')),oldArm=read(path.join(v6,'arm.rgba'));
 assert.equal(hash(blade),'0e4eb13f36c148958e340764079abca6f1053893c8972ecc9b0cbbb935e1fa26');assert.equal(hash(plate),'0b3b4fc477c2c775a505f70236e585edff212ec135a6d48934a1bf972c84a193');assert.equal(hash(oldArm),'b837f15d60ab8354888098c0c85913c60390b6ab189c744df80528e5d6948aed');
 fs.mkdirSync(out,{recursive:true});const results=[];
 for(let f of frames){
  if(f.mode==='stand')continue;
  let n=f.mode+'-'+f.t,base=read(path.join(v6,n+'.rgba')),arm=read(path.join(v6,n+'-arm.rgba')),weapon=read(path.join(v5,'assembled-'+n+'.rgba')),s=socket(frames,f),r=render(src,base,blade,plate,oldArm,arm,weapon,s);
  fs.writeFileSync(path.join(out,n+'.rgba'),r.dst);results.push({name:n,s,stats:r.stats,sha:hash(r.dst)});
 }console.log(JSON.stringify(results,null,2));
}
if(require.main===module)main();
