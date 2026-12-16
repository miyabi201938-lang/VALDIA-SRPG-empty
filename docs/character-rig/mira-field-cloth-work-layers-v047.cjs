'use strict';
// Production-only v047: make the v046 separation usable for painting decisions.
// A cloth/armor overlap is NOT evidence that hidden cloth pixels exist in the source.
function buildClothWorkLayers({rgba,width,height,clothMask,armorMask,sourceSha256,expectedSha256}){
 if(typeof sourceSha256!=='string'||!/^[a-f0-9]{64}$/.test(sourceSha256)||sourceSha256!==expectedSha256)throw Error('source SHA256 mismatch or missing');
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>1e8)throw Error('invalid dimensions');
 const n=width*height;
 if(!rgba||rgba.length!==n*4||!clothMask||clothMask.length!==n||!armorMask||armorMask.length!==n)throw Error('invalid buffers');
 const visibleRGBA=new Uint8ClampedArray(n*4),paintGuide=new Uint8Array(n);
 let visible=0,overlap=0,emptyOverlap=0;
 for(let i=0;i<n;i++){
  const c=clothMask[i],a=armorMask[i],p=i*4;
  if(!Number.isInteger(c)||!Number.isInteger(a)||c<0||c>255||a<0||a>255)throw Error('invalid masks');
  if(!c)continue;
  if(a){
   paintGuide[i]=1;overlap++;
   if(!rgba[p+3])emptyOverlap++;
   continue;
  }
  visibleRGBA[p]=rgba[p];visibleRGBA[p+1]=rgba[p+1];visibleRGBA[p+2]=rgba[p+2];
  visibleRGBA[p+3]=Math.round(rgba[p+3]*c/255);
  if(visibleRGBA[p+3])visible++;
 }
 return {visibleRGBA,paintGuide,stats:{visible,overlap,emptyOverlap},sourceSha256,
  // Matching caller-provided hashes does NOT prove original bytes were checked.
  sourceBytesIndependentlyVerified:false,hiddenPixelsReconstructed:false,artApproved:false};
}
module.exports={buildClothWorkLayers};
if(require.main===module){
 const assert=require('node:assert/strict'),sha='a'.repeat(64);
 const r=buildClothWorkLayers({rgba:Uint8Array.from([10,20,30,255,40,50,60,0,70,80,90,255]),width:3,height:1,clothMask:Uint8Array.from([255,255,255]),armorMask:Uint8Array.from([0,255,255]),sourceSha256:sha,expectedSha256:sha});
 assert.deepEqual([...r.visibleRGBA],[10,20,30,255,0,0,0,0,0,0,0,0]);
 assert.deepEqual([...r.paintGuide],[0,1,1]);
 assert.deepEqual(r.stats,{visible:1,overlap:2,emptyOverlap:1});
 assert.equal(r.sourceBytesIndependentlyVerified,false);
 console.log('v047 synthetic work-layer test PASS; no original artwork verified');
}