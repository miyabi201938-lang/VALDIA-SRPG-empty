/* Production-only regression for v005 pose capture. Synthetic fixtures, NOT real FK or art. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const dir=__dirname,context=vm.createContext({});
for(const name of ['mira-field-waist-fk-adapter-v002.js','mira-field-waist-root-comp-v003.js','mira-field-waist-pose-capture-v005.js']){
 vm.runInContext(fs.readFileSync(dir+'/'+name,'utf8'),context,{filename:name});
}
const cap=context.MiraFieldWaistPoseCaptureV005;
const project=p=>[p[0]*2,p[1]*2];
function pose(t){const root=[t*4,0,0],local=[1+t,2,0];return {z:{r:{T:root,F:{pelvis:{apply:p=>[p[0]+root[0]+local[0],p[1]+local[1],p[2]]}}}}};}
const rest=cap.capture(pose,project,0,'idle'),moved=cap.capture(pose,project,1,'walk');
const result=cap.compare(rest,moved,null,[[3,4]],0.45);
assert.deepStrictEqual(Array.from(result.measuredRootMotion),[8,0]);
assert.deepStrictEqual(Array.from(result.sockets.localizedOrigin),[4,4]);
assert(Math.abs(result.sockets.delta[0]-.9)<1e-10);
assert(Math.abs(result.sockets.delta[1])<1e-10);
assert(Math.abs(result.sockets.angle)<1e-10);
assert.throws(()=>cap.capture(pose,p=>[NaN,0],0,'idle'));
assert.throws(()=>cap.compare({...rest,camera:'follow'},moved,null,[[3,4]]));
console.log('PASS 7 checks: synthetic FK root/pelvis separation, finite projection, camera guard. Real field FK and original PNG NOT tested.');
