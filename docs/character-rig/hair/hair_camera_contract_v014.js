'use strict';
// v014: independent camera visibility / skull-local axis contract diagnostic.
// No artwork calibration or anatomical measurement is implied.
const assert=require('node:assert/strict');
const {project}=require('./hair_projection_v013');
const {evaluate}=require('./hair_region_mask_v012');
function audit(){
 const m=evaluate(),p=project(),byId=new Map([...m.accepted,...m.rejected].map(x=>[x.id,x]));
 const views=['front','back','left','right'],visible={};
 for(const name of views){
  const v=p.views[name]; assert.equal(v.roots.length,48);
  let count=0;
  for(const q of v.roots){
   const r=byId.get(q.id);assert.ok(r);
   const [x,y,z]=r.root;
   const expected=name==='front'?[x,z]:name==='back'?[-x,-z]:name==='left'?[z,-x]:[-z,x];
   const [sx,depth]=expected;
   assert.ok(Math.abs(q.x-sx/p.radius)<1e-12,'horizontal '+name+' '+q.id);
   assert.ok(Math.abs(q.y-y/p.radius)<1e-12,'vertical '+name+' '+q.id);
   assert.equal(q.visible,depth>=-1e-10,'depth '+name+' '+q.id);
   if(q.visible)count++;
  }
  visible[name]=count;
 }
 assert.equal(visible.front,26);assert.equal(visible.back,26);
 assert.equal(visible.left,26);assert.equal(visible.right,26);
 assert.equal(p.artAxisVerified,false);assert.equal(p.visualApproved,false);
 return {schema:'hair-camera-contract-v014',status:'PASS',roots:48,visible,coordinate:'Y down, +Z front provisional',artAxisVerified:false,visualApproved:false,measured:false};
}
module.exports={audit};
if(require.main===module)console.log(JSON.stringify(audit(),null,2));
