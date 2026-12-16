'use strict';
// Production v045: execute the existing v044 bridge against synthetic PNG-header bytes.
// No source artwork, no approval, no pixel decode. Run with Node in repo root.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const crypto=require('node:crypto'),assert=require('node:assert/strict');
const {connectSizedPart}=require('./mira-field-verified-dimensions-bridge-v044.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mira-v045-'));
const file=path.join(dir,'synthetic-header.png');
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
const header=Buffer.alloc(33);
sig.copy(header,0);header.writeUInt32BE(13,8);header.write('IHDR',12,'ascii');
header.writeUInt32BE(100,16);header.writeUInt32BE(100,20);
header[24]=8;header[25]=6; // This is NOT a valid full PNG; intentionally no IDAT or IEND.
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const base={pngPath:file,expectedSha256:sha(header),imageSize:[100,100],
 crop:[10,20,40,50],anchor:[15,25],points:[[5,5],[5,25]],
 socket:{pivot:[100,200],delta:[2,3],angle:0}};
let checks=0;
const reject=(args,pattern)=>{assert.throws(()=>connectSizedPart(args),pattern);checks++;};
try{
 fs.writeFileSync(file,header);
 const out=connectSizedPart(base);checks++;
 assert.deepEqual(out.points[0],[102,203]);
 assert.equal(out.ihdrDimensionsChecked,true);
 assert.equal(out.sourcePixelsVerified,false);
 assert.equal(out.artApproved,false);
 reject({...base,imageSize:[99,100]},/dimensions differ/);
 reject({...base,expectedSha256:'0'.repeat(64)},/SHA-256 mismatch/);
 reject({...base,anchor:[0,0]},/outside crop/);
 reject({...base,points:[[41,5]]},/outside crop/);
 fs.writeFileSync(file,header.subarray(0,20));
 reject(base,/truncated PNG header/);
 console.log(JSON.stringify({status:'PASS',checks,scope:'synthetic IHDR and geometry only',
  sourcePixelsVerified:false,artApproved:false}));
}finally{fs.rmSync(dir,{recursive:true,force:true});}
