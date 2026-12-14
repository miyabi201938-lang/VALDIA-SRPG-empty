/* Run with node after fetching v002, v003 and v004 in this directory.
 * Test vectors are synthetic and MUST NOT be reported as actual Mira FK samples. */
const fs=require("fs"),vm=require("vm"),assert=require("assert");
const ctx=vm.createContext({console,Uint8ClampedArray,Math});
for(const name of ["mira-field-waist-fk-adapter-v002.js","mira-field-waist-root-comp-v003.js","mira-field-waist-root-bridge-v004.js"])vm.runInContext(fs.readFileSync(__dirname+"/"+name,"utf8"),ctx);
const B=ctx.MiraFieldWaistRootBridgeV004;
const project=p=>[600+p[0]+2*p[2],1200+p[1],p[2]];
const m=B.measure([0,0,0],[3,4,5],project);
assert(Math.abs(m.motion[0]-13)<1e-9&&Math.abs(m.motion[1]-4)<1e-9);
const rest={origin:[600,800],x:[100,0],y:[0,100]};
const pose={origin:[613,804],x:[100,0],y:[0,100]};
const out=B.derive(rest,pose,[[610,820]],[0,0,0],[3,4,5],project,0.45);
assert(Math.abs(out.parts[0].translation[0])<1e-9);
assert(Math.abs(out.parts[0].translation[1])<1e-9);
assert(out.rootMeasurement.measured&&out.rootCompensated);
assert.throws(()=>B.measure([0,0,0],[NaN,0,0],project));
console.log("PASS 4 synthetic root-bridge checks; real field rig not executed");
