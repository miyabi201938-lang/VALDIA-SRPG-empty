"use strict";
const assert=require("node:assert/strict"),layout=require("./composite-layout.js"),storage=require("../hex-map-editor/master-storage.js");
const source={width:320,height:240,scale:51,x:11,y:18,flipX:true,flipY:false,rotation:60};
const p=layout.plan([source]),r=layout.rect(source);
assert.equal(p.rects.length,1);assert.equal(p.rects[0].width,163.2);assert.equal(p.rects[0].height,122.4);
const transformed=layout.flipMatrix(source,r);
for(const [x,y] of [[r.x,r.y],[r.x+r.width,r.y],[r.x,r.y+r.height],[r.x+r.width,r.y+r.height]]){const [a,b,c,d,e,f]=transformed,px=a*x+c*y+e,py=b*x+d*y+f;assert(px>=p.left&&px<=p.left+p.width/p.density);assert(py>=p.top&&py<=p.top+p.height/p.density)}
assert.equal(p.left+p.width/p.density/2,layout.W/2+p.defaultOffsetX);assert.equal(p.top+p.height/p.density,layout.H+p.defaultOffsetY);
assert.throws(()=>layout.plan([]));assert.equal(layout.plan([source,source]).rects.length,2);assert.equal(layout.plan([source,source,source]).rects.length,3);assert.throws(()=>layout.plan([source,source,source,source]));
const index={format:"valdia-hex-tile-library",version:3,tiles:[{id:"obj-base",kind:"object",image:"objects/base.png"}]},png="data:image/png;base64,iVBORw0KGgoAAAA=";
const part={id:"obj-base",x:.1,y:.1,w:.5,h:.5,rotation:60,flipX:true,flipY:false,phase:25};
const tile={id:"obj-single-adjusted",name:"単体調整",kind:"object",type:"tree",width:100,height:100,compositeParts:[part]};
const plan=storage.savePlan(index,tile,png,null,"single");
assert.deepEqual(plan.record.compositeParts,[part]);assert.equal(index.tiles.length,1);assert.equal(plan.files.length,1);assert.throws(()=>storage.savePlan(index,{...tile,compositeParts:[]},png,null,"empty"));
console.log("PASS: one-part transform, 1–3 bound, single reference storage");
