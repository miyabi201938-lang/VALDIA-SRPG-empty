"use strict";
const assert=require("node:assert/strict"),C=require("./ground-canvas.js");
const points=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]],geometry=points.map(p=>p.join(",")).join(" ");
function node(){return {attrs:new Map(),setAttribute(k,v){this.attrs.set(k,v)},removeAttribute(k){this.attrs.delete(k)}}}
function board(night=false,zoom=.2){const rows=[];for(let c=0;c<22;c++)for(let r=0;r<16;r++)rows.push({x:c*513.4+r%2*256.7,y:r*444.583,color:"#789456",src:"grass.png",node:node()});return {minX:0,minY:0,width:22.5*513.4,height:592.777+15*444.583,zoom,bleed:4,night,cellW:513.4,cellH:592.777,geometry,points,rows}}
let scene=board(),view={x:420,y:200,w:390,h:580};
const reg=C.regionFor(scene,view,3),indices=C.coveredRows(scene,reg);
assert.ok(reg.pw*reg.ph<=4_000_000);assert.ok(indices.length>0&&indices.length<352);assert.ok(C.containsView(reg,view));
assert.equal(C.sameScene(scene,board()),true);assert.equal(C.sameScene(scene,board(true)),false);
assert.equal(C.regionFor(scene,{x:0,y:0,w:10000,h:10000},2),null); // over the pixel budget
assert.equal(C.regionFor(board(false,1),{x:0,y:0,w:10000,h:10000},2),null);
const pixels=new Uint8ClampedArray([100,150,200,255,17,24,42,0]);C.tonePixels(pixels);assert.deepEqual([...pixels],[42,70,149,255,17,24,42,0]);
const calls=[];function canvas(){const ctx={getImageData(){return {data:new Uint8ClampedArray([100,150,200,255])}},putImageData(){calls.push("night")}};for(const key of ["setTransform","beginPath","moveTo","lineTo","closePath","fill","save","clip","drawImage","restore"])ctx[key]=()=>calls.push(key);return {style:{},hidden:true,getContext:()=>ctx}}
const visible=canvas(),scheduled=new Map(),events=[];let seq=0,loads=0,fail=false,hold=false,release=null;
const ctl=C.create({canvas:visible,scene:()=>scene,viewport:()=>view,dpr:()=>2,requestFrame:fn=>{scheduled.set(++seq,fn);return seq},cancelFrame:id=>scheduled.delete(id),makeCanvas:canvas,load:async()=>{loads++;if(fail)throw Error("mock load failure");if(hold)await new Promise(r=>release=r);return {naturalWidth:560,naturalHeight:440}},notify:(...e)=>events.push(e)});
const tick=()=>new Promise(r=>setImmediate(r));async function run(){const list=[...scheduled.values()];scheduled.clear();for(const fn of list)fn();await tick()}
const hidden=()=>scene.rows.filter(r=>r.node.attrs.has("data-canvas-ground-hidden")).length;
(async()=>{
 ctl.refresh();await run();assert.equal(loads,0);assert.equal(visible.hidden,true);
 ctl.setEnabled(true);await run();assert.equal(loads,1);assert.equal(visible.hidden,false);assert.equal(hidden(),indices.length);const painted=calls.length;
 ctl.refresh();await run();assert.equal(calls.length,painted);assert.equal(loads,1); // no stationary repaint
 const old=scene;ctl.invalidate();assert.ok(old.rows.every(r=>r.node.attrs.size===0));scene=board();ctl.refresh();await run();assert.equal(calls.length,painted);assert.equal(hidden(),indices.length); // object-only rebuild: bitmap reused
 view={x:1200,y:600,w:390,h:580};ctl.refresh();await run();assert.ok(calls.length>painted);assert.equal(loads,1);assert.ok(hidden()>0);
 ctl.invalidate();scene=board(true);ctl.refresh();await run();assert.ok(calls.includes("night"));assert.equal(loads,1);
 ctl.invalidate();scene=board(false,0.8);ctl.refresh();await run();assert.ok(hidden()>0);assert.ok(visible.width*visible.height<=4_000_000);
 ctl.invalidate();scene=board();scene.rows.forEach(r=>r.src="another.png");hold=true;ctl.refresh();await run();assert.ok(release);ctl.setEnabled(false);release();await tick();assert.equal(visible.hidden,true);assert.equal(hidden(),0);assert.equal(visible.width,0);hold=false;
 fail=true;ctl.setEnabled(true);await run();assert.equal(visible.hidden,true);assert.equal(hidden(),0);assert.match(events.at(-1)[1],/mock load failure/);
 ctl.setEnabled(false);console.log("PASS 352-cell viewport crop, bounded canvas, shared image load, idle/rebuild reuse, pan, zoom, night, stale async, image failure, SVG fallback");
})().catch(e=>{console.error(e);process.exitCode=1});
