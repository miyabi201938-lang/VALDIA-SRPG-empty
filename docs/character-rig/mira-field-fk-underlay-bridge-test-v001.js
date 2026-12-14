/* Node: run alongside the two existing planners in this directory. */
const fs=require("fs"),vm=require("vm"),assert=require("assert");
for(const n of ["mira-field-underlay-plan-v001.js","mira-field-underlay-envelope-v001.js","mira-field-fk-underlay-bridge-v001.js"])vm.runInThisContext(fs.readFileSync(__dirname+"/"+n,"utf8"));
const B=globalThis.MiraFieldFKUnderlayBridgeV001;
let n=0;function test(label,fn){fn();console.log("PASS",++n,label);}
test("static",()=>assert.deepStrictEqual(B.derive([100,200],[{anchor:[100,200]}])[0].rawDelta,[0,0]));
test("measured FK pelvis",()=>{let p=B.derive([0,0],[{anchor:[-7.735312108415997,21.791931065951758]}],.45)[0];assert.deepStrictEqual([p.dx,p.dy],[-3,10]);assert(p.roundingErrorPx<.65);});
test("independent measured poses",()=>assert.deepStrictEqual(B.derive([1,2],[{anchor:[4,5]},{anchor:[2,8]}]).map(p=>[p.dx,p.dy]),[[3,3],[1,6]]));
test("missing anchor rejected",()=>assert.throws(()=>B.derive([0,0],[{}])));
test("invalid gain rejected",()=>assert.throws(()=>B.derive([0,0],[{anchor:[0,0]}],0)));
test("real planner integration",()=>{let r=B.plan(8,8,{plate:[[1,1],[4,1],[4,4],[1,4]]},[0,0],[{name:"rest",anchor:[0,0]},{name:"move",anchor:[1,0]}]);assert.equal(r.perPose[0].exposedPixels,0);assert(r.perPose[1].exposedPixels>0);assert.equal(r.unionUnknownPixels,r.perPose[1].unknownPixels);});
console.log("ALL",n,"PASSED");
