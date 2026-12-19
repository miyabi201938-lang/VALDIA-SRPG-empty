/* Workbench: static middle opt-in regression; no live game state. */
"use strict";
const assert=require("node:assert/strict"),P=require("./pixi-ground-renderer.js"),V=require("./integration-map-view.js");
const stage=require("../../stages/stage-01-night-forest-ambush/stage.json"),index=require("../../maps/terrain/masters/library-index.json");
const map=stage.map,tiles=V.masterTiles(index,"https://example.test/masters/"),before=JSON.stringify(map);
const {width:w,height:h}=V.size(map.cols,map.rows);
class N{constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.style={}}setAttribute(k,v){this.attrs[k]=v}append(n){this.children.push(n)}replaceChildren(...nodes){this.children=nodes}}
global.document={createElementNS:(ns,name)=>new N(name),baseURI:"https://example.test/"};
global.location={origin:"https://example.test"};
const routes=map.objects.filter(o=>o.layer==="decoration"&&tiles.get(o.id)?.connection);
const connection={render(){return {ok:true,report:{placements:routes.map(o=>({masterId:o.id,col:o.c,row:o.r}))}}}};
const result=V.renderTerrain(new N("svg"),map,tiles,connection,w,h);
assert.equal(result.connections,routes.length);
const scene={map,tiles,w,h,ground:result.ground,middle:result.middle,middlePlacements:result.middlePlacements};
const plan=P.makeMiddlePlan(scene,V);
assert.equal(plan.sprites.length,9);assert.equal(plan.sources.size,1);assert.equal(plan.night,true);
assert.equal(result.middle.children.length,9);
for(let i=0;i<plan.sprites.length;i++){const {placement:o,tile:t}=scene.middlePlacements[i],b=V.placementBox(o,t),s=plan.sprites[i];assert.deepEqual([s.x,s.y],V.worldPoint(b.x,b.y));assert.equal(s.rotation,Number(o.rotation)||0);assert.equal(s.flipX,!!o.flipX)}
assert.equal(JSON.stringify(map),before);
const [row]=scene.middlePlacements;
for(const props of [{animation:{frame2Src:"new.png"}},{connection:{}},{type:"road"},{compositeParts:[{}]},{lightSource:true},{lightEffect:"firefly"},{image:""}])assert.equal(P.makeMiddlePlan({...scene,middlePlacements:[row,{...row,tile:{...row.tile,...props}}]},V),null);
assert.equal(P.makeMiddlePlan({...scene,middlePlacements:[]},V),null);
const bad=V.renderTerrain(new N("svg"),map,tiles,null,w,h);
assert.equal(P.makeMiddlePlan({...scene,middlePlacements:bad.middlePlacements},V),null); // don't move unhandled connections
const calls=[];const data=new Uint8ClampedArray([100,150,200,255,20,30,40,0]);
const ctx={getImageData(){return {data}},putImageData(){calls.push(["pixels"])}};for(const name of ["scale","beginPath","moveTo","lineTo","closePath","clip","save","translate","rotate","drawImage","restore"])ctx[name]=(...args)=>calls.push([name,...args]);
global.document.createElement=()=>({getContext:()=>ctx});
global.Image=class{constructor(){this.naturalWidth=640;this.naturalHeight=524}set src(v){this.url=v;queueMicrotask(()=>this.onload())}};
(async()=>{
 const out=await P.rasterMiddle(scene,V,plan,1,()=>true);assert.equal(out.width,w);assert.equal(out.height,h);
 assert.equal(calls.filter(c=>c[0]==="closePath").length,352);assert.equal(calls.filter(c=>c[0]==="drawImage").length,9);assert.equal(calls.filter(c=>c[0]==="clip").length,1);
 assert.deepEqual([...data],[42,70,149,255,20,30,40,0]);assert.equal(await P.rasterMiddle(scene,V,plan,1,()=>false),null);
 let count=9,disposed=0;const mount={hidden:true,replaceChildren(){}},events=[];
 let lost;const controller=P.create({mount,view:V,notify:(...args)=>events.push(args),buildRenderer:async p=>{lost=p.lost;return {canvas:{},dispose(){disposed++},count:352,textures:1,middleCount:count}}});
 const tick=()=>new Promise(r=>setImmediate(r));
 controller.setScene(scene);await tick();assert.equal(scene.ground.style.display,"");assert.equal(scene.middle.style.display,"");
 controller.setEnabled(true);await tick();assert.equal(scene.middle.style.display,"none");assert.equal(scene.ground.style.display,"none");assert.match(events.at(-1)[1],/中間 9枚/);
 controller.setEnabled(false);assert.equal(scene.middle.style.display,"");assert.equal(scene.ground.style.display,"");assert.equal(disposed,1);
 count=0;controller.setEnabled(true);await tick();assert.equal(scene.middle.style.display,"");assert.equal(scene.ground.style.display,"none");lost();assert.equal(scene.ground.style.display,"");assert.equal(scene.middle.style.display,"");assert.equal(disposed,2);
 controller.dispose();assert.equal(JSON.stringify(map),before);
 console.log("PASS first chapter 9 static decals, 352 clip polygons, route separation, canonical geometry, night alpha, unsupported group fallback, toggle and context loss");
})().catch(e=>{console.error(e);process.exitCode=1});
