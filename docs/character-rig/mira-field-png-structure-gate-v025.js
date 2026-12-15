/* Mira production v025: PNG structural gate, standalone, experimental.
 * v024 checks only 8 signature bytes. This adds IHDR/chunk CRC/IEND integrity.
 * Does NOT prove that supplied RGBA was decoded from this PNG.
 * Never sets artApproved and does not modify existing source files.
 */
'use strict';
const crypto=require('node:crypto');
const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
let crcTable;
function crc32(buf){
 if(!crcTable)crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);return c>>>0;});
 let c=0xffffffff;for(const b of buf)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;
}
function inspectPng(bytes,expectedSha256){
 if(!Buffer.isBuffer(bytes)||bytes.length<45||!bytes.subarray(0,8).equals(SIGNATURE))throw Error('PNG bytes required');
 if(typeof expectedSha256!=='string'||!/^[a-f0-9]{64}$/.test(expectedSha256))throw Error('expected SHA256 required');
 const sha=crypto.createHash('sha256').update(bytes).digest('hex');
 if(sha!==expectedSha256)throw Error('SHA256 mismatch');
 let p=8,ihdr=false,idat=false,iend=false,width,height;
 while(p<bytes.length){
  if(bytes.length-p<12)throw Error('truncated chunk');
  const len=bytes.readUInt32BE(p);if(len>bytes.length-p-12)throw Error('truncated chunk payload');
  const type=bytes.toString('ascii',p+4,p+8),data=bytes.subarray(p+8,p+8+len);
  const recorded=bytes.readUInt32BE(p+8+len),actual=crc32(bytes.subarray(p+4,p+8+len));
  if(recorded!==actual)throw Error('PNG CRC mismatch: '+type);
  if(!ihdr){if(type!=='IHDR'||len!==13)throw Error('IHDR must be first');width=data.readUInt32BE(0);height=data.readUInt32BE(4);
   if(!width||!height||width*height>16777216)throw Error('invalid PNG dimensions');
   if(![0,2,3,4,6].includes(data[9])||data[10]!==0||data[11]!==0||data[12]!==0)throw Error('unsupported PNG header');
   ihdr=true;
  }else if(type==='IHDR')throw Error('duplicate IHDR');
  if(type==='IDAT')idat=true;
  if(type==='IEND'){if(len!==0||!idat||p+12!==bytes.length)throw Error('invalid IEND');iend=true;break;}
  p+=12+len;
 }
 if(!ihdr||!idat||!iend)throw Error('incomplete PNG');
 return {width,height,sha256:sha,structureChecked:true,decodedPixelsVerified:false,artApproved:false};
}
module.exports={inspectPng,crc32};
