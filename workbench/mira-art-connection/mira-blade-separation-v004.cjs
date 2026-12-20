/* Workbench v004 — measured blade silhouette and provisional chest repair. Hybrid preview retains v002 at uncertain boundaries.
 * Test only; no original modifications, formal asset/engine changes or full 3D claim.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const rigDir=process.env.VALDIA_RIG_DIR||path.resolve(__dirname,'../../docs/character-rig');
const v1=process.env.VALDIA_MIRA_V001||path.resolve(__dirname,'mira-visible-art-connection-v001.cjs');
const v2=process.env.VALDIA_MIRA_V002||path.resolve(__dirname,'mira-visible-art-seams-v002.cjs');
const {sockets}=require(v1),{render:seamRender}=require(v2),{attach}=require(path.join(rigDir,'mira-field-artwork-local-anchor-v037.cjs'));
const W=1025,H=1535;
// Artwork-measured outer plate, including the occluded center behind the sword.
// The chest belt, gold bands and visible right half are part of the same texture.
const plate=[[422,471],[423,449],[430,429],[438,407],[449,388],[466,371],[486,355],[527,347],[566,350],[605,356],[636,373],[659,393],[677,421],[681,443],[667,468],[655,492],[650,511],[645,530],[642,551],[638,568],[642,588],[645,602],[650,616],[640,636],[625,651],[611,663],[589,656],[570,643],[550,634],[526,630],[506,625],[480,620],[463,618],[468,599],[472,582],[470,563],[463,549],[454,531],[444,518],[436,503],[430,492],[423,481]];
// Observed high-contrast blade edges measured each 10 px on original v041.
// At y500 the actual right edge is x652 (old x642), causing gray contamination.
// Left edge is expanded 1 px and right edge 2 px to include outlines.
const bladeRows=[
[154,865,866],[160,855,864],[170,846,861],[180,832,857],[190,820,853],
[200,810,849],[210,800,845],[220,792,839],[230,784,833],[240,777,827],
[250,770,821],[260,764,815],[270,757,808],[280,750,801],[290,743,795],
[300,736,788],[310,730,781],[320,723,775],[330,716,768],[340,709,761],
[350,703,754],[360,696,747],[370,689,740],[380,682,734],[390,676,727],
[400,669,720],[410,662,713],[420,655,707],[430,648,700],[440,641,693],
[450,634,686],[460,627,680],[470,620,673],[480,613,666],[490,606,659],
[500,599,653],[510,592,646],[520,585,639],[530,578,633],[540,571,626],
[550,563,619],[560,556,613],[570,549,606],[580,542,599],[590,534,593],
[600,527,586],[610,525,580],[620,518,573],[628,511,565]];
// Crossguard and visible upper handle collar traced separately; hand covers grip.
const guard=[[511,628],[501,626],[491,622],[480,617],[470,613],[460,614],
[451,619],[445,625],[443,631],[445,637],[458,640],[472,644],[486,650],
[495,655],[487,665],[486,672],[495,678],[506,683],[515,678],[523,665],
[539,673],[549,680],[560,691],[568,704],[575,705],[584,696],[582,686],
[575,677],[562,666],[552,657],[548,649],[551,640],[565,628]];
const sword=[...bladeRows.map(([y,l])=>[l,y]),...guard.slice(1),...bladeRows.slice(0,-1).reverse().map(([y,l,r])=>[r,y])];
const bladeExclude=4;
const cape=[[385,428],[420,410],[442,390],[457,376],[470,369],[486,366],[500,366],[520,372],[539,376],[559,385],[579,379],[598,369],[620,377],[644,389],[668,411],[700,435]];
function inside(x,y,p){let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,c]=p[i],[d,e]=p[j];if((c>y)!==(e>y)&&x<(d-a)*(y-c)/(e-c)+a)b=!b;}return b;}
function dist(x,y,p){let m=Infinity;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[j],[c,d]=p[i],u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v)));m=Math.min(m,Math.hypot(x-a-t*u,y-b-t*v));}return m;}
function line(x,p){for(let i=1;i<p.length;i++)if(x<=p[i][0]){let [a,b]=p[i-1],[c,d]=p[i];return b+(d-b)*(x-a)/(c-a);}return p.at(-1)[1];}
// Foreground occlusion masks. Slight safety margin covers the raster antialias edge.
function front(x,y){return inside(x,y,sword)||dist(x,y,sword)<bladeExclude||Math.hypot(x-559,y-358)<30||y<=line(x,cape);}
function over(dst,i,p){const a=p[3]/255;if(a===0)return;const da=dst[i+3]/255,oa=a+da*(1-a);for(let k=0;k<3;k++)dst[i+k]=Math.round((p[k]*a+dst[i+k]*da*(1-a))/oa);dst[i+3]=Math.round(oa*255);}
const box={x0:395,y0:335,x1:710,y1:690};
function makeTexture(src){
 const tex=Buffer.alloc(src.length),primary=new Uint8Array(W*H),hidden=new Uint8Array(W*H),region=new Uint8Array(W*H);
 let visibleCount=0,hiddenCount=0;
 for(let y=box.y0;y<box.y1;y++)for(let x=box.x0;x<box.x1;x++){
  const k=y*W+x,i=k*4;if(!inside(x+.5,y+.5,plate))continue;
  region[k]=1;
  if(!front(x+.5,y+.5)&&src[i+3]>0){src.copy(tex,i,i,i+4);primary[k]=1;visibleCount++;}
  else {hidden[k]=1;hiddenCount++;}
 }
 // Extend only real observed plate pixels into unseen areas. The nearest sample
 // is a provisional hidden texture, never described as original hidden art.
 // Prefer horizontal continuation across the sword, vertical under the cape.
 const valid=(x,y)=>x>=box.x0&&x<box.x1&&y>=box.y0&&y<box.y1&&primary[y*W+x];
 for(let y=box.y0;y<box.y1;y++)for(let x=box.x0;x<box.x1;x++){
  const k=y*W+x;if(!hidden[k])continue;
  const i=k*4;
  // In blade-covered zone, use only uncontaminated visible plate pixels.
  // Average a few samples farther from the edge; fade across the hidden strip.
  if(inside(x+.5,y+.5,sword)||dist(x+.5,y+.5,sword)<bladeExclude){
   const anchors=[];
   for(const d of [-1,1]){
    for(let r=1;r<=160;r++){
     const xx=x+d*r;
     if(!valid(xx,y))continue;
     const colors=[0,0,0,0];let n=0;
     for(let z=3;z<=9;z++)if(valid(xx+d*z,y)){
      const j=(y*W+xx+d*z)*4;
      for(let c=0;c<4;c++)colors[c]+=src[j+c];n++;
     }
     if(n){anchors.push({r,rgba:colors.map(v=>v/n)});break;}
    }
   }
   if(anchors.length){const w=anchors.map(a=>1/Math.max(1,a.r)),sum=w.reduce((a,b)=>a+b);
    for(let c=0;c<4;c++)tex[i+c]=Math.round(anchors.reduce((a,b,j)=>a+b.rgba[c]*w[j],0)/sum);
    continue;
   }
  }
  let best=null;
  for(let r=1;r<=160&&!best;r++){
   const points=y<=line(x,cape)+5?[[x,y+r],[x-r,y],[x+r,y],[x,y-r]]:[[x-r,y],[x+r,y],[x,y+r],[x,y-r]];
   for(const [a,b] of points)if(valid(a,b)){best=[a,b];break;}
  }
  if(!best)continue;const j=(best[1]*W+best[0])*4;src.copy(tex,i,j,j+4);
 }
 return {tex,region,primary,hidden,visibleCount,hiddenCount};
}
function map(sock){
 const a=sock.pivot,[A,B,C]=attach([a,[a[0]+1,a[1]],[a[0],a[1]+1]],a,sock);
 const u=[B[0]-A[0],B[1]-A[1]],v=[C[0]-A[0],C[1]-A[1]];
 const err=Math.max(Math.abs(Math.hypot(...u)-1),Math.abs(Math.hypot(...v)-1),Math.abs(u[0]*v[0]+u[1]*v[1]));assert.ok(err<1e-9);
 return {err,inverse:(x,y)=>[a[0]+(x-A[0])*u[0]+(y-A[1])*u[1],a[1]+(x-A[0])*v[0]+(y-A[1])*v[1]]};
}
function sample(src,x,y){
 const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;let a=0,r=0,g=0,b=0;
 for(let j=0;j<2;j++)for(let k=0;k<2;k++){const xx=ix+k,yy=iy+j;if(xx<0||yy<0||xx>=W||yy>=H)continue;
 const i=(yy*W+xx)*4,w=(k?fx:1-fx)*(j?fy:1-fy)*src[i+3]/255;a+=w;r+=w*src[i];g+=w*src[i+1];b+=w*src[i+2];}
 return a<1/510?[0,0,0,0]:[Math.round(r/a),Math.round(g/a),Math.round(b/a),Math.round(a*255)];
}
function backing(src,parts,x,y){
 // Fill the strip that is uncovered when the old chest is moved. Sample the
 // nearest OUTSIDE contour on the same row, not a repeated arbitrary tile.
 // The existing cape, cloth, or belt stays the visible source of the backing.
 let best=null;for(let r=1;r<180&&!best;r++){
  for(const a of [x-r,x+r]){
   if(a<0||a>=W||parts.region[y*W+a]||front(a+.5,y+.5)||src[(y*W+a)*4+3]<240)continue;
   best=a;break;
  }
 }
 if(best===null)return [42,32,39,255];
 const side=best<x?-1:1,start=best+side*3,colors=[0,0,0],n=7;
 for(let k=0;k<n;k++){const q=(y*W+Math.max(0,Math.min(W-1,start+side*k)))*4;for(let c=0;c<3;c++)colors[c]+=src[q+c];}
 return [...colors.map(v=>Math.round(v/n)),255];
}
function render(src,parts,socks){
 const zero=[socks.head,socks.chest].every(s=>s.delta.every(n=>Math.abs(n)<1e-10)&&Math.abs(s.angle)<1e-10);
 if(zero)return {rgba:Buffer.from(src),stats:{rest:true}};
 // Preserve v002 head seam correction but disable chest boundary warp.
 const blank={...socks.chest,delta:[0,0],angle:0};
 const base=seamRender(src,{head:socks.head,chest:blank}).dst;
 // v002 applies chest even with identity chest; restore the entire chest ROI
 // exactly before applying the new single rigid layer.
 for(let y=box.y0;y<box.y1;y++){const i=(y*W+box.x0)*4;src.copy(base,i,i,(y*W+box.x1)*4);}
 const {err,inverse}=map(socks.chest),stats={rigidTransformError:err,visibleChestSamples:0,hiddenSamples:0,uncoveredBacking:0,protectedChange:0};
 const dst=Buffer.from(base),layer=Buffer.alloc(src.length);
 const fallback=seamRender(src,socks).dst,preview=Buffer.from(fallback);
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 stats.hybridRigidPixels=0;stats.hybridTransitionPixels=0;
 for(let y=box.y0;y<box.y1;y++)for(let x=box.x0;x<box.x1;x++){
  const k=y*W+x,i=k*4;if(front(x+.5,y+.5))continue;
  const [sx,sy]=inverse(x+.5,y+.5),p=sample(parts.tex,sx-.5,sy-.5);
  if(parts.primary[k]&&p[3]<245){const under=backing(src,parts,x,y);dst.set(under,i);stats.uncoveredBacking++;}
  if(p[3]){
   layer.set(p,i);
   over(dst,i,p);
   const edge=inside(sx,sy,plate)?dist(sx,sy,plate):0;
   const clear=Math.min(dist(x+.5,y+.5,sword),y+.5-line(x+.5,cape),Math.hypot(x+.5-559,y+.5-358)-30);
   const sourceClear=Math.min(dist(sx,sy,sword),sy-line(sx,cape),Math.hypot(sx-559,sy-358)-30);
   const w=smooth(5,17,edge)*smooth(9,24,clear)*smooth(7,20,sourceClear);
   if(w>0){for(let c=0;c<4;c++)preview[i+c]=Math.round(fallback[i+c]*(1-w)+p[c]*w);if(w>.999)stats.hybridRigidPixels++;else stats.hybridTransitionPixels++;}
   const px=Math.floor(sx),py=Math.floor(sy);
   if(px>=0&&px<W&&py>=0&&py<H&&parts.hidden[py*W+px])stats.hiddenSamples++;else stats.visibleChestSamples++;
  }
 }
 // Protect foreground exact original pixels independently of the plate.
 for(let y=box.y0;y<box.y1;y++)for(let x=box.x0;x<box.x1;x++){
  const i=(y*W+x)*4;if(front(x+.5,y+.5)&&!src.subarray(i,i+4).equals(dst.subarray(i,i+4)))stats.protectedChange++;
 }
 assert.equal(stats.protectedChange,0);
 // Hybrid leaves all foreground-mask pixels identical to v002.
 stats.previewForegroundChange=0;stats.previewNewInternalHoles=0;
 for(let y=box.y0;y<box.y1;y++)for(let x=box.x0;x<box.x1;x++){
  const i=(y*W+x)*4;
  if(front(x+.5,y+.5)&&!fallback.subarray(i,i+4).equals(preview.subarray(i,i+4)))stats.previewForegroundChange++;
  if(fallback[i+3]>240&&preview[i+3]===0)stats.previewNewInternalHoles++;
 }
 assert.equal(stats.previewForegroundChange,0);assert.equal(stats.previewNewInternalHoles,0);
 return {rgba:preview,hard:dst,layer,stats};
}
function checker(b){const r=Buffer.alloc(b.length);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let i=(y*W+x)*4,c=((x>>5)+(y>>5))%2?225:170,a=b[i+3]/255;for(let k=0;k<3;k++)r[i+k]=Math.round(b[i+k]*a+c*(1-a));r[i+3]=255;}return r;}
function separateBlade(src){
 const out=Buffer.alloc(src.length);let pixels=0,overlap=0;
 for(let y=150;y<=707;y++)for(let x=435;x<=870;x++){
  const i=(y*W+x)*4;let n=0;
  for(const dy of [.125,.375,.625,.875])for(const dx of [.125,.375,.625,.875])if(inside(x+dx,y+dy,sword))n++;
  if(n&&src[i+3]){src.copy(out,i,i,i+4);out[i+3]=Math.round(src[i+3]*n/16);pixels++;}
 }
 return {out,pixels};
}
function main(){const [png,raw,fk,out]=process.argv.slice(2),hash=b=>crypto.createHash('sha256').update(b).digest('hex');assert.equal(hash(fs.readFileSync(png)),'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36');
 const src=fs.readFileSync(raw);assert.equal(hash(src),'d9558dd581ecb37b17580890de634ff9cca4b09a17c665bf9a54a65cfaf35160');
 const frames=JSON.parse(fs.readFileSync(fk)),parts=makeTexture(src);fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'chest-texture.rgba'),parts.tex);
 const blade=separateBlade(src);fs.writeFileSync(path.join(out,'blade-guard.rgba'),blade.out);
 let overlap=0;for(let k=0;k<W*H;k++)if(parts.primary[k]&&blade.out[4*k+3])overlap++;assert.equal(overlap,0);
 console.log(JSON.stringify({bladePixels:blade.pixels,visibleChestBladeOverlap:overlap}));
 const rest=render(src,parts,sockets(frames,'stand',0));assert.deepEqual(rest.rgba,src);
 for(const {mode,t} of frames){if(mode==='stand')continue;const sock=sockets(frames,mode,t),r=render(src,parts,sock),name=mode+'-'+t;
  fs.writeFileSync(path.join(out,name+'-hard.rgba'),r.hard);fs.writeFileSync(path.join(out,name+'.rgba'),r.rgba);fs.writeFileSync(path.join(out,name+'-checker.rgba'),checker(r.rgba));fs.writeFileSync(path.join(out,name+'-layer.rgba'),r.layer);
  console.log(JSON.stringify({name,visibleCount:parts.visibleCount,hiddenCount:parts.hiddenCount,stats:r.stats,chest:sock.chest,rgbaSha:hash(r.rgba)}));
 }}
if(require.main===module)main();
module.exports={makeTexture,render};
