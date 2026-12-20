const A=require("./object-sprite-batch.js"),assert=require("node:assert/strict");
const row=(i,x,y=0,w=100,h=100,rotation=0)=>({kind:"object",node:{i},first:"tree.png",x,y,w,h,rotation});
const ids=runs=>runs.flatMap(r=>r.rows.map(o=>o.node.i));
const area=rs=>rs.reduce((n,r)=>n+r.width*r.height,0);
const budget={maxPixels:50000,totalPixels:150000,maxRuns:8,minCount:3};
const rows=Array.from({length:12},(_,i)=>row(i,i*45));
const runs=A.staticRuns(rows,1,budget);
assert.ok(runs.length>1);assert.deepEqual(ids(runs),rows.map(r=>r.node.i));
assert.ok(runs.every(r=>r.width*r.height<=budget.maxPixels));assert.ok(area(runs)<=budget.totalPixels);
// A huge object, effect and animated sprite are explicit barriers.
const barrier=[...rows.slice(0,3),row(99,0,0,6000,3000),...rows.slice(3,6),null,...rows.slice(6,9),{...row(98,0),second:"other.png"},...rows.slice(9)];
const split=A.staticRuns(barrier,1,{...budget,totalPixels:300000});
assert.deepEqual(split.map(r=>r.rows.map(o=>o.node.i)),[[0,1,2],[3,4,5],[6,7,8],[9,10,11]]);
assert.deepEqual(A.staticRuns(rows.slice(0,2),1,budget),[]);
assert.deepEqual(A.staticRuns(rows,Infinity,budget),[]);
assert.deepEqual(A.staticRuns(rows,1,{...budget,maxRuns:1}).length,1);
const limited=A.staticRuns(rows,1,{...budget,totalPixels:30000});
assert.ok(area(limited)<=30000);assert.ok(limited.length>0);
// View near the back of a deep run receives the budget rather than early rows.
const focus=A.staticRuns(rows,1,{...budget,totalPixels:45000,view:{x:430,y:0,w:110,h:100}});
assert.ok(focus.length);assert.ok(ids(focus).includes(10));assert.ok(!ids(focus).includes(0));
// Rotated and overlapping sprites remain whole; no arbitrary crop/seam.
const rotated=Array.from({length:9},(_,i)=>row(i,i*77,0,100,160,i%2?60:120));
const rr=A.staticRuns(rotated,1,{maxPixels:100000,totalPixels:300000});
assert.deepEqual(ids(rr),rotated.map(r=>r.node.i));
assert.deepEqual(ids(A.staticRuns(rotated,1,{maxPixels:120000,totalPixels:300000})),[0,1,2,3,4,5,6]); // sub-minimum tail safely remains SVG
for(const r of rr)for(const o of r.rows){
 const a=o.rotation*Math.PI/180,hw=(Math.abs(Math.cos(a))*o.w+Math.abs(Math.sin(a))*o.h)/2,hh=(Math.abs(Math.sin(a))*o.w+Math.abs(Math.cos(a))*o.h)/2;
 assert.ok(r.x<=o.x+o.w/2-hw&&r.y<=o.y+o.h/2-hh&&r.x+r.width/r.scale>=o.x+o.w/2+hw&&r.y+r.height/r.scale>=o.y+o.h/2+hh);
}
// Model a 137-sprite forest at magnified display scale (not a FPS benchmark).
const forest=Array.from({length:137},(_,i)=>row(i,(i%22)*513,Math.floor(i/22)*444,350,450,i%2?60:0));
const view={x:3000,y:800,w:1800,h:1400};
const wide=A.staticRuns(forest,.24),zoomed=A.staticRuns(forest,.5,{view});
assert.ok(wide.length>1);assert.equal(ids(wide).length,137);
assert.ok(zoomed.length>1&&ids(zoomed).length>=16);
assert.ok(area(zoomed)<=3000000&&zoomed.every(r=>r.width*r.height<=1500000));
assert.equal(new Set(ids(zoomed)).size,ids(zoomed).length);
assert.deepEqual(ids(zoomed),ids(zoomed).slice().sort((a,b)=>a-b));
console.log("PASS: split, depth/barriers, rotations, budget, visible priority and fallback; 137 mock sprites at 0.5 scale ->",ids(zoomed).length,"batched in",zoomed.length,"chunks,",area(zoomed),"pixels");
