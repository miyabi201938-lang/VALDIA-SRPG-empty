"use strict";
const assert=require("node:assert/strict"),P=require("./object-pick.js");
const boxes=[{left:0,top:0,width:100,height:100},{left:25,top:20,width:20,height:20}];
const hits=boxes.filter(b=>P.contains(b,30,30));assert.equal(hits.length,2);assert.equal(P.next(hits,null,false),boxes[0]);assert.equal(P.next(hits,boxes[0],true),boxes[1]);assert.equal(P.next(hits,boxes[1],true),boxes[0]);assert.equal(P.next([],null,true),null);
assert(P.contains({left:0,top:0,width:100,height:20,rotation:90},50,45));assert(!P.contains({left:0,top:0,width:100,height:20,rotation:90},5,10));
console.log("PASS: overlap cycle, rotated bounds, miss");
