// 作業中／未採用／公開機能から未接続。
// Read-only player map display helpers. The editor geometry is the source of truth.
(function(root,factory){const common=typeof module==="object"&&module.exports;const api=factory(common?require("../hex-engine/adapters/readonly-editor-adapter.js"):root.ValdiaReadonlyEditorAdapter);if(common)module.exports=api;else root.ValdiaStageMapView=api})(typeof globalThis!=="undefined"?globalThis:this,function(A){
"use strict";
const G=A.GEOMETRY,scale=72/G.height,margin=9;
function origin(k){const [c,r]=k.split(",").map(Number);return [margin+(c*G.pitchX+(r%2)*G.oddRowOffsetX)*scale,margin+r*G.pitchY*scale]}
function center(k){const [x,y]=origin(k);return [x+G.width*scale/2,y+G.height*scale/2]}
function vertices(k){const [x,y]=origin(k);return G.vertices.map(([u,v])=>[x+u*scale,y+v*scale])}
function size(cols,rows){return {width:Math.max(600,Math.ceil(margin*2+(cols*G.pitchX+(rows>1?G.oddRowOffsetX:0))*scale)),height:Math.max(340,Math.ceil(margin*2+(G.height+(rows-1)*G.pitchY)*scale))}}
function contains(k,x,y){const pts=vertices(k);let sign=0;for(let i=0;i<pts.length;i++){const [a,b]=pts[i],[c,d]=pts[(i+1)%pts.length],v=(c-a)*(y-b)-(d-b)*(x-a);if(Math.abs(v)<1e-8)continue;const s=Math.sign(v);if(sign&&s!==sign)return false;sign=s}return true}
function pick(cols,rows,x,y){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const k=c+","+r;if(contains(k,x,y))return k}return null}
function overlay(svg,ranges,width,height,{steady=false}={}){
 svg.setAttribute("viewBox","0 0 "+width+" "+height);
 const ns="http://www.w3.org/2000/svg",frag=document.createDocumentFragment();
 for(const [kind,cells] of [["move",ranges.move],["attack",ranges.attack]])for(const k of cells){const p=document.createElementNS(ns,"polygon");p.setAttribute("points",vertices(k).map(v=>v.join(",")).join(" "));p.setAttribute("class","range-"+kind+(steady&&kind==="attack"?" range-steady":""));frag.append(p)}
 svg.replaceChildren(frag)
}
return {origin,center,vertices,size,pick,contains,overlay};
});
