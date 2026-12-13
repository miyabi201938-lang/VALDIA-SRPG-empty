const assert=require('assert');const {roots,guide,validate}=require('./hair_root_v001');
const r=roots(),g=r.map(x=>guide(x.root,x.direction));const result=validate(g);
assert.equal(r.length,48);assert(result.finite&&result.connected);
assert(g.every((p,i)=>p[0].every((v,k)=>v===r[i].root[k])));
assert(r.every(x=>Math.abs(Math.hypot(...x.root)-1)<1e-10));
assert(r.every(x=>Math.abs(x.root.reduce((s,v,k)=>s+v*x.direction[k],0))<1e-10));
console.log(JSON.stringify(result));
