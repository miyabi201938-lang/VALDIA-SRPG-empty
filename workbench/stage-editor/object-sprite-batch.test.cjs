"use strict";
const assert=require("node:assert/strict"),B=require("./object-sprite-batch.js"),V=require("./integration-map-view.js"),D=require("./depth-order.js"),Phase=require("../../tools/hex-map-editor/animation-phase.js");
const stage=require("../../stages/stage-01-night-forest-ambush/stage.json"),index=require("../../maps/terrain/masters/library-index.json"),map=stage.map,tiles=V.masterTiles(index,"https://example.test/");
const before=JSON.stringify(map),descriptors=new Map(),entries=[];
map.objects.forEach((o,i)=>{if(o.layer==="decoration")return;const t=tiles.get(o.id);if(!t)return;const id="object:"+i,box=V.placementBox(o,t),entry=D.objectEntry({id,placement:o,tile:t,box,anchor:t.depthAnchor});entries.push(entry);const ms=Number(t.animation?.frameMs)||800;descriptors.set(id,{id,kind:"object",...box,rotation:Number(o.rotation)||0,flipX:!!o.flipX,flipY:!!o.flipY,first:t.image,second:t.animation?.frame2Src,ms,phase:Phase.phase(t,o.c,o.r,ms*2,0,map.view.animationModes),special:!!(t.lightSource||t.lightEffect||t.compositeParts?.length||t.connection)})});
entries.push(D.unitEntry({id:"unit:test",cell:"10,8",box:{x:5000,y:3500,w:200,h:200}}));
const ordered=D.plan(entries,"unit:test").map(({entry,opacity})=>entry.kind==="unit"?{kind:"unit",id:entry.id}:{...descriptors.get(entry.id),special:descriptors.get(entry.id).special||opacity!==1});
const plan=B.plan(ordered),flatten=plan.runs.flatMap(r=>r.kind==="legacy"?[r.row.id]:r.rows.map(x=>x.id));assert.deepEqual(flatten,ordered.map(x=>x.id));
const ordinary=descriptors.values();const allAnimated=[...ordinary].filter(r=>r.second&&!r.special);assert.equal(allAnimated.length,137);assert.equal(new Set(allAnimated.flatMap(r=>[r.first,r.second])).size,4);
const treePlan=B.plan(allAnimated),run=treePlan.runs[0];assert.equal(run.rows.length,137);assert.equal(treePlan.sources.size,4);
assert.ok(new Set(run.rows.map(r=>r.phase)).size>2);
const images=new Map([...treePlan.sources].map(src=>[src,{src,naturalWidth:640,naturalHeight:640}])),calls=[],ctx={save(){},restore(){},translate(){},rotate(){},scale(){},drawImage(im){calls.push(im.src)}};
for(const elapsed of [0,800,1600]){calls.length=0;assert.equal(B.draw(ctx,run,elapsed,images),true);assert.deepEqual(calls,run.rows.map(r=>B.frame(r,elapsed)));assert.equal(calls.length,137)}
calls.length=0;assert.equal(B.draw(ctx,run,800,images,false),true);assert.deepEqual(calls,run.rows.map(r=>r.first));
calls.length=0;assert.equal(B.draw(ctx,run,0,new Map()),false);assert.equal(calls.length,0);
assert.ok(plan.runs.some(r=>r.kind==="legacy"&&r.row.kind==="unit"));assert.ok(plan.runs.some(r=>r.kind==="legacy"&&r.row.special));assert.equal(JSON.stringify(map),before);
console.log("PASS registered stage: 137 animated trees/bushes, four shared source frames, phase, depth order, special/selected/unit barriers, missing frame fallback");
