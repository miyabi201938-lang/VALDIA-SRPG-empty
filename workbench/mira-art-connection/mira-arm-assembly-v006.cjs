/* v006 private 2D illustration workbench. Fixed-view small-motion upper body assembly, not finalized game asset. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const rigDir=process.env.VALDIA_RIG_DIR||path.resolve(__dirname,'../../docs/character-rig');
const {attach}=require(path.join(rigDir,'mira-field-artwork-local-anchor-v037.cjs'));
const W=1025,H=1535,hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const poly=[[300,420],[303,406],[311,388],[320,372],[334,358],[350,349],[370,345],[390,347],[415,354],[437,362],[456,371],[468,380],[465,390],[446,396],[433,410],[422,430],[420,454],[415,470],[411,489],[403,503],[395,513],[391,525],[386,535],[390,549],[391,566],[399,580],[410,601],[423,618],[434,639],[449,654],[459,668],[462,677],[450,677],[439,680],[427,683],[418,690],[410,702],[404,704],[394,695],[380,680],[364,665],[353,650],[333,632],[315,612],[307,595],[296,581],[291,570],[293,560],[300,550],[296,541],[306,532],[319,527],[310,521],[306,515],[312,505],[314,497],[308,491],[310,484],[306,476],[312,462],[299,457],[298,449],[299,437],[291,431],[293,424]];
const shoulder=[385,395],elbow=[345,540],grip=[474,714];
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
function inside(x,y,p){let b=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,c]=p[i],[d,e]=p[j];if((c>y)!==(e>y)&&x<(d-a)*(y-c)/(e-c)+a)b=!b;}return b;}
function cut(src){let out=Buffer.alloc(src.length),n=0;for(let y=340;y<710;y++)for(let x=287;x<473;x++){
 let c=0;for(let j=0;j<4;j++)for(let k=0;k<4;k++)if(inside(x+(k+.5)/4,y+(j+.5)/4,poly))c++;
 let i=(y*W+x)*4;if(c&&src[i+3]){src.copy(out,i,i,i+4);out[i+3]=Math.round(out[i+3]*c/16);n++;}
}return {out,n};}
function socket(frames,frame,id,pivot){let rest=frames[0],a=rest.nodes[id],b=frame.nodes[id],rp=rest.nodes.pelvis.anchor,np=frame.nodes.pelvis.anchor;
const sy=(1460-164)/((rest.nodes['foot.talus.R'].anchor[1]+rest.nodes['foot.talus.L'].anchor[1])/2-rest.nodes.skull.anchor[1]),sx=sy*.4539985638739945/.911615274409227,angle=q=>Math.atan2(-q.vertical[0]*sx,q.vertical[1]*sy);
return {pivot,delta:[(b.anchor[0]-np[0]-(a.anchor[0]-rp[0]))*sx,(b.anchor[1]-np[1]-(a.anchor[1]-rp[1]))*sy],angle:angle(b)-angle(a),bone:id};}
function map(s){const p=s.pivot,[A,B,C]=attach([p,[p[0]+1,p[1]],[p[0],p[1]+1]],p,s);let u=[B[0]-A[0],B[1]-A[1]],v=[C[0]-A[0],C[1]-A[1]];assert.ok(Math.abs(Math.hypot(...u)-1)<1e-9&&Math.abs(Math.hypot(...v)-1)<1e-9);return {f:(x,y)=>[A[0]+(x-p[0])*u[0]+(y-p[1])*v[0],A[1]+(x-p[0])*u[1]+(y-p[1])*v[1]],inv:(x,y)=>[p[0]+(x-A[0])*u[0]+(y-A[1])*u[1],p[1]+(x-A[0])*v[0]+(y-A[1])*v[1]]};}
function sample(src,x,y){let ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,a=0,c=[0,0,0];for(let j=0;j<2;j++)for(let k=0;k<2;k++){let xx=ix+k,yy=iy+j;if(xx<0||xx>=W||yy<0||yy>=H)continue;let q=(yy*W+xx)*4,w=(k?fx:1-fx)*(j?fy:1-fy)*src[q+3]/255;a+=w;for(let m=0;m<3;m++)c[m]+=src[q+m]*w;}return a<1/510?[0,0,0,0]:[...c.map(z=>Math.round(z/a)),Math.round(a*255)];}
function over(dst,i,p){let a=p[3]/255;if(!a)return;let d=dst[i+3]/255,o=a+d*(1-a);for(let c=0;c<3;c++)dst[i+c]=Math.round((p[c]*a+dst[i+c]*d*(1-a))/o);dst[i+3]=Math.round(o*255);}
function armMove(src,s){const maps=s.map(map),out=Buffer.alloc(src.length);
 // Upper plate uses humerus, elbow cloth transitions to ulna, wrist cuff transitions
 // to the exact same v005 wrist transform as the glove and sword.
 function field(x,y){const w=smooth(490,537,y),z=smooth(644,674,y),a=maps[0].f(x,y),b=maps[1].f(x,y),c=maps[2].f(x,y);return [a[0]*(1-w)+b[0]*w*(1-z)+c[0]*w*z,a[1]*(1-w)+b[1]*w*(1-z)+c[1]*w*z];}
 let maxResidual=0;for(let y=310;y<740;y++)for(let x=260;x<510;x++){let sx=x+.5,sy=y+.5;
  for(let it=0;it<8;it++){const f=field(sx,sy);sx+=x+.5-f[0];sy+=y+.5-f[1];}
  let p=sample(src,sx-.5,sy-.5);if(p[3]){const f=field(sx,sy);maxResidual=Math.max(maxResidual,Math.hypot(f[0]-x-.5,f[1]-y-.5));out.set(p,(y*W+x)*4);}
 }return {out,maxResidual,field};}
function dilate(src,r){
 const a=new Uint8Array(W*H);for(let y=140;y<835;y++)for(let x=260;x<905;x++){
  let k=y*W+x;if(!src[k])continue;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(dx*dx+dy*dy<=r*r)a[k+dy*W+dx]=255;
 }return a;
}
function buildMask(arm,blade,lower,hand){let mask=new Uint8Array(W*H),armM=new Uint8Array(W*H),bladeM=new Uint8Array(W*H);for(let k=0;k<mask.length;k++){mask[k]=Math.max(arm[4*k+3],blade[4*k+3],lower[4*k+3],hand[4*k+3]);armM[k]=arm[4*k+3];bladeM[k]=blade[4*k+3];}const a=dilate(armM,8),all=dilate(mask,4);for(let k=0;k<all.length;k++)if(a[k])all[k]=255;return {all,arm:a,blade:dilate(bladeM,4)};}
function backingField(base,mask){
 // Multi-source nearest seed followed by 2D screened diffusion. Diffusion runs
 // only on removed source-mask pixels, not the rest of the illustration.
 const q=new Int32Array(W*H),known=new Uint8Array(W*H),depth=new Uint16Array(W*H),indices=[],out=Buffer.from(base);
 let head=0,tail=0;
 for(let y=140;y<835;y++)for(let x=260;x<905;x++){
  let k=y*W+x;if(!mask[k])continue;indices.push(k);
  for(const d of [-1,1,-W,W])if(!mask[k+d]){known[k]=1;depth[k]=1;base.copy(out,k*4,(k+d)*4,(k+d)*4+4);q[tail++]=k;break;}
 }
 while(head<tail){let k=q[head++];for(const d of [-1,1,-W,W]){let z=k+d;if(!mask[z]||known[z])continue;known[z]=1;depth[z]=depth[k]+1;out.copy(out,z*4,k*4,k*4+4);q[tail++]=z;}}
 let a=new Float32Array(out),b=new Float32Array(out);
 for(let it=0;it<34;it++){
  for(const k of indices){let i=k*4;for(let c=0;c<4;c++)b[i+c]=(a[i+c-4]+a[i+c+4]+a[i+c-W*4]+a[i+c+W*4])/4;}
  let t=a;a=b;b=t;
 }
 for(const k of indices){let i=k*4;for(let c=0;c<4;c++)out[i+c]=Math.round(a[i+c]);}
 return {out,depth};
}
function backing(base,filled,mask,x,y,arm,blade,plate,chestMap){
 let i=(y*W+x)*4,k=y*W+x;
 // Before blade/shoulder contact, the blade is an isolated silhouette against transparency.
 // At contact use a conservative estimated shoulder silhouette, not an old blade streak.
 if(blade[k]&&y<=410){let limit=y<=365?685:685+(y-365)*.55;if(x>limit)return [0,0,0,0];}
 if(blade[k]&&y>=370&&y<660){let [sx,sy]=chestMap.inv(x+.5,y+.5),p=sample(plate,sx-.5,sy-.5);if(p[3]>240)return p;}
 // Preserve the red cloak behind the arm by sampling a clearly red neighbour on the left.
 if(arm[k]&&y>=422&&y<683){
  // Red cape patch behind arm: use original nearby cape samples and a small
  // vertical neighbourhood, never repeat a metal edge from the arm.
  let sum=[0,0,0,0],count=0;
  for(let dy=-5;dy<=5;dy++){
   for(let r=8;r<=110;r++){let xx=x-r,yy=y+dy;if(xx<0||mask[yy*W+xx])continue;let j=(yy*W+xx)*4;
    if(base[j+3]>240&&base[j]>base[j+1]+22&&base[j]>base[j+2]+14){for(let c=0;c<4;c++)sum[c]+=base[j+c];count++;break;}
   }
  }if(count)return sum.map(v=>Math.round(v/count));
 }
 let p=[...filled.out.subarray(i,i+4)];
 if(blade[k]&&y<=410&&p[3]<210)return [0,0,0,0];
 return p;
}
function read(p){const a=fs.readFileSync(p);assert.equal(a.length,W*H*4);return a;}
function main(){
 const [png,raw,fk,v4,v5,out]=process.argv.slice(2);assert.equal(hash(fs.readFileSync(png)),'790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36');
 const src=read(raw);assert.equal(hash(src),'d9558dd581ecb37b17580890de634ff9cca4b09a17c665bf9a54a65cfaf35160');const frames=JSON.parse(fs.readFileSync(fk));
 const blade=read(path.join(v4,'blade-guard.rgba')),lower=read(path.join(v5,'lower-grip.rgba')),hand=read(path.join(v5,'hand.rgba')),plate=read(path.join(v5,'chest-texture.rgba'));
 const expected=['0e4eb13f36c148958e340764079abca6f1053893c8972ecc9b0cbbb935e1fa26','ac6e81731ecabae6b30c6f6def1dfcb0c3287dc914836e4af8ac83ee9231d794','e61467cc973ca68b1afa22b097873f3f60f6f7024149a68359da329023ce44de','0b3b4fc477c2c775a505f70236e585edff212ec135a6d48934a1bf972c84a193'];[blade,lower,hand,plate].forEach((p,i)=>assert.equal(hash(p),expected[i]));
 fs.mkdirSync(out,{recursive:true});const {out:arm,n}=cut(src),masks=buildMask(arm,blade,lower,hand),mask=masks.all;fs.writeFileSync(path.join(out,'arm.rgba'),arm);
 // Baseline is the untouched source, not an assertion that all layers fully recompose it.
 fs.writeFileSync(path.join(out,'stand.rgba'),src);let rows=[];
 for(const f of frames){if(f.mode==='stand')continue;const name=f.mode+'-'+f.t,base=read(path.join(v4,name+'.rgba')),weapon=read(path.join(v5,'assembled-'+name+'.rgba'));
  const sockets=[socket(frames,f,'humerus.R',shoulder),socket(frames,f,'ulna.R',elbow),socket(frames,f,'wrist.R',grip)];
  const m=armMove(arm,sockets),dest=Buffer.from(base),cm=map(socket(frames,f,'thoracic.T6',[527,477]));const filled=backingField(base,mask);let exposed=0,backed=0,transparent=0,internal=0;
  for(let y=145;y<830;y++)for(let x=265;x<900;x++){let k=y*W+x,i=k*4,old=mask[k];if(!old)continue;
   const newAlpha=Math.max(m.out[i+3],weapon[i+3]);if(newAlpha<245){exposed++;if(newAlpha===0)transparent++;}
   if(newAlpha>=253)continue;const p=backing(base,filled,mask,x,y,masks.arm,masks.blade,plate,cm);
   // Erase old visible foreground. New layer is drawn after this. For antialias edges
   // use a conservative fully replaced 1px band to avoid a double sword outline.
   if(old>15){const w=masks.arm[k]&&y>=420&&y<683&&!masks.blade[k]?smooth(0,6,filled.depth[k]):1;for(let c=0;c<4;c++)dest[i+c]=Math.round(base[i+c]*(1-w)+p[c]*w);backed++;}
  }
  for(let i=0;i<dest.length;i+=4){over(dest,i,m.out.subarray(i,i+4));over(dest,i,weapon.subarray(i,i+4));}
  for(let y=420;y<730;y++)for(let x=330;x<630;x++){let i=(y*W+x)*4;if(src[i+3]>240&&dest[i+3]===0)internal++;}
  fs.writeFileSync(path.join(out,name+'.rgba'),dest);fs.writeFileSync(path.join(out,name+'-arm.rgba'),m.out);
  rows.push({name,sockets,maxInverseResidual:m.maxResidual,exposed,backed,fullyUncoveredMaskPixels:transparent,newInternalHoles:internal,sha:hash(dest)});
 }
 console.log(JSON.stringify({armPixels:n,rows},null,2));
}
if(require.main===module)main();
