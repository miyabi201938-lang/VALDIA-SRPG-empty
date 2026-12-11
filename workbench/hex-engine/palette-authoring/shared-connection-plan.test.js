/* Candidate regression; node workbench/hex-engine/palette-authoring/shared-connection-plan.test.js */
"use strict";
const plan=require("./shared-connection-plan.js"),road=require("./road-palette.js");
require("./river-width.js");const river=require("./river-palette.js");
const adapter=require("../adapters/readonly-editor-adapter.js"),storage=require("../../../tools/hex-map-editor/master-storage.js"),index=require("../../../maps/terrain/masters/library-index.json");
const p="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAACACAYAAAB9V9ELAAAB0UlEQVR42u3WMREAMAgAsVJJldMZJSjHBnckEn76qP/yAACrXAkAwAAAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAgAEAAAwAAGAAAAADAAAYAADAAAAABgAAMAAAgAEAAAwAAGAAAAADAAAYAADAAAAABgAAMAAAgAEAAAMAABgAAMAAAAAGAAAwAACAAQAADAAAYAAAAAMAABgAAMAAAAAGAAAwAACAAQAADAAAYAAAAAMAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAAAwAAGAAAAADAAAYAADAAAAABgAAMAAAgAEAAAwAAGAAAAADAAAYAADAAAAABgAAMAAAgAEAAAwAABgACQDAAAAABgAAMAAAgAEAAAwAAGAAAAADAAAYAADAAAAABgAAMAAAgAEAAAwAAGAAAAADAAAYAADAAACAAQAADAAAYAAAAAMAABgAAMAAAAAGAAAwAACAAQAADAAAYAAAAAMAABgAAMAAAAAGAAAwAACAAQAAAwAAGAAAwAAAAAYAADAAAIABAABma2snAnL9IDF9AAAAAElFTkSuQmCC";
const q="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAACACAYAAAB9V9ELAAAB0klEQVR42u3WQREAMAjAsDEN0zRNCEMgNrgjkdBX4/2sAwCsciUAAAMAABgAAMAAAAAGAAAwAACAAQAADAAAYAAAAAMAABgAAMAAAAAGAAAwAACAAQAADAAAYAAAAAMAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAADAAAIABAAAMAABgAAAAADAAAYAADAAAAABgAAMAAAgAEAAAwAAGAAAAADAAAYAADAAAAABgAAMAAAgAEAAAwAABgAAMAAAAAGAAAwAACAAQAADAAAYAAAAAMAABgAAMAAAAAGAAAwAACAAQAADAAAYAAAAAMAABgAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAADAAAGAAJAAAAwAAGAAAwAAAAAYAADAAAIABAAAMAABgAAAAAwAAGAAAwAAAAAYAADAAAIABAAAMAABgAAAAAwAABgAAMAAAgAEAAAwAAGAAAAADAAAYAADAAAAABgAAMAAAgAEAAAwAAGAAAAADAAAYAADAAAAABgAADAAAYAAAAAMAABgAAMAAAAAGAACYrQF4WwKGaMN2VQAAAABJRU5ErkJggg==";
const check=(v,msg)=>{if(!v)throw Error(msg)},copy=x=>JSON.parse(JSON.stringify(x));
const reject=(fn,msg)=>{let failed=false;try{fn()}catch{failed=true}check(failed,msg)};
const services={road,river,adapter,storage},before=JSON.stringify(index);
const r=road.buildRoadSet(index,{name:"土の道",key:"contract-road-test",texture:p,width:280});
const v=river.buildRiverSet(index,{name:"動く川",key:"contract-river-test",texture:p,secondTexture:q,frameMs:500,water:240,left:30,right:30});
const items=(tiles,animated=false)=>tiles.map(tile=>({tile:{...tile,...(animated?{animation:{frameMs:500}}:{})},first:p,second:animated?q:null}));
const ri=items(r),vi=items(v,true),a=plan.buildPlan(index,ri,"test1",services),b=plan.buildPlan(a.index,vi,"test2",services);
check(a.records.length===3&&a.files.length===4,"road 3+1");
check(b.records.length===3&&b.files.length===8,"river 6+2");
check(new Set(a.records.flatMap(plan.dependencyPaths)).size===1&&new Set(b.records.flatMap(plan.dependencyPaths)).size===2,"dedup");
check(!JSON.stringify(b.records).includes("data:image/png")&&JSON.stringify(index)===before,"external storage and immutable source");
check(index.tiles.filter(t=>plan.BASE_IDS.includes(t.id)).length===8&&index.tiles.filter(t=>plan.BASE_IDS.includes(t.id)).every(plan.protectedConnection),"base protection");
check(b.records.every(t=>adapter.inspectLibrary({format:index.format,version:3,tiles:[t]}).tiles[0].connectionEligible),"runtime metadata");
reject(()=>plan.buildPlan(index,ri.slice(0,2),"x",services),"incomplete");
reject(()=>plan.buildPlan(a.index,ri,"x",services),"repeat");
reject(()=>plan.buildPlan(index,[ri[0],ri[0],ri[2]],"x",services),"duplicate");
reject(()=>{let x=copy(ri);x[1].tile.connection.ports[0].x+=1;return plan.buildPlan(index,x,"x",services)},"geometry");
reject(()=>{let x=copy(vi);x[0].second=null;return plan.buildPlan(index,x,"x",services)},"missing animation");
reject(()=>{let x=copy(ri);x[0].tile.connection.material.textureImage="https://example.com/x.png";return plan.buildPlan(index,x,"x",services)},"unexpected external texture");
const partial=plan.purgeDependencies(b.index,[a.records[0].id]),full=plan.purgeDependencies(b.index,a.records.map(t=>t.id));
check(partial.deletePaths.length===1&&partial.retainedPaths.length===1,"partial shared texture retention");
check(full.deletePaths.length===4&&full.retainedPaths.length===0,"complete set texture cleanup");
const archived=copy(b.index);const moved=archived.tiles.find(t=>t.id===a.records[1].id);archived.tiles=archived.tiles.filter(t=>t.id!==moved.id);archived.archivedTiles=[...(archived.archivedTiles||[]),moved];
check(plan.purgeDependencies(archived,[a.records[0].id,a.records[2].id]).retainedPaths.length===1,"archived reference");
reject(()=>plan.purgeDependencies(b.index,[plan.BASE_IDS[0]]),"base purge");
if(typeof URL==="function"){
 const base="https://example.com/VALDIA/maps/terrain/masters/",t=b.records[0],resolved=plan.resolveTile(t,base);
 check(resolved.connection.material.waterMaterial.textureImage.startsWith(base+"decoration/")&&resolved.connection.material.waterMaterial.frame2TextureImage.startsWith(base+"decoration/")&&t.connection.textureStorage==="master-relative-v1","resolve without mutation");
}
module.exports={ok:true,urlChecked:typeof URL==="function",cases:"road, animated river, rejected inputs, partial/full/archived dependencies, base protection"};
