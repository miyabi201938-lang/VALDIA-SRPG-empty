'use strict';
// Production v043: verified source bytes -> crop-local anchor -> existing rigid attachment.
// Geometry-only output; never exports artwork or implies visual approval.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {localize}=require('./mira-field-anchor-crop-localizer-v042.cjs');
const {attach}=require('./mira-field-artwork-local-anchor-v037.cjs');
function connectMeasuredPart({pngPath,expectedSha256,imageSize,crop,anchor,points,socket}){
 if(typeof pngPath!=='string'||!pngPath||!/^[a-f0-9]{64}$/.test(expectedSha256||''))throw Error('source path and locked SHA required');
 const bytes=fs.readFileSync(pngPath);
 const actual=crypto.createHash('sha256').update(bytes).digest('hex');
 if(actual!==expectedSha256)throw Error('original PNG SHA-256 mismatch');
 if(!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('PNG signature mismatch');
 const {localAnchor,partSize}=localize({imageSize,crop,anchor,sourceSha256:actual,verified:true});
 if(!Array.isArray(points)||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=partSize[0]&&p[1]>=0&&p[1]<=partSize[1]))throw Error('part points outside crop');
 return {points:attach(points,localAnchor,socket),localAnchor,partSize,sourceSha256:actual,
  sourceBytesHashVerified:true,sourcePixelsVerified:false,artApproved:false,
  note:'SHA matches supplied bytes; PNG decode, crop pixels, actual grip and appearance NOT verified'};
}
module.exports={connectMeasuredPart};
if(require.main===module){
 const os=require('node:os'),path=require('node:path');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mira-v043-')),file=path.join(dir,'fixture.png');
 try{
  // Signature-only fixture: deliberately NOT a valid decoded PNG or original art.
  fs.writeFileSync(file,Buffer.from([137,80,78,71,13,10,26,10,0]));
  const sha=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const a={pngPath:file,expectedSha256:sha,imageSize:[100,100],crop:[10,20,40,50],anchor:[15,25],
   points:[[5,5],[5,25]],socket:{pivot:[100,200],delta:[2,3],angle:0}};
  const r=connectMeasuredPart(a);
  assert.deepEqual(r.points[0],[102,203]);assert.equal(r.sourcePixelsVerified,false);assert.equal(r.artApproved,false);
  assert.throws(()=>connectMeasuredPart({...a,expectedSha256:'0'.repeat(64)}),/mismatch/);
  assert.throws(()=>connectMeasuredPart({...a,points:[[41,5]]}),/outside crop/);
  assert.throws(()=>connectMeasuredPart({...a,anchor:[0,0]}),/outside crop/);
  console.log('PASS: 1 synthetic attachment + 3 rejections; fixture is NOT valid artwork PNG');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
