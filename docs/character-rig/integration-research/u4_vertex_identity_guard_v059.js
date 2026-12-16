'use strict';
// Research-only guard. Labels alone do not prove persistent vertex identity.
function validateFrame(triangles) {
  if (!Array.isArray(triangles) || triangles.length === 0) throw Error('empty mesh');
  const seen = new Map();
  for (const [ti, tri] of triangles.entries()) {
    if (!Array.isArray(tri) || tri.length !== 3) throw Error('triangle arity');
    const ids = tri.map(v => v && v.id);
    if (ids.some(id => typeof id !== 'string' || !id.length)) throw Error('invalid id');
    if (new Set(ids).size !== 3) throw Error('duplicate corner id at triangle '+ti);
    for (const v of tri) {
      if (!Array.isArray(v.position) || v.position.length !== 3 || !v.position.every(Number.isFinite)) throw Error('invalid position');
      const prev = seen.get(v.id);
      if (prev && prev.some((n,i) => n !== v.position[i])) throw Error('shared id has conflicting coordinates');
      seen.set(v.id, v.position);
    }
  }
  return {triangles:triangles.length, uniqueVertices:seen.size, status:'structural-only'};
}
module.exports = {validateFrame};
if (require.main === module) {
  const assert = require('node:assert/strict');
  const p = (id,x,y,z) => ({id,position:[x,y,z]});
  const good = [[p('a',0,0,0),p('b',1,0,0),p('c',0,1,0)], [p('a',0,0,0),p('c',0,1,0),p('d',0,0,1)]];
  assert.equal(validateFrame(good).uniqueVertices,4);
  assert.throws(()=>validateFrame([[p('a',0,0,0),p('a',1,0,0),p('c',0,1,0)]]),/duplicate/);
  assert.throws(()=>validateFrame([good[0],[p('a',2,0,0),p('c',0,1,0),p('d',0,0,1)]]),/conflicting/);
  assert.throws(()=>validateFrame([[p('a',0,0,0),p('b',NaN,0,0),p('c',0,1,0)]]),/invalid position/);
  assert.throws(()=>validateFrame([[p('a',0,0,0),p('b',1,0,0)]]),/arity/);
  assert.throws(()=>validateFrame([]),/empty/);
  console.log('PASS 6 synthetic assertions; real U4 frames=0; practicalPass=false');
}