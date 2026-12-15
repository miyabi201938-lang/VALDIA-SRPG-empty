/* Mira production v020: alpha-aware depth compositing for isolated parts.
 * Experimental, not source-art validated. Smaller depth is nearer.
 * Input: ordered opaque/transparent RGBA fragments with finite depths.
 * Equal-depth overlapping fragments are rejected, not silently reordered.
 */
'use strict';
function compositeDepth(fragments){
 if(!Array.isArray(fragments))throw Error('fragments array required');
 const xs=fragments.map(f=>{
  if(!f||typeof f.id!=='string'||!f.id||!Number.isFinite(f.depth)||!Array.isArray(f.rgba)||f.rgba.length!==4||!f.rgba.every(v=>Number.isInteger(v)&&v>=0&&v<=255))throw Error('invalid fragment');
  return f;
 }).filter(f=>f.rgba[3]>0).sort((a,b)=>a.depth-b.depth);
 for(let i=1;i<xs.length;i++)if(xs[i].depth===xs[i-1].depth)throw Error('ambiguous equal depth');
 let a=0,pr=0,pg=0,pb=0;
 for(const f of xs){
  const fa=f.rgba[3]/255, weight=(1-a)*fa;
  pr+=weight*f.rgba[0];pg+=weight*f.rgba[1];pb+=weight*f.rgba[2];a+=weight;
 }
 return {rgba:a===0?[0,0,0,0]:[Math.round(pr/a),Math.round(pg/a),Math.round(pb/a),Math.round(a*255)],visibleIds:xs.map(f=>f.id)};
}
function runTests(){
 const eq=(x,y)=>{if(JSON.stringify(x)!==JSON.stringify(y))throw Error('mismatch '+JSON.stringify(x)+' != '+JSON.stringify(y));};
 const f=(id,depth,rgba)=>({id,depth,rgba});
 eq(compositeDepth([]).rgba,[0,0,0,0]);
 eq(compositeDepth([f('body',3,[10,20,30,255]),f('sword',5,[255,0,0,255])]).rgba,[10,20,30,255]);
 eq(compositeDepth([f('body',3,[10,20,30,255]),f('sword',2,[255,0,0,255])]).rgba,[255,0,0,255]);
 eq(compositeDepth([f('back',5,[0,0,255,255]),f('hair',2,[255,0,0,128])]).rgba,[128,0,127,255]);
 eq(compositeDepth([f('hair',2,[255,0,0,128])]).rgba,[255,0,0,128]);
 eq(compositeDepth([f('none',1,[0,0,0,0])]).rgba,[0,0,0,0]);
 let threw=false;try{compositeDepth([f('a',1,[1,1,1,255]),f('b',1,[2,2,2,255])]);}catch(e){threw=true;}if(!threw)throw Error('equal depth not rejected');
 return {version:'v020',checks:7,result:'PASS',source:'synthetic RGBA only',artApproved:false};
}
if(require.main===module)console.log(JSON.stringify(runTests()));
module.exports={compositeDepth,runTests};
