'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path');
const {fk,bind,distance}=require('./hair_fk_adapter_v003');
const chain=JSON.parse(fs.readFileSync(path.join(__dirname,'../master-wholebody-chain-v001.json'),'utf8'));
const skull=chain.nodes.find(n=>n.id==='skull'),c1=chain.nodes.find(n=>n.id==='cervical.C1');
const poses=[
 {pose:{},translation:[0,0,0]},
 {pose:{'skull':[25]},translation:[15,-10,4]},
 {pose:{'cervical.C1':[12],'skull':[-30]},translation:[-20,3,9]},
 {pose:{'cervical.C3':[15],'cervical.C1':[-8],'skull':[18]},translation:[8,-6,-12]}
];
const results=[],ref=bind(chain,fk(chain.nodes));assert.equal(ref.guides.length,48);
for(const sample of poses){
 const F=fk(chain.nodes,sample.pose,sample.translation),data=bind(chain,F),back=F.skull.inverse;
 let rootError=0,segmentError=0,roundTrip=0,offsetError=0;
 for(let i=0;i<data.guides.length;i++){
  const a=data.guides[i],b=ref.guides[i];
  rootError=Math.max(rootError,distance(a.worldRoot,a.worldGuide[0]));
  roundTrip=Math.max(roundTrip,distance(back(a.worldRoot),a.localRoot));
  offsetError=Math.max(offsetError,distance(a.worldRoot,F.skull.apply(a.localRoot)));
  for(let j=1;j<a.worldGuide.length;j++)segmentError=Math.max(segmentError,Math.abs(distance(a.worldGuide[j],a.worldGuide[j-1])-distance(b.worldGuide[j],b.worldGuide[j-1])));
 }
 assert(rootError<1e-8&&segmentError<1e-8&&roundTrip<1e-8&&offsetError<1e-8);
 results.push({rootError,segmentError,roundTrip,offsetError});
}
assert.throws(()=>bind(chain,fk(chain.nodes),{radius:0}),/calibration/);
assert.throws(()=>fk(chain.nodes,{'skull':[Infinity]}),/pose/);
assert.throws(()=>bind({nodes:[]},fk(chain.nodes)),/skull/);
console.log(JSON.stringify({pass:true,chainNodes:chain.nodes.length,poses:results.length,guides:48,points:240,results,calibration:'PROVISIONAL radius=90, centerOffset=[0,-45,0], length=0.5; NOT anatomical measurements'}));
