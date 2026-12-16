'use strict';
// Production-only: full-image pixel anchor -> cropped-part local pixel anchor.
// Caller must verify original PNG bytes against the locked SHA before setting verified.
const assert=require('node:assert/strict');
function localize({imageSize,crop,anchor,sourceSha256,verified}){
 if(verified!==true||!/^[a-f0-9]{64}$/.test(sourceSha256||''))throw Error('verified source SHA-256 required');
 const [w,h]=imageSize,[x,y,cw,ch]=crop,[ax,ay]=anchor;
 if(![w,h,x,y,cw,ch,ax,ay].every(Number.isFinite)||w<=0||h<=0||cw<=0||ch<=0||x<0||y<0||x+cw>w||y+ch>h)throw Error('invalid image/crop');
 if(ax<x||ax>x+cw||ay<y||ay>y+ch)throw Error('anchor outside crop');
 return {localAnchor:[ax-x,ay-y],partSize:[cw,ch],sourceSha256,sourcePixelsVerified:true,artApproved:false};
}
module.exports={localize};
if(require.main===module){
 const sha='790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36';
 const base={imageSize:[1025,1535],crop:[100,200,200,300],anchor:[125,245],sourceSha256:sha,verified:true};
 const a=localize(base);assert.deepEqual(a.localAnchor,[25,45]);assert.equal(a.artApproved,false);
 for(const change of [{verified:false},{anchor:[99,245]},{crop:[900,200,200,300]}])assert.throws(()=>localize({...base,...change}));
 console.log('PASS: crop-local coordinate and 3 rejection cases; synthetic coordinates only');
}
