/* Mira production v022: visible contributors for depth/alpha composition.
 * Separate experimental adapter; v020 remains unchanged.
 * A fully occluded sword/scabbard must not be reported as visible.
 * Smaller depth is nearer; synthetic RGBA tests only, not approved art.
 */
'use strict';
function compositeVisible(fragments){
 if(!Array.isArray(fragments))throw Error('fragments array required');
 const xs=fragments.map(f=>{
  if(!f||typeof f.id!=='string'||!f.id||!Number.isFinite(f.depth)||!Array.isArray(f.rgba)||f.rgba.length!==4||!f.rgba.every(v=>Number.isInteger(v)&&v>=0&&v<=255))throw Error('invalid fragment');
  return f;
 }).filter(f=>f.rgba[3]>0).sort((a,b)=>a.depth-b.depth);
 for(let i=1;i<xs.length;i++)if(xs[i].depth===xs[i-1].depth)throw Error('ambiguous equal depth');
 let a=0,pr=0,pg=0,pb=0;
 const visibleIds=[];
 for(const f of xs){
  const fa=f.rgba[3]/255,weight=(1-a)*fa;
  if(weight<=0)break;
  visibleIds.push(f.id);
  pr+=weight*f.rgba[0];pg+=weight*f.rgba[1];pb+=weight*f.rgba[2];a+=weight;
 }
 return {rgba:a===0?[0,0,0,0]:[Math.round(pr/a),Math.round(pg/a),Math.round(pb/a),Math.round(a*255)],visibleIds};
}
function runTests(){
 const assert=require('node:assert/strict');
 const f=(id,depth,rgba)=>({id,depth,rgba});
 assert.deepEqual(compositeVisible([]),{rgba:[0,0,0,0],visibleIds:[]});
 assert.deepEqual(compositeVisible([f('body',2,[10,20,30,255]),f('sword',4,[255,0,0,255])]),{rgba:[10,20,30,255],visibleIds:['body']});
 assert.deepEqual(compositeVisible([f('sword',2,[255,0,0,255]),f('body',4,[10,20,30,255])]),{rgba:[255,0,0,255],visibleIds:['sword']});
 assert.deepEqual(compositeVisible([f('hair',2,[255,0,0,128]),f('cape',4,[0,0,255,255])]),{rgba:[128,0,127,255],visibleIds:['hair','cape']});
 assert.deepEqual(compositeVisible([f('transparent',1,[0,0,0,0])]),{rgba:[0,0,0,0],visibleIds:[]});
 assert.deepEqual(compositeVisible([f('hair',2,[255,0,0,128])]),{rgba:[255,0,0,128],visibleIds:['hair']});
 assert.throws(()=>compositeVisible([f('a',1,[1,1,1,255]),f('b',1,[2,2,2,255])]),/ambiguous equal depth/);
 return {version:'v022',checks:7,result:'PASS',scope:'synthetic RGBA; no source art',artApproved:false};
}
if(require.main===module)console.log(JSON.stringify(runTests()));
module.exports={compositeVisible,runTests};
