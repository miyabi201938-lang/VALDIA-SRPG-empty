"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const map=require("../../stages/stage-01-night-forest-ambush/stage.json").map;
const index=require("../../maps/terrain/masters/library-index.json");
const tiles=new Map(index.tiles.map(t=>[t.id,t]));
const sides=[{trees:0,road:0,river:0},{trees:0,road:0,river:0}];
for(const o of map.objects){
 const t=tiles.get(o.id);if(!t)continue;
 const s=sides[+(o.c>=map.cols/2)];
 if(t.type==="road")s.road++;if(t.type==="river")s.river++;if(t.animation&&t.kind==="object"&&!t.lightSource)s.trees++
}
assert.deepEqual(sides.map(s=>[s.road,s.river]),[[10,7],[0,0]]);
const source=fs.readFileSync(path.join(__dirname,"integration-preview.js"),"utf8"),html=fs.readFileSync(path.join(__dirname,"integration-preview.html"),"utf8");
assert.match(html,/#mapTerrain\.measure-hide-connections \.connection-engine-layer\{display:none!important\}/);
assert.match(html,/<label id="mapMeasureConnectionsControl" hidden>/);
const block=source.slice(source.indexOf('if(new URLSearchParams(location.search).get("mapMeasure")==="1"){'),source.indexOf("// Load both frames and actual composite image parts"));
const nodes=new Map(),classes=new Set(),callbacks=[];
function $(id){if(!nodes.has(id))nodes.set(id,{hidden:true,checked:false,disabled:false,textContent:"",dataset:{},classList:{toggle(k,on){if(on)classes.add(k);else classes.delete(k)}},querySelectorAll:()=>[],clientWidth:390,offsetWidth:1400,offsetLeft:0,scrollLeft:0});return nodes.get(id)}
const game={stage:map},before=JSON.stringify(game);
const context={URLSearchParams,location:{search:""},$,viewportOptimized:true,optimizedTerrain:true,terrainReady:true,terrainBuilds:1,game,document:{hidden:false},requestAnimationFrame:f=>callbacks.push(f),cameraQueue:{stats:()=>({pending:0})},terrainAnimator:{stats:()=>({timer:1})},cameraIdleTimer:null,nightTextureCache:null,viewportStats:null};
vm.runInNewContext(block,context);assert.equal($("mapMeasureConnectionsControl").hidden,true);
context.location.search="?mapMeasure=1";vm.runInNewContext(block,context);
const toggle=$("mapMeasureConnections"),button=$("mapMeasure"),status=$("mapMeasureStatus");
assert.equal(toggle.checked,true);assert.equal($("mapMeasureConnectionsControl").hidden,false);
toggle.checked=false;toggle.onchange();assert.ok(classes.has("measure-hide-connections"));button.onclick();assert.equal(toggle.disabled,true);
for(let t=0;t<=4000;t+=16)callbacks.shift()(t);
assert.match(status.textContent,/道川OFF・左→左/);assert.equal(toggle.disabled,false);
toggle.checked=true;toggle.onchange();assert.equal(classes.size,0);
$("board").scrollLeft=900;button.onclick();for(let t=0;t<=4000;t+=16)callbacks.shift()(t);
assert.match(status.textContent,/道川ON・右→右/);assert.equal(JSON.stringify(game),before);
console.log("PASS diagnostic opt-in, reversible CSS isolation, A/B position/frame labels, original map and rules unchanged; chapter:",JSON.stringify(sides));
