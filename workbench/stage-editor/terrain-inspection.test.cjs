// Exercise the actual preview tap/terrain panel functions against the terrain adapter.
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const adapter=require("../terrain-effects/map-adapter.js"),rules=require("../terrain-effects/terrain-draft.json");
const source=fs.readFileSync(path.join(__dirname,"integration-preview.js"),"utf8");
const view=fs.readFileSync(path.join(__dirname,"integration-map-view.js"),"utf8");
const blankTap=new Function(view.match(/^function blankTap\(.*$/m)[0]+";return blankTap")();
const start=source.indexOf("function tapEmptyMap("),end=source.indexOf("function moveSelection(",start);
assert.ok(start>=0&&end>start);
const map=adapter.createMapAdapter({format:"valdia-hex-map",version:3,geometry:{type:"regular-hex-flat-side",oddRowOffsetX:1},cols:3,rows:3,cells:{"0,0":"test-grass","1,0":"test-forest"},objects:[{id:"test-wall",c:2,r:0}]},{...rules,bindings:{...rules.bindings,"test-grass":"plain","test-forest":"forest","test-wall":"wall"}});
const game={map,cantoRemaining:()=>0},controls=new Map(),$=id=>{if(!controls.has(id))controls.set(id,{hidden:true,value:"",textContent:""});return controls.get(id)};
const tiles=new Map([["test-grass",{name:"平地"}],["test-forest",{name:"浅い森"}],["test-wall",{name:"城壁"}]]);
const h=new Function("MapView","game","$","terrainTiles",`
let terrainInspect=null,infoOpen=false,selected=null,inspectedEnemy=null,pendingMove=null,moveSkillsOpen=false,moveAttackMode=false,attackMode=false,pendingTarget=null,pendingArea=null,actionOpen=false,systemOpen=false,committing=false,cancelled=0;
const turnPrompt={isOpen:()=>false};
function clearMapSelection(){selected=null;systemOpen=false;actionOpen=false}
function cancelMap(){cancelled++;pendingMove=null}
`+source.slice(start,end)+`
return {tap:tapEmptyMap,render:renderTerrainInspection,state:()=>({terrainInspect,systemOpen,cancelled}),move:()=>{pendingMove={cell:"1,0"}}}
`)({blankTap},game,$,tiles);
const s={phase:"ally",round:1,busy:false,units:[]},before=JSON.stringify(map.renderMap());
h.tap(s,"0,0");h.render(s);assert.equal(h.state().systemOpen,false);assert.equal($("mapTerrainInfo").hidden,false);assert.equal($("mapTerrainName").textContent,"平地");assert.match($("mapTerrainEffects").textContent,/移動 1.*防御 0%/);
h.tap(s,"1,0");h.render(s);assert.equal(h.state().terrainInspect.cell,"1,0");assert.equal($("mapTerrainName").textContent,"浅い森");assert.match($("mapTerrainEffects").textContent,/機動：移動 1/);assert.match($("mapTerrainEffects").textContent,/騎兵：移動 3/);
h.tap(s,"1,0");h.render(s);assert.equal(h.state().systemOpen,true);assert.equal($("mapTerrainInfo").hidden,true);
h.tap(s,"2,0");h.render(s);assert.equal(h.state().systemOpen,false);assert.equal(h.state().terrainInspect,null);
h.tap(s,"2,0");h.render(s);assert.match($("mapTerrainEffects").textContent,/進入不可/);
h.render({...s,round:2});assert.equal($("mapTerrainInfo").hidden,true);assert.equal(h.state().terrainInspect,null);
h.tap({...s,busy:true},"0,0");assert.equal(h.state().terrainInspect,null);
h.tap({...s,phase:"enemy"},"0,0");assert.equal(h.state().terrainInspect,null);
h.move();h.tap(s,"0,0");assert.equal(h.state().cancelled,1);assert.equal(h.state().systemOpen,false);
h.tap(s,null);assert.equal(h.state().systemOpen,true);
assert.equal(JSON.stringify(map.renderMap()),before);
console.log("terrain tap inspection PASS");
