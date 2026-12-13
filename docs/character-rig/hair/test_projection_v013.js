'use strict';
const assert=require('node:assert/strict');
const {project,svg}=require('./hair_projection_v013');
const p=project(),views=Object.values(p.views);
assert.equal(views.length,4);
for(const v of views){
 assert.equal(v.roots.length,48);
 assert.equal(new Set(v.roots.map(x=>x.id)).size,48);
 assert.equal(v.roots.filter(x=>x.allowed).length,36);
 assert.ok(v.roots.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)&&Math.hypot(x.x,x.y)<=1+1e-10));
 assert.match(svg(v),/^<svg /);
}
const f=p.views.front.roots,b=p.views.back.roots;
for(let i=0;i<48;i++){assert.equal(f[i].x,-b[i].x);assert.equal(f[i].y,b[i].y);}
assert.equal(p.artAxisVerified,false);assert.equal(p.visualApproved,false);
assert.throws(()=>svg(views[0],{size:0}));
console.log(JSON.stringify({status:'PASS',views:4,rootsPerView:48,accepted:36,rejected:12,artAxisVerified:false,visualApproved:false}));
