(function(root){
"use strict";
const NS="http://www.w3.org/2000/svg";
function polygonFromMesh(mesh){
 if(!mesh||!Array.isArray(mesh.sections)||mesh.sections.length<2)return null;
 return mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right));
}
function addPolygon(parent,points,fill){
 if(!Array.isArray(points)||points.length<3)return;
 const node=document.createElementNS(NS,"polygon");
 node.setAttribute("points",points.map(p=>p.x.toFixed(3)+","+p.y.toFixed(3)).join(" "));
 node.setAttribute("fill",fill);node.setAttribute("stroke","none");parent.append(node);
}
function buildSource(state){
 const tiles=(state.tiles||[]).map(t=>({...t,image:t.image||t.src||("runtime/"+encodeURIComponent(t.id)+".png"),kind:t.kind||"ground",width:Number(t.width)||513.4,height:Number(t.height)||592.777}));
 return {library:{format:"valdia-hex-tile-library",version:3,tiles},map:{format:"valdia-hex-map",version:3,name:state.mapName||"",cols:state.cols,rows:state.rows,geometry:{type:"regular-hex-flat-side",cellWidth:513.4,cellHeight:592.777},cells:state.cells||{},objects:(state.objects||[]).map(o=>({...o}))}};
}
function render(target,state){
 if(!target||!state||!root.ValdiaConnectionEditorAdapter)return {ok:false,reason:"ENGINE_NOT_READY"};
 const source=buildSource(state),report=root.ValdiaConnectionEditorAdapter.buildConnectionPreview(source.library,source.map,{meshOptions:{miterLimit:2.5,fadeLength:0}});
 const candidateTiles=source.library.tiles.filter(t=>(t.kind||"ground")==="decal"&&(t.type==="road"||t.type==="river"||/road|道|river|川|河/i.test(String(t.id)+" "+String(t.name))));
 const counts={roadCandidates:candidateTiles.filter(t=>t.type==="road"||/road|道/i.test(String(t.id)+" "+String(t.name))).length,
  riverCandidates:candidateTiles.filter(t=>t.type==="river"||/river|川|河/i.test(String(t.id)+" "+String(t.name))).length,
  eligibleRoad:report.placements.filter(p=>p.connectionGroup==="road").length,
  eligibleRiver:report.placements.filter(p=>p.connectionGroup==="river").length};
 const status=!report.ok?"validation-error":report.placements.length?"active":candidateTiles.length?"awaiting-approved-assets":"no-connection-assets";
 const group=document.createElementNS(NS,"g");group.setAttribute("class","connection-engine-layer");group.setAttribute("data-engine","valdia-hex-terrain-v1");group.setAttribute("data-connection-status",status);
 group.setAttribute("data-road-candidates",String(counts.roadCandidates));group.setAttribute("data-river-candidates",String(counts.riverCandidates));
 group.setAttribute("data-eligible-road",String(counts.eligibleRoad));group.setAttribute("data-eligible-river",String(counts.eligibleRiver));
 group.setAttribute("pointer-events","none");group.setAttribute("clip-path","url(#boardClip)");
 const routed=new Set(),colors={road:"#987348",left:"#9a8a60",right:"#8c805e",water:"#4f91ad"};
 const drawRoad=mesh=>addPolygon(group,polygonFromMesh(mesh),colors.road);
 const drawRiver=meshes=>{if(!meshes)return;addPolygon(group,polygonFromMesh(meshes.leftBank),colors.left);addPolygon(group,polygonFromMesh(meshes.rightBank),colors.right);addPolygon(group,polygonFromMesh(meshes.water),colors.water)};
 if(report.ok){
  for(const route of report.routes){for(const p of route.placements)routed.add(route.connectionGroup+"|"+p.col+","+p.row);if(route.connectionGroup==="road")drawRoad(route.mesh);else if(route.connectionGroup==="river")drawRiver(route.meshes)}
  for(const mesh of report.meshes){if(routed.has(mesh.connectionGroup+"|"+mesh.col+","+mesh.row))continue;if(mesh.connectionGroup==="road")drawRoad(mesh.mesh);else if(mesh.connectionGroup==="river")drawRiver(mesh.meshes)}
 }
 group.setAttribute("data-connected-routes",String(report.routes.length));group.setAttribute("data-eligible-placements",String(report.placements.length));group.setAttribute("data-unconnected-ports",String(report.unconnectedPorts.length));target.append(group);
 return {ok:report.ok,status,counts,report,group};
}
root.ValdiaHexConnectionRuntime=Object.freeze({render,buildSource,polygonFromMesh});
})(typeof globalThis!=="undefined"?globalThis:this);
