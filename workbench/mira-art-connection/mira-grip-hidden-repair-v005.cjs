/* v005 private workbench: actual source pixels + provisional hidden texture; isolated FK grip proof, not whole-body pose. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const v4=process.env.VALDIA_MIRA_V004||path.resolve(__dirname,'mira-blade-separation-v004.cjs');
const rigDir=process.env.VALDIA_RIG_DIR||path.resolve(__dirname,'../../docs/character-rig');
const {makeTexture}=require(v4);
const {attach}=require(path.join(rigDir,'mira-field-artwork-local-anchor-v037.cjs'));
const W=1025,H=1535, N=W*H;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function inside(x,y,p){let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,c]=p[i],[d,e]=p[j];if((c>y)!==(e>y)&&x<(d-a)*(y-c)/(e-c)+a)b=!b;}return b;}
const gripVisible=[[442,739],[446,741],[453,741],[461,745],[465,749],[460,758],[454,767],[448,775],[442,782],[437,788],[436,800],[431,810],[423,817],[413,820],[403,817],[397,811],[394,802],[395,791],[399,782],[406,775],[413,773],[419,769],[422,762],[430,752],[436,744]];
const handPoly=[[437,674],[448,676],[462,675],[474,676],[488,674],[496,678],[502,687],[513,694],[519,700],[520,708],[516,714],[509,716],[508,724],[503,729],[495,731],[492,738],[486,743],[478,743],[474,750],[467,751],[460,746],[450,739],[441,736],[430,734],[420,730],[411,723],[404,714],[402,706],[405,694],[414,683],[425,677]];
const pivot=[474,714]; // provisional center of grip inside visible glove
function cut(src,poly,bounds){const out=Buffer.alloc(src.length);let count=0;for(let y=bounds[1];y<=bounds[3];y++)for(let x=bounds[0];x<=bounds[2];x++){
 let n=0;for(const dy of [.125,.375,.625,.875])for(const dx of [.125,.375,.625,.875])if(inside(x+dx,y+dy,poly))n++;
 const i=(y*W+x)*4;if(n&&src[i+3]){src.copy(out,i,i,i+4);out[i+3]=Math.round(src[i+3]*n/16);if(out[i+3])count++;}
 }return {out,count};}
function over(dst,i,p){let a=p[3]/255;if(!a)return;let da=dst[i+3]/255,z=a+da*(1-a);for(let c=0;c<3;c++)dst[i+c]=Math.round((p[c]*a+dst[i+c]*da*(1-a))/z);dst[i+3]=Math.round(z*255);}
function smoothPlate(src,p){
 // Screened diffusion on hidden pixels only, with horizontal bias along the visible belt
 // and diagonal bias for the fluted plate. No visible source pixel is modified.
 const pix=new Float32Array(p.tex),next=new Float32Array(p.tex),hidden=[];
 for(let y=335;y<690;y++)for(let x=395;x<710;x++){let k=y*W+x;if(p.hidden[k])hidden.push(k);}
 const original=new Float32Array(p.tex);
 for(let it=0;it<125;it++){
  for(const k of hidden){const y=Math.floor(k/W),i=k*4;let weights=y>425&&y<473?[4,4,.55,.55,0,0,0,0]:[1,1,1,1,1.35,1.35,.35,.35];
   const off=[-1,1,-W,W,-W-1,W+1,-W+1,W-1];let sum=0,cc=[0,0,0];
   for(let j=0;j<off.length;j++){let q=k+off[j];if(!p.region[q])continue;let w=weights[j];sum+=w;for(let c=0;c<3;c++)cc[c]+=pix[4*q+c]*w;}
   // For stability, anchor tiny weight to the existing provisional fill.
   const prior=.016;for(let c=0;c<3;c++)next[i+c]=(cc[c]+prior*original[i+c])/(sum+prior);
  }
  for(const k of hidden)for(let c=0;c<3;c++)pix[4*k+c]=next[4*k+c];
 }
 const out=Buffer.from(p.tex);let changed=0,visibleChange=0;
 for(const k of hidden){let i=k*4,y=Math.floor(k/W),x=k%W;for(let c=0;c<3;c++)out[i+c]=Math.round(pix[i+c]);
  // Extend short visible ornament/edge details along the local plate direction,
  // fading with distance, rather than copying an entire horizontal stripe.
  if(y>422&&y<645){
   const slope=y<475?.055:y<530?-.19:y<602?.28:.4;let best=null;
   for(let r=1;r<=32&&!best;r++)for(const d of [-1,1]){
    let xx=x+d*r,yy=Math.round(y+d*r*slope),q=yy*W+xx;
    if(!p.primary[q])continue;
    let colors=[0,0,0],n=0;for(let dy=-5;dy<=5;dy++){let z=q+dy*W;if(!p.primary[z])continue;for(let c=0;c<3;c++)colors[c]+=src[4*z+c];n++;}
    if(n>=7){best={q,colors:colors.map(z=>z/n),r};break;}
   }
   if(best){const w=.9*Math.exp(-best.r/12);for(let c=0;c<3;c++)out[i+c]=Math.round(Math.max(0,Math.min(255,out[i+c]+w*(src[4*best.q+c]-best.colors[c]))));}
  }
  if(!out.subarray(i,i+4).equals(p.tex.subarray(i,i+4)))changed++;
 }
 for(let k=0;k<N;k++)if(p.primary[k]&&!out.subarray(k*4,k*4+4).equals(src.subarray(k*4,k*4+4)))visibleChange++;
 assert.equal(visibleChange,0);return {parts:{...p,tex:out},changed,visibleChange};
}
function weaponParts(src,blade){
 const h=cut(src,handPoly,[399,670,523,754]),g=cut(src,gripVisible,[391,736,468,822]),weapon=Buffer.alloc(src.length);
 // Complete the concealed grip by sampling the actual lower leather handle in local axes.
 // The geometry and repeated wrap are explicitly provisional; preserve visible lower grip.
 const A=[503,674],B=[433,771],len=Math.hypot(B[0]-A[0],B[1]-A[1]),u=[(B[0]-A[0])/len,(B[1]-A[1])/len],v=[u[1],-u[0]];
 let inferred=0;
 for(let y=663;y<=778;y++)for(let x=415;x<=519;x++){
  const dx=x+.5-A[0],dy=y+.5-A[1],t=dx*u[0]+dy*u[1],s=dx*v[0]+dy*v[1];
  if(t<0||t>len||Math.abs(s)>11.0)continue;
  const si=(y*W+x)*4;
  // A real exposed leather strip near the lower grip, in the same orientation.
  const st=90+((t%13)+13)%13,ss=s*.74;
  const a=Math.round(A[0]+u[0]*st+v[0]*ss),b=Math.round(A[1]+u[1]*st+v[1]*ss);
  const j=(b*W+a)*4;
  weapon.set([src[j],src[j+1],src[j+2],Math.round(253*Math.min(1,11.0-Math.abs(s)))],si);inferred++;
 }
 for(let i=0;i<src.length;i+=4){over(weapon,i,g.out.subarray(i,i+4));over(weapon,i,blade.subarray(i,i+4));}
 // Quantify visible mask collision; grip and hand are meant to overlap only at the soft traced edge.
 let overlap=0;for(let i=3;i<src.length;i+=4)if(g.out[i]>127&&h.out[i]>127)overlap++;
 return {weapon,hand:h.out,grip:g.out,counts:{visibleLowerGripAndPommel:g.count,visibleHand:h.count,inferredGripSamples:inferred,visibleGripHandMajorOverlap:overlap}};
}
function socket(frames,frame){
 const rest=frames.find(x=>x.mode==='stand'&&x.t===0),a=rest.nodes['wrist.R'],b=frame.nodes['wrist.R'],rp=rest.nodes.pelvis.anchor,np=frame.nodes.pelvis.anchor;
 const sy=(1460-164)/((rest.nodes['foot.talus.R'].anchor[1]+rest.nodes['foot.talus.L'].anchor[1])/2-rest.nodes.skull.anchor[1]),sx=sy*.4539985638739945/.911615274409227,angle=q=>Math.atan2(-q.vertical[0]*sx,q.vertical[1]*sy);
 return {pivot,delta:[(b.anchor[0]-np[0]-(a.anchor[0]-rp[0]))*sx,(b.anchor[1]-np[1]-(a.anchor[1]-rp[1]))*sy],angle:angle(b)-angle(a),bone:'wrist.R'};
}
function sample(src,x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;let a=0,c=[0,0,0];for(let j=0;j<2;j++)for(let k=0;k<2;k++){let xx=ix+k,yy=iy+j;if(xx<0||xx>=W||yy<0||yy>=H)continue;let q=(yy*W+xx)*4,t=(k?fx:1-fx)*(j?fy:1-fy)*src[q+3]/255;a+=t;for(let m=0;m<3;m++)c[m]+=src[q+m]*t;}return a<1/510?[0,0,0,0]:[...c.map(z=>Math.round(z/a)),Math.round(a*255)];}
function moved(src,s){
 const [A,B,C]=attach([pivot,[pivot[0]+1,pivot[1]],[pivot[0],pivot[1]+1]],pivot,s),u=[B[0]-A[0],B[1]-A[1]],v=[C[0]-A[0],C[1]-A[1]];
 const err=Math.max(Math.abs(Math.hypot(...u)-1),Math.abs(Math.hypot(...v)-1),Math.abs(u[0]*v[0]+u[1]*v[1]));assert.ok(err<1e-9);
 const out=Buffer.alloc(src.length);
 const a=attach([[380,140],[880,140],[880,830],[380,830]],pivot,s),x0=Math.max(0,Math.floor(Math.min(...a.map(q=>q[0])))-2),x1=Math.min(W,Math.ceil(Math.max(...a.map(q=>q[0])))+2),y0=Math.max(0,Math.floor(Math.min(...a.map(q=>q[1])))-2),y1=Math.min(H,Math.ceil(Math.max(...a.map(q=>q[1])))+2);
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const dx=x+.5-A[0],dy=y+.5-A[1],p=sample(src,pivot[0]+dx*u[0]+dy*u[1]-.5,pivot[1]+dx*v[0]+dy*v[1]-.5);if(p[3])out.set(p,(y*W+x)*4);}
 return {out,err,A};
}
function combine(weapon,hand){let out=Buffer.from(weapon);for(let i=0;i<out.length;i+=4)over(out,i,hand.subarray(i,i+4));return out;}
function main(){
 const [png,rgba,fk,bladeRaw,out]=process.argv.slice(2);assert.equal(hash(fs.readFileSync(png)),'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36');
 const src=fs.readFileSync(rgba),blade=fs.readFileSync(bladeRaw);assert.equal(hash(src),'d9558dd581ecb37b17580890de634ff9cca4b09a17c665bf9a54a65cfaf35160');assert.equal(blade.length,src.length);assert.equal(hash(blade),'0e4eb13f36c148958e340764079abca6f1053893c8972ecc9b0cbbb935e1fa26');
 const frames=JSON.parse(fs.readFileSync(fk));fs.mkdirSync(out,{recursive:true});
 const w=weaponParts(src,blade);for(const [n,b] of Object.entries({weapon:w.weapon,hand:w.hand,'lower-grip':w.grip,'assembled-stand':combine(w.weapon,w.hand)}))fs.writeFileSync(path.join(out,n+'.rgba'),b);
 const stats=[];for(const f of frames){const s=socket(frames,f),a=moved(w.weapon,s),b=moved(w.hand,s);assert.deepEqual(a.A,b.A);
  const both=combine(a.out,b.out);fs.writeFileSync(path.join(out,`assembled-${f.mode}-${f.t}.rgba`),both);
  stats.push({mode:f.mode,t:f.t,pivot:a.A,delta:s.delta,angle:s.angle,rigidError:Math.max(a.err,b.err),gripAnchorDistance:Math.hypot(a.A[0]-b.A[0],a.A[1]-b.A[1])});
 }
 const p=makeTexture(src),q=smoothPlate(src,p);fs.writeFileSync(path.join(out,'chest-texture.rgba'),q.parts.tex);
 console.log(JSON.stringify({counts:w.counts,bladeRawSha:hash(blade),hiddenChanged:q.changed,visiblePlateChange:q.visibleChange,stats},null,2));
}
if(require.main===module)main();
