"use strict";
const assert=require("node:assert/strict"),C=require("./viewport-cull.js");
function node(){return {attrs:new Map(),setAttribute(k,v){this.attrs.set(k,v)},removeAttribute(k){this.attrs.delete(k)}}}
const shown=[],index=C.create({bucketSize:100,onShow:e=>shown.push(e.node)});
for(let i=0;i<6400;i++)index.add(node(),{x:(i%80)*100,y:Math.floor(i/80)*100,w:80,h:80},"object");
const view={x:300,y:400,w:300,h:400};let s=index.update(view);assert.ok(s.checked<100);assert.ok(s.visible<40);assert.equal(s.total,6400);
const e=index.entries[0];assert.equal(e.node.attrs.get("display"),"none");assert.equal(index.update(view),null);
s=index.update({x:0,y:0,w:300,h:400});assert.ok(s.checked<100);assert.ok(shown.includes(e.node));assert.equal(e.node.attrs.has("display"),false);
const big=node();index.add(big,{x:-5000,y:-5000,w:20000,h:20000},"ground");s=index.update(view);assert.equal(big.attrs.has("display"),false);assert.equal(s.visibleGround,1);
index.showAll();assert.ok(index.entries.every(e=>!e.hidden&&!e.node.attrs.has("display")));
assert.equal(index.add(node(),{x:0,y:0,w:0,h:1},"object"),null);
const b=C.rotatedBox(10,20,80,160,90);assert.ok(Math.abs(b.w-160)<1e-8&&Math.abs(b.h-80)<1e-8);
const art=node(),hit=node(),custom=C.create({setHidden:(e,h)=>h?e.node.setAttribute("data-object-viewport-hidden","true"):e.node.removeAttribute("data-object-viewport-hidden")});custom.add(art,{x:1000,y:1000,w:100,h:100},"object");custom.update(view);assert.equal(hit.attrs.size,0);assert.equal(art.attrs.get("data-object-viewport-hidden"),"true");custom.update(null);assert.equal(art.attrs.size,0);
console.log("PASS spatial index 6400 entries, visible set delta, oversize bounds, rotation, reentry, unknown bounds and separate hit target");
