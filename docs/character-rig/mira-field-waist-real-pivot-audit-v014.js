/* Mira production v014: executable real-FK audit of v013.
 * Run: node docs/character-rig/mira-field-waist-real-pivot-audit-v014.js
 * Read-only: never modifies source art, game, or research engines.
 */
'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const crypto=require('node:crypto');
const dir=__dirname;
const files=['mira-field-rig-v001.html','mira-field-waist-pivot-socket-v011.js','mira-field-waist-real-pivot-integration-v013.js'];
const hashes=Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,f))).digest('hex')]));
const stdout=execFileSync(process.execPath,[path.join(dir,files[2])],{encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
const data=JSON.parse(stdout);
assert.equal(data.version,'v013');
assert.equal(data.artApproved,false);
assert.equal(data.hingesMeasured,false);
assert.equal(data.rows.length,4);
assert.deepEqual(data.rows.map(r=>r.mode),['stand','ready','walk','run']);
for(const r of data.rows){
 assert.equal(r.sockets.length,3);
 assert(Number.isFinite(r.residual)&&Number.isFinite(r.rotationRad));
 assert(r.pivotLocalDelta.every(Number.isFinite));
 for(const s of r.sockets){assert(s.delta.every(Number.isFinite));assert.equal(s.hingeStatus,'unmeasured; shared pelvis approximation');}
}
assert(data.rows[0].residual<1e-8,'stand must be root-relative zero');
for(const r of data.rows.slice(1))assert(r.residual<1e-6,'root-corrected pelvis pivot must remain stable; inspect changed FK contract');
const report={version:'v014',kind:'actual FK execution, not image validation',sourceSha256:hashes,artApproved:false,originalPngVerified:false,hingesMeasured:false,rows:data.rows.map(r=>({mode:r.mode,t:r.t,pivotResidualPx:r.residual,rotationRad:r.rotationRad,socketDelta:r.sockets.map(s=>s.delta)})),result:'PASS'};
console.log(JSON.stringify(report,null,2));
