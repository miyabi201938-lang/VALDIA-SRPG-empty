/* Mira production v028: PNG semantic guard on top of v025. No art is generated. */
'use strict';
const {inspectPng}=require('./mira-field-png-structure-gate-v025.js');
const SIGN=Buffer.from([137,80,78,71,13,10,26,10]);
function inspectProductionPng(bytes,sha256){
 const base=inspectPng(bytes,sha256);
 if(!Buffer.isBuffer(bytes)||!bytes.subarray(0,8).equals(SIGN))throw Error('PNG required');
 let p=8, seenIDAT=false, closedIDAT=false, seenPLTE=false, color,depth, interlace, paletteEntries=0;
 while(p<bytes.length){
  const len=bytes.readUInt32BE(p),type=bytes.toString('ascii',p+4,p+8),d=bytes.subarray(p+8,p+8+len);
  if(type==='IHDR'){
   depth=d[8];color=d[9];interlace=d[12];
   const allowed={0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]};
   if(!allowed[color]||!allowed[color].includes(depth))throw Error('invalid PNG color/bit-depth combination');
   if(interlace!==0&&interlace!==1)throw Error('invalid interlace method');
  }else if(type==='PLTE'){
   if(seenPLTE||seenIDAT||color===0||color===4||len===0||len%3||len>768)throw Error('invalid PLTE');
   paletteEntries=len/3;seenPLTE=true;
   if(color===3&&paletteEntries>(1<<depth))throw Error('palette exceeds bit depth');
  }else if(type==='IDAT'){
   if(closedIDAT)throw Error('noncontiguous IDAT');
   seenIDAT=true;
  }else if(type==='IEND')break;
  else if(/^[A-Z]/.test(type)&&!['tRNS','gAMA','cHRM','sRGB','iCCP','bKGD','pHYs','sBIT','hIST','tIME','eXIf'].includes(type))throw Error('unknown critical PNG chunk: '+type);
  if(type!=='IDAT'&&seenIDAT)closedIDAT=true;
  p+=len+12;
 }
 if(color===3&&!seenPLTE)throw Error('indexed PNG missing PLTE');
 return {...base,semanticChecked:true,decodedPixelsVerified:false,artApproved:false};
}
module.exports={inspectProductionPng};
