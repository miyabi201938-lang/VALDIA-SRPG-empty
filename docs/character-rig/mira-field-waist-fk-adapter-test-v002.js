/* Smoke test for v002 adapter using recorded real FK fixture. */
const fs=require("fs"),vm=require("vm"),assert=require("assert");
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+"/mira-field-waist-fk-adapter-v002.js","utf8"),context);
const a=JSON.parse(fs.readFileSync(__dirname+"/mira-field-waist-fk-adapter-audit-v002.json","utf8"));
const api=context.MiraFieldWaistFKAdapterV002;
for(const [name,pose] of Object.entries(a.poses)){
 const result=api.derive(a.rest,pose,a.partOrigins,a.gain),expected=a.results[name];
 assert(Math.abs(result.angle-expected.angle)<1e-12);
 assert(Math.hypot(...result.delta.map((v,i)=>v-expected.delta[i]))<1e-9);
 assert(result.parts.length===3);
 assert(result.parts.every(p=>p.translation.every(Number.isFinite)));
}
assert(a.results.run.projectedResidual>a.results.walk.projectedResidual);
assert.throws(()=>api.derive(a.rest,{origin:[0,0],x:[0,0]},a.partOrigins));
console.log("waist FK adapter v002: passed");
