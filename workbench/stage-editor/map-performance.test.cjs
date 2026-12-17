// Exact registered chapter geometry and original connection engine, with a
// DOM-shaped test double. Measures structural work, not browser/GPU FPS.
"use strict";
const assert=require("node:assert/strict");
global.ValdiaReadonlyEditorAdapter=require("../hex-engine/adapters/readonly-editor-adapter.js");
require("../hex-engine/adapters/connection-editor-adapter.js");
require("../hex-engine/browser/connection-editor-runtime.js");
const V=require("./integration-map-view.js"),C=require("./night-texture-cache.js");
const map=require("../../stages/stage-01-night-forest-ambush/stage.json").map;
const index=require("../../maps/terrain/masters/library-index.json");
const tiles=V.masterTiles(index,"https://example.test/maps/terrain/masters/"),{width:w,height:h}=V.size(map.cols,map.rows);
const nodes=n=>[n,...n.children.flatMap(nodes)];
class N{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[]}
 setAttribute(k,v){this.attrs[k]=String(v)}
 setAttributeNS(ns,k,v){this.setAttribute(k,v)}
 getAttribute(k){return this.attrs[k]??null}
 removeAttribute(k){delete this.attrs[k]}
 append(...n){this.children.push(...n)}
 replaceChildren(...n){this.children=n}
 querySelectorAll(sel){return nodes(this).filter(n=>sel.startsWith("[")?n.attrs[sel.slice(1,-1)]!==undefined:n.tag===sel)}
}
global.document={baseURI:"https://example.test/test/",createElementNS:(ns,tag)=>new N(tag)};
const render=(map,optimized)=>{const svg=new N("svg"),v=V.renderTerrain(svg,map,tiles,ValdiaHexConnectionRuntime,w,h,{optimized});return {svg,v}};
const stats=({svg,v})=>{const all=nodes(svg),conn=all.find(n=>n.attrs.class==="connection-engine-layer");return {nodes:all.length,filters:all.filter(n=>n.attrs.filter).length,images:all.filter(n=>n.tag==="image").length,groundImages:all.filter(n=>n.attrs["data-trial-ground-image"]).length,connections:v.connections,roadTriangles:Number(conn?.attrs["data-textured-road-triangles"]),riverTriangles:Number(conn?.attrs["data-textured-river-triangles"]),frames:v.frames.length}};
const before=JSON.stringify(map),tileBefore=JSON.stringify([...tiles]),legacy=render(map,false),next=render(map,true);
const base=stats(legacy),initial=stats(next);
assert.equal(base.groundImages,352);assert.equal(initial.groundImages,1);
assert.ok(initial.nodes<base.nodes*.78);assert.ok(initial.filters<base.filters*.25);
assert.deepEqual(next.v.missing,legacy.v.missing);
for(const key of ["connections","roadTriangles","riverTriangles","frames"])assert.equal(initial[key],base[key]);
const cache=new Map(next.v.nightSources.map((src,i)=>[src,"blob:fixture-"+i]));
const records=next.v.frames.map(a=>({...a}));
assert.ok(next.v.applyNightTextures(cache));const after=stats(next);
assert.ok(after.filters<base.filters*.06);assert.equal(after.frames,base.frames);
for(let i=0;i<records.length;i++){const original=records[i],a=next.v.frames[i];assert.equal(a.ms,original.ms);assert.equal(a.phase,original.phase);if(cache.has(original.first)&&cache.has(original.second)){assert.equal(a.first,cache.get(original.first));assert.equal(a.second,cache.get(original.second))}else assert.equal(a.first,original.first)}
assert.equal(next.v.applyNightTextures(cache),false);
assert.equal(JSON.stringify(map),before);assert.equal(JSON.stringify([...tiles]),tileBefore);
const day=render({...map,view:{...map.view,night:false}},true);assert.equal(day.v.nightSources.length,0);
const fallback=render(map,true);assert.equal(fallback.v.applyNightTextures(new Map()),false);assert.equal(stats(fallback).filters,initial.filters);
const partial=render(map,true),animated=partial.v.frames.find(a=>partial.v.nightSources.includes(a.first)&&partial.v.nightSources.includes(a.second)),first=animated.first,second=animated.second;
partial.v.applyNightTextures(new Map([[first,"blob:only-first"]]));
assert.equal(animated.first,first);assert.equal(animated.second,second);
const rgba=new Uint8ClampedArray([200,100,50,127,0,0,0,0,255,255,255,255]);C.tonePixels(rgba);
assert.deepEqual([...rgba],[84,47,44,127,0,0,9,0,107,120,187,255]);assert.equal(V.nightHex("#c86432"),"#542f2c");assert.equal(V.nightHex("red"),null);
console.log("Actual chapter structural counts:",JSON.stringify({legacy:base,shared:initial,converted:after,uniqueNightSources:next.v.nightSources.length}));
(async()=>{
 let calls=0,revoked=[];const cache=C.create({convert:async(src)=>{calls++;if(src==="missing")throw Error("missing");return {url:"blob:"+src,pixels:1_000_000}},revoke:u=>revoked.push(u)});
 cache.reset("A");await Promise.all([cache.prepare(["a","b","a","missing"]),cache.prepare(["a","b"])]);assert.equal(calls,3);assert.equal(cache.get("a"),"blob:a");assert.equal(cache.get("missing"),undefined);assert.deepEqual(cache.stats(),{assets:2,pixels:2_000_000,failed:1});
 await cache.prepare(["a","missing"]);assert.equal(calls,3);
 cache.reset("B");assert.equal(cache.get("a"),undefined);assert.deepEqual(revoked,["blob:a","blob:b"]);
 let finish,started;const old=new Promise(r=>started=r),stale=C.create({convert:()=>{started();return new Promise(r=>finish=r)},revoke:u=>revoked.push(u)});
 stale.reset("A");const pending=stale.prepare(["old"]);await old;stale.reset("B");finish({url:"blob:old",pixels:1});await pending;assert.equal(stale.get("old"),undefined);assert.ok(revoked.includes("blob:old"));
 console.log("PASS bounded cache, deduplication, partial conversion fallback, failed source, owner invalidation, unchanged stage and master data");
})().catch(e=>{console.error(e);process.exitCode=1});
