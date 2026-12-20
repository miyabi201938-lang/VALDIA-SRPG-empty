/* Workbench v002: local seam-corrected pose from v041 + existing FK, not a formal asset.
 * Rigid core uses the unchanged v001 socket and v037 attachment. A smooth inverse
 * coordinate transition protects the collar and stationary blade. This is a
 * fixed-view seam repair; transitional regions are not rigid/hidden-surface meshes.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const rigDir=process.env.VALDIA_RIG_DIR||path.resolve(__dirname,'../../docs/character-rig');
const v1=process.env.VALDIA_MIRA_V001||path.resolve(__dirname,'mira-visible-art-connection-v001.cjs');
const {sockets}=require(v1), {attach}=require(path.join(rigDir,'mira-field-artwork-local-anchor-v037.cjs'));
const W=1025,H=1535;
const chestPoly=[[403,410],[431,373],[470,351],[512,350],[558,362],[600,356],[646,377],[684,415],[700,445],[681,480],[667,518],[675,560],[671,603],[665,638],[642,667],[601,680],[568,665],[538,642],[510,645],[472,637],[451,612],[449,578],[447,548],[434,523],[419,495],[409,467],[401,445]];
// Blade/guard front occluder: conservative envelope around the observed rigid sword.
const swordPoly=[[867,153],[865,183],[828,242],[557,651],[583,677],[569,700],[546,691],[511,667],[463,652],[439,640],[440,624],[465,614],[506,633],[521,619],[840,174]];
const capeLower=[[390,433],[419,412],[437,399],[458,387],[486,376],[514,374],[541,379],[560,386],[582,378],[600,381],[623,394],[648,413],[675,434],[710,448]];
const collarLine=[[340,279],[410,278],[437,273],[449,268],[461,268],[478,273],[491,278],[506,287],[521,296],[535,304],[549,307],[566,298],[580,292],[596,287],[620,282],[680,280]];
const smooth=(l,h,x)=>{const t=Math.max(0,Math.min(1,(x-l)/(h-l)));return t*t*(3-2*t);};
function distancePoly(x,y,p){
 let inside=false,min=Infinity;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[j],[c,d]=p[i],dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
  min=Math.min(min,Math.hypot(x-a-t*dx,y-b-t*dy));
  if((d>y)!==(b>y)&&x<(a-c)*(y-d)/(b-d)+c)inside=!inside;
 }
 return inside?min:-min;
}
function lineAt(x,points=collarLine){
 if(x<=points[0][0])return points[0][1];
 for(let i=1;i<points.length;i++)if(x<=points[i][0]){
  const [l,a]=points[i-1],[r,b]=points[i];return a+(b-a)*(x-l)/(r-l);
 }return points[points.length-1][1];
}
function weightHead(x,y){
 // Entire face/hair above the neck transition carries the skull transform.
 if(x<330||x>690||y>315)return 0;
 const side=smooth(330,375,x)*(1-smooth(657,690,x)),line=lineAt(x);
 return side*(1-smooth(line-25,line-1,y));
}
function weightChest(x,y){
 if(x<390||x>710||y<345||y>690)return 0;
 const inside=distancePoly(x,y,chestPoly);
 const bladeClearance=-distancePoly(x,y,swordPoly);
 // The cape clasp and cape's lower edge are foreground occluders, not
 // part of the chest plate. Preserve their original visible geometry.
 const claspClearance=Math.hypot(x-559,y-358)-30;
 const capeWeight=smooth(1,27,y-lineAt(x,capeLower));
 const claspWeight=smooth(5,28,claspClearance);
 return smooth(0,32,inside)*smooth(7,34,bladeClearance)*capeWeight*claspWeight;
}
function inverseMap(sock){
 const a=sock.pivot;
 const [A,B,C]=attach([a,[a[0]+1,a[1]],[a[0],a[1]+1]],a,sock);
 const u=[B[0]-A[0],B[1]-A[1]],v=[C[0]-A[0],C[1]-A[1]];
 assert.ok(Math.abs(Math.hypot(...u)-1)<1e-9&&Math.abs(Math.hypot(...v)-1)<1e-9);
 return (x,y)=>{const dx=x-A[0],dy=y-A[1];return [a[0]+dx*u[0]+dy*u[1],a[1]+dx*v[0]+dy*v[1]];};
}
function sample(src,x,y,out,i){
 // Bilinear premultiplied-alpha resampling; fully unchanged pixels copied separately.
 const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
 let a=0,r=0,g=0,b=0;
 for(let j=0;j<2;j++)for(let k=0;k<2;k++){
  const xx=ix+k,yy=iy+j;if(xx<0||yy<0||xx>=W||yy>=H)continue;
  const q=(yy*W+xx)*4,w=(k?fx:1-fx)*(j?fy:1-fy)*src[q+3]/255;
  a+=w;r+=w*src[q];g+=w*src[q+1];b+=w*src[q+2];
 }
 if(a<1/510){out.fill(0,i,i+4);return;}
 out[i]=Math.round(r/a);out[i+1]=Math.round(g/a);out[i+2]=Math.round(b/a);out[i+3]=Math.round(a*255);
}
function render(src,socks){
 const dst=Buffer.from(src),Hinv=inverseMap(socks.head),Cinv=inverseMap(socks.chest);
 const identity=[socks.head,socks.chest].every(s=>s.delta.every(x=>Math.abs(x)<1e-10)&&Math.abs(s.angle)<1e-10);
 const stats={headCore:0,headTransition:0,chestCore:0,chestTransition:0,protectedBlade:0};
 if(identity)return {dst,stats};
 for(let y=0;y<690;y++)for(let x=330;x<710;x++){
  const i=(y*W+x)*4,h=weightHead(x+.5,y+.5),c=weightChest(x+.5,y+.5);
  if(x>=390&&x<=710&&y>=345&&y<690&&distancePoly(x+.5,y+.5,swordPoly)>=-7)stats.protectedBlade++;
  if(!h&&!c)continue;
  const w=h||c,inv=h?Hinv:Cinv,[sx,sy]=inv(x+.5,y+.5);
  if(src[i+3])stats[h?(w>.999?'headCore':'headTransition'):(w>.999?'chestCore':'chestTransition')]++;
  sample(src,x+(sx-x-.5)*w,y+(sy-y-.5)*w,dst,i);
 }
 return {dst,stats};
}
function checker(b){
 const r=Buffer.alloc(b.length);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,c=((x>>5)+(y>>5))%2?225:170,a=b[i+3]/255;for(let k=0;k<3;k++)r[i+k]=Math.round(b[i+k]*a+c*(1-a));r[i+3]=255;}
 return r;
}
function main(){
 const [pngPath,rgbaPath,framesPath,out]=process.argv.slice(2);
 const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
 assert.equal(hash(fs.readFileSync(pngPath)),'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36');
 const src=fs.readFileSync(rgbaPath);assert.equal(src.length,W*H*4);assert.equal(hash(src),'d9558dd581ecb37b17580890de634ff9cca4b09a17c665bf9a54a65cfaf35160');
 const frames=JSON.parse(fs.readFileSync(framesPath));const stand=render(src,sockets(frames,'stand',0));assert.deepEqual(stand.dst,src);
 fs.mkdirSync(out,{recursive:true});
 for(const {mode,t} of frames){if(mode==='stand')continue;
  const s=sockets(frames,mode,t),r=render(src,s),name=mode+'-'+t;
  let internalGaps=0,bladeChange=0,neckGaps=0,claspChange=0;
  for(let y=267;y<=305;y++)for(let x=468;x<=578;x++){const i=(y*W+x)*4;if(src[i+3]>240&&r.dst[i+3]===0)neckGaps++;}
  for(let y=325;y<=391;y++)for(let x=525;x<=592;x++){const i=(y*W+x)*4;if(Math.hypot(x+.5-559,y+.5-358)<=30&&!src.subarray(i,i+4).equals(r.dst.subarray(i,i+4)))claspChange++;}
  for(let y=345;y<690;y++)for(let x=390;x<710;x++){
   const i=(y*W+x)*4;if(src[i+3]>240&&r.dst[i+3]===0)internalGaps++;
   if(distancePoly(x+.5,y+.5,swordPoly)>=-7&&!src.subarray(i,i+4).equals(r.dst.subarray(i,i+4)))bladeChange++;
  }
  if(mode==='ready'){
   assert.equal(internalGaps,0,'chest transparency gap');assert.equal(neckGaps,0,'neck transparency gap');
   assert.equal(bladeChange,0,'protected sword pixels changed');assert.equal(claspChange,0,'protected clasp pixels changed');
  }
  fs.writeFileSync(path.join(out,name+'.rgba'),r.dst);fs.writeFileSync(path.join(out,name+'-checker.rgba'),checker(r.dst));
  console.log(JSON.stringify({name,stats:r.stats,internalGaps,neckGaps,bladeChange,claspChange,head:s.head,chest:s.chest,rgbaSha:hash(r.dst)}));
 }
}
if(require.main===module)main();
module.exports={render,weightHead,weightChest};
