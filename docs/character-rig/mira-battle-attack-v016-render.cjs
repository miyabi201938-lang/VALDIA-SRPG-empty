/* Private input workbench; no asset writes to repository. Requires sharp and four explicit paths. Input body files 0.png..5.png are normalized v016 body-only tiles. */
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),sharp=require('sharp'),crypto=require('crypto'),P=require('./mira-rigid-grip-attack-v015.cjs');
const [bodyDir,weaponPath,handPath,outDir]=process.argv.slice(2);if(!bodyDir||!weaponPath||!handPath||!outDir)throw Error('usage: node renderer bodyDir weapon.rgba hand.rgba outDir');fs.mkdirSync(outDir,{recursive:true});
const W=1025,H=1535,scale=P.scale,sourceCuff=[411,704];
const weapon=fs.readFileSync(weaponPath),hand=fs.readFileSync(handPath);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');assert.equal(hash(weapon),'63b0b2f849b4650da637ee90b819d59ee726377808ee628763c33050efa87772');assert.equal(hash(hand),'e61467cc973ca68b1afa22b097873f3f60f6f7024149a68359da329023ce44de');
// Manual art-local cuff locations and direction choices, no mirror or per-frame weapon scale.
const rows=[{cuff:[174,218],degrees:26,dy:34},{cuff:[194,125],degrees:148,dy:34},{cuff:[236,45],degrees:-178,dy:34},{cuff:[363,218],degrees:-48,dy:23},{cuff:[373,263],degrees:49,dy:22},{cuff:[239,239],degrees:-20,dy:22}];
function sample(src,x,y){let ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sum=0,c=[0,0,0];for(let j=0;j<2;j++)for(let i=0;i<2;i++){let X=ix+i,Y=iy+j;if(X<0||Y<0||X>=W||Y>=H)continue;const k=(Y*W+X)*4,a=src[k+3]/255*(i?fx:1-fx)*(j?fy:1-fy);sum+=a;for(let z=0;z<3;z++)c[z]+=a*src[k+z]}return sum<1/510?[0,0,0,0]:[...c.map(v=>Math.round(v/sum)),Math.round(sum*255)]}
function over(a,b){const x=a[3]/255,y=b[3]/255,z=y+x*(1-y);return z?[(a[0]*x*(1-y)+b[0]*y)/z,(a[1]*x*(1-y)+b[1]*y)/z,(a[2]*x*(1-y)+b[2]*y)/z,z*255].map(Math.round):[0,0,0,0]}

const masks=[
 [[162,218],[178,217],[190,224],[198,237],[198,247],[191,254],[176,256],[163,251],[159,244],[159,233]],
 [[149,75],[181,75],[195,88],[202,105],[202,114],[195,124],[185,132],[174,132],[160,120],[151,104],[147,89]],
 [[216,6],[264,6],[264,33],[256,44],[244,46],[229,43],[217,42]],
 [[363,223],[374,218],[383,216],[396,219],[403,229],[405,251],[397,258],[377,258],[365,251],[359,239]],
 [[375,268],[383,259],[399,258],[414,266],[420,279],[419,299],[403,303],[386,303],[373,294],[369,280]],
 [[233,237],[243,230],[256,233],[267,239],[275,248],[274,259],[268,270],[256,275],[245,273],[235,268],[230,257]]
];
function inside(x,y,poly){let b=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let [a,c]=poly[i],[d,e]=poly[j];if((c>y)!==(e>y)&&x<(d-a)*(y-c)/(e-c)+a)b=!b}return b}
function mix(a,b,f){return Array.from({length:4},(_,i)=>Math.round(a[i]*(1-f)+b[i]*f))}
function supersample(src,x,y,p){let a=0,c=[0,0,0];for(const u of [.125,.375,.625,.875])for(const v of [.125,.375,.625,.875]){const [X,Y]=P.inverse(x+u,y+v,p),q=sample(src,X-.5,Y-.5),w=q[3]/255/16;a+=w;for(let i=0;i<3;i++)c[i]+=q[i]*w}return a<1/510?[0,0,0,0]:[...c.map(v=>Math.round(v/a)),Math.round(a*255)]}


// Reconstruct only the small hidden background region where the previous fist covered
// cape/hip plate, using nearby unchanged pixels; never modify the source body file.
function hiddenUnderlayer(src,poly){
 const region=new Uint8Array(512*512),indices=[];let minX=511,maxX=0,minY=511,maxY=0;
 for(const q of poly){minX=Math.min(minX,Math.floor(q[0])-1);maxX=Math.max(maxX,Math.ceil(q[0])+1);minY=Math.min(minY,Math.floor(q[1])-1);maxY=Math.max(maxY,Math.ceil(q[1])+1)}
 for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){if(inside(x+.5,y+.5,poly)){let k=y*512+x;region[k]=1;indices.push(k)}}
 let a=new Float32Array(src),b=new Float32Array(src);
 for(const k of indices){let x=k%512,y=Math.floor(k/512),best=null;for(let radius=1;radius<=50&&!best;radius++)for(const [dx,dy] of [[-radius,0],[radius,0],[0,-radius],[0,radius]]){let j=(y+dy)*512+x+dx;if(!region[j]&&src[j*4+3]>128){best=j;break}}
 if(best!==null)for(let c=0;c<4;c++)a[k*4+c]=src[best*4+c]}
 for(let it=0;it<100;it++){for(const k of indices)for(let c=0;c<4;c++){let a0=0;for(const d of [-1,1,-512,512])a0+=a[(k+d)*4+c];b[k*4+c]=a0/4}for(const k of indices)for(let c=0;c<4;c++)a[k*4+c]=b[k*4+c]}
 return Buffer.from(a.map(x=>Math.max(0,Math.min(255,Math.round(x)))));
}

(async()=>{let checks=[],metrics=[];for(let i=0;i<6;i++){
 const r=rows[i],target=[26+r.cuff[0]*461/512,r.dy+r.cuff[1]*461/512],a=P.project([sourceCuff],{grip:[0,0],degrees:r.degrees})[0],p={grip:[target[0]-a[0],target[1]-a[1]],degrees:r.degrees};
 const body=await sharp(path.join(bodyDir,i+'.png')).ensureAlpha().raw().toBuffer();const out=Buffer.from(body),layer=Buffer.alloc(512*512*4),poly=masks[i].map(([x,y])=>[26+x*461/512,r.dy+y*461/512]);let edge=0;const fillLayer=(i===0||i===5)?hiddenUnderlayer(body,poly):null;
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){const k=(y*512+x)*4;let base=body.subarray(k,k+4),coverage=0;
 for(const u of [.25,.75])for(const v of [.25,.75])if(inside(x+u,y+v,poly))coverage+=.25;
 if(coverage){let fill=fillLayer?fillLayer.subarray(k,k+4):[0,0,0,0];base=mix(base,fill,coverage)}
 const [X,Y]=P.inverse(x+.5,y+.5,p);let w=[0,0,0,0],h=w;if(X>375&&X<890&&Y>140&&Y<840){w=supersample(weapon,x,y,p);h=supersample(hand,x,y,p)}const l=over(w,h);layer.set(l,k);out.set(over(base,l),k);if(l[3]>=128&&(!x||!y||x===511||y===511))edge++}
 const coords=P.project(Object.values(P.landmarks),p),ls=Object.fromEntries(Object.keys(P.landmarks).map((k,j)=>[k,coords[j]]));metrics.push({i,grip:p.grip,degree:p.degrees,cuff:target,ls,edge,blade:Math.hypot(ls.guard[0]-ls.tip[0],ls.guard[1]-ls.tip[1])});
 await sharp(layer,{raw:{width:512,height:512,channels:4}}).png().toFile(path.join(outDir,'layer'+i+'.png'));
 const img=await sharp(out,{raw:{width:512,height:512,channels:4}}).png().toBuffer();fs.writeFileSync(path.join(outDir,'test'+i+'.png'),img);const check=await sharp(img).flatten({background:'#444'}).png().toBuffer();checks.push({input:check,left:i%3*512,top:Math.floor(i/3)*512});
 }await sharp({create:{width:1536,height:1024,channels:3,background:'#444'}}).composite(checks).png().toFile(path.join(outDir,'fourth-composition.png'));console.log(JSON.stringify(metrics,null,2))
})()
