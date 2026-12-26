const assert=require("node:assert/strict");
const {create,localPose}=require("./sprite-swap.js");
const images=new Map();
const parent={};
function node(){return {hidden:true,alt:"",style:{cssText:"",display:"none"},parentNode:null,replaceWith(next){assert.equal(parent.current,this);this.parentNode=null;parent.current=next;next.parentNode=parent},set src(src){this.url=src;images.set(src,this)}}}
const first=node();first.parentNode=parent;parent.current=first;first.style.cssText="transform: scaleX(-1)";
const fallback={hidden:false};const swap=create(node);
const set=src=>swap.set(parent.current,src,fallback);
set("a");assert.equal(fallback.hidden,false);
images.get("a").onload();assert.equal(parent.current,images.get("a"));assert.equal(fallback.hidden,true);assert.equal(parent.current.style.cssText,"transform: scaleX(-1)");
swap.warm(parent.current,["b","c","d"]);set("b");assert.equal(parent.current.url,"a");assert.equal(fallback.hidden,true);
set("c");images.get("b").onload();assert.equal(parent.current.url,"a");images.get("c").onload();assert.equal(parent.current.url,"c");assert.equal(fallback.hidden,true);
set("b");assert.equal(parent.current.url,"b");assert.equal(fallback.hidden,true);
// Initial failure leaves the fallback. Subsequent failures retain the last decoded image.
set("d");images.get("d").onerror();assert.equal(fallback.hidden,true);assert.equal(parent.current.hidden,false);
assert.equal(parent.current.url,"b");
set("");set("never");images.get("never").onerror();assert.equal(fallback.hidden,false);assert.equal(parent.current.hidden,true);
set("a");assert.equal(parent.current.url,"a");assert.equal(fallback.hidden,true);
set("");assert.equal(fallback.hidden,false);assert.equal(parent.current.hidden,true);
assert.equal(localPose({idle:["a"]},"ready"),"idle");assert.equal(localPose({ready:["a"]},"idle"),"ready");assert.equal(localPose({ready:["r"],idle:["i"]},"ready"),"ready");assert.equal(localPose({idle:["a"]},"move"),"");
console.log("sprite swap + idle/ready fallback PASS");
