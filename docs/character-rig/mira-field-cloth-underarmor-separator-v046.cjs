'use strict';
// Mira production v046: preserve source RGBA while separating visible cloth from armor.
// Geometry/masks MUST be measured from hash-verified original artwork.
// No inpainting, inferred hidden pixels, or approval is performed.
function separateClothUnderArmor({rgba,width,height,clothMask,armorMask,sourceVerified=false}){
 if(!sourceVerified)throw Error('verified source artwork required');
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw Error('invalid dimensions');
 const n=width*height;
 if(n>100000000)throw Error('image too large');
 if(!rgba||rgba.length!==n*4||!clothMask||clothMask.length!==n||!armorMask||armorMask.length!==n)throw Error('buffer dimensions mismatch');
 const visible=new Uint8ClampedArray(n*4), occluded=new Uint8Array(n);
 let copied=0,hidden=0;
 for(let i=0;i<n;i++){
  const c=clothMask[i],a=armorMask[i];
  if(!Number.isInteger(c)||!Number.isInteger(a)||c<0||c>255||a<0||a>255)throw Error('invalid mask');
  if(!c)continue;
  if(a){occluded[i]=1;hidden++;continue;}
  const p=i*4;
  for(let k=0;k<3;k++)visible[p+k]=rgba[p+k];
  visible[p+3]=Math.round(rgba[p+3]*c/255);
  if(visible[p+3])copied++;
 }
 return {visibleRGBA:visible,occludedMask:occluded,sourcePixelsVerified:true,
   hiddenPixelsReconstructed:false,artApproved:false,copied,hidden,
   next:'Paint hidden cloth separately only after source inspection and visual approval'};
}
module.exports={separateClothUnderArmor};
if(require.main===module){
 const assert=require('node:assert/strict');
 const rgba=Uint8Array.from([20,30,40,255,50,60,70,255,80,90,100,128]);
 const x=separateClothUnderArmor({rgba,width:3,height:1,clothMask:Uint8Array.from([255,255,255]),armorMask:Uint8Array.from([0,255,0]),sourceVerified:true});
 assert.deepEqual(Array.from(x.visibleRGBA),[20,30,40,255,0,0,0,0,80,90,100,128]);
 assert.deepEqual(Array.from(x.occludedMask),[0,1,0]);
 assert.equal(x.hiddenPixelsReconstructed,false);
 assert.throws(()=>separateClothUnderArmor({rgba,width:3,height:1,clothMask:new Uint8Array(3),armorMask:new Uint8Array(3)}),/verified/);
 console.log('v046 synthetic mask self-test PASS (source artwork not tested)');
}
