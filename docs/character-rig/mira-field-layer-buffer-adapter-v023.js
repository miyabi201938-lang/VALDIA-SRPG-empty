/* Mira field production v023: real RGBA/depth buffer adapter.
 * Inputs must come from verified source layers; this file creates no substitute art.
 * All depths are camera-space: smaller means nearer. One depth per nonzero-alpha pixel.
 * Output is a raw Uint8ClampedArray, NOT an approved PNG or asset.
 */
'use strict';
const {compositeVisible}=require('./mira-field-depth-alpha-visible-contributors-v022.js');
function composeBuffers(layers,width,height){
 if(!Number.isSafeInteger(width)||width<1||!Number.isSafeInteger(height)||height<1||width*height>16777216)throw Error('invalid dimensions');
 if(!Array.isArray(layers)||layers.length===0)throw Error('verified layer buffers required');
 const seen=new Set(),n=width*height;
 for(const layer of layers){
  if(!layer||typeof layer.id!=='string'||!layer.id||seen.has(layer.id))throw Error('duplicate or invalid layer id');
  seen.add(layer.id);
  if(!layer.rgba||layer.rgba.length!==n*4||!layer.depth||layer.depth.length!==n)throw Error('buffer dimension mismatch');
  if(!ArrayBuffer.isView(layer.rgba)||!ArrayBuffer.isView(layer.depth))throw Error('typed buffers required');
  for(let i=0;i<n;i++){
   const a=layer.rgba[4*i+3],d=layer.depth[i];
   if(!Number.isInteger(a)||a<0||a>255)throw Error('invalid alpha');
   if(a>0&&!Number.isFinite(d))throw Error('nonfinite visible depth');
   for(let k=0;k<3;k++){const v=layer.rgba[4*i+k];if(!Number.isInteger(v)||v<0||v>255)throw Error('invalid channel');}
  }
 }
 const rgba=new Uint8ClampedArray(n*4),visiblePixels=Object.fromEntries(layers.map(l=>[l.id,0]));
 for(let i=0;i<n;i++){
  const fragments=[];
  for(const layer of layers)if(layer.rgba[4*i+3]>0)fragments.push({id:layer.id,depth:layer.depth[i],rgba:Array.from(layer.rgba.slice(4*i,4*i+4))});
  const pixel=compositeVisible(fragments);
  rgba.set(pixel.rgba,i*4);
  for(const id of pixel.visibleIds)visiblePixels[id]++;
 }
 return {width,height,rgba,visiblePixels,sourceVerified:false,artApproved:false};
}
function runTests(){
 const assert=require('node:assert/strict');
 const l=(id,rgba,depth)=>({id,rgba:new Uint8Array(rgba),depth:new Float32Array(depth)});
 const body=l('body',[10,20,30,255,0,0,0,0],[1,NaN]);
 const sword=l('sword',[255,0,0,255,255,0,0,255],[2,2]);
 const a=composeBuffers([body,sword],2,1);
 assert.deepEqual(Array.from(a.rgba),[10,20,30,255,255,0,0,255]);
 assert.deepEqual(a.visiblePixels,{body:1,sword:1});
 const hair=l('hair',[255,0,0,128],[1]);
 const cape=l('cape',[0,0,255,255],[2]);
 assert.deepEqual(Array.from(composeBuffers([hair,cape],1,1).rgba),[128,0,127,255]);
 assert.throws(()=>composeBuffers([body,body],2,1),/duplicate/);
 assert.throws(()=>composeBuffers([l('bad',[0,0,0,255],[NaN])],1,1),/nonfinite/);
 assert.throws(()=>composeBuffers([l('a',[0,0,0,255],[1]),l('b',[0,0,0,255],[1])],1,1),/equal depth/);
 return {version:'v023',checks:6,result:'PASS',scope:'synthetic buffers only; no original art'};
}
if(require.main===module)console.log(JSON.stringify(runTests()));
module.exports={composeBuffers,runTests};
