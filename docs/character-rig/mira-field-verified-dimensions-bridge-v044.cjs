'use strict';
// Production-only v044: verify PNG IHDR dimensions before v043 crop/rig geometry.
// Does not decode pixels, create artwork, or grant visual approval.
const fs=require('node:fs');
const {connectMeasuredPart}=require('./mira-field-verified-crop-rigid-bridge-v043.cjs');
const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
function connectSizedPart(args){
 const {pngPath,imageSize}=args||{};
 if(typeof pngPath!=='string'||!Array.isArray(imageSize)||imageSize.length!==2||
    !imageSize.every(n=>Number.isSafeInteger(n)&&n>0))throw Error('integer image dimensions required');
 const fd=fs.openSync(pngPath,'r');
 let head;
 try {head=Buffer.alloc(33);if(fs.readSync(fd,head,0,33,0)!==33)throw Error('truncated PNG header');}
 finally {fs.closeSync(fd);}
 if(!head.subarray(0,8).equals(SIGNATURE)||head.readUInt32BE(8)!==13||
    head.toString('ascii',12,16)!=='IHDR')throw Error('invalid PNG IHDR');
 const width=head.readUInt32BE(16),height=head.readUInt32BE(20);
 if(width===0||height===0||width!==imageSize[0]||height!==imageSize[1])
   throw Error('PNG IHDR dimensions differ from crop coordinate frame');
 const result=connectMeasuredPart(args);
 return {...result,ihdrDimensionsChecked:true,sourcePixelsVerified:false,artApproved:false,
 note:'SHA and IHDR dimensions checked; PNG pixel decoding, source crop and appearance remain unverified'};
}
module.exports={connectSizedPart};
