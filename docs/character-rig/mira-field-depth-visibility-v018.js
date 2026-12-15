/* Mira field production v018: per-pixel depth-aware visibility decision.
 * A drawing-order list alone cannot determine whether a sword crosses behind
 * the torso. This standalone compositor chooses the nearest finite depth at
 * each pixel; it does not synthesize missing source art.
 * Depth convention: smaller number = nearer camera. Units are caller-defined.
 */
'use strict';
const assert=require('node:assert/strict');
function composePixel(layers){
 assert(Array.isArray(layers)&&layers.length>0,'layers required');
 let best=null;
 for(const layer of layers){
  assert(layer&&typeof layer.id==='string'&&layer.id,'id required');
  assert(Number.isFinite(layer.depth),'finite depth required');
  assert(Array.isArray(layer.rgba)&&layer.rgba.length===4,'RGBA required');
  assert(layer.rgba.every(v=>Number.isInteger(v)&&v>=0&&v<=255),'invalid RGBA');
  if(layer.rgba[3]===0)continue;
  // Fully opaque source pixel contract; partial-alpha requires a separate
  // premultiplied-alpha compositing path and is deliberately rejected.
  assert(layer.rgba[3]===255,'partial alpha not supported');
  if(best===null||layer.depth<best.depth)best=layer;
  else if(layer.depth===best.depth)throw Error('ambiguous equal depth: supply actual geometry');
 }
 return best?{id:best.id,rgba:[...best.rgba],depth:best.depth}:null;
}
function runTests(){
 const body={id:'body',depth:3,rgba:[80,60,90,255]};
 const swordBack={id:'sword',depth:5,rgba:[200,200,210,255]};
 const swordFront={...swordBack,depth:2};
 assert.equal(composePixel([swordBack,body]).id,'body');
 assert.equal(composePixel([body,swordFront]).id,'sword');
 assert.equal(composePixel([body,{...swordFront,rgba:[0,0,0,0]}]).id,'body');
 assert.equal(composePixel([{...body,rgba:[0,0,0,0]}]),null);
 assert.throws(()=>composePixel([body,{...swordFront,depth:3}]),/ambiguous/);
 assert.throws(()=>composePixel([{...body,depth:NaN}]),/finite/);
 assert.throws(()=>composePixel([{...body,rgba:[1,2,3,128]}]),/partial/);
 return {version:'v018',checks:7,result:'PASS',source:'synthetic per-pixel tests only',originalPngVerified:false,artApproved:false};
}
if(require.main===module)console.log(JSON.stringify(runTests(),null,2));
module.exports={composePixel,runTests};
