(function(root){
"use strict";
const V=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const W=513.4,H=592.777,DY=444.583,odd=r=>((r%2)+2)%2,inside=(c,r,cols,rows)=>c>=0&&r>=0&&c<cols&&r<rows;
const pos=(c,r)=>({x:c*W+odd(r)*W/2,y:r*DY});
function neighbor(c,r,i){const o=odd(r);return [[c+o,r-1],[c+1,r],[c+o,r+1],[c+o-1,r+1],[c-1,r],[c+o-1,r-1]][i]}
function cells(cols,rows){const out=[];for(let r=-1;r<=rows;r++)for(let c=-1;c<=cols;c++)if(!inside(c,r,cols,rows))out.push({c,r,sourceC:Math.max(0,Math.min(cols-1,c)),sourceR:Math.max(0,Math.min(rows-1,r))});return out}
function outline(cols,rows){const out=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){if(c>0&&r>0&&c<cols-1&&r<rows-1)continue;const p=pos(c,r);for(let i=0;i<6;i++){const [nc,nr]=neighbor(c,r,i);if(inside(nc,nr,cols,rows))continue;const a=V[i],b=V[(i+1)%6];out.push("M"+(p.x+a[0])+" "+(p.y+a[1])+"L"+(p.x+b[0])+" "+(p.y+b[1]))}}return out.join(" ")}
// Closed boundary of the same hex union, for clipping paint once per layer.
// Use integer lattice keys to join edges, but retain the exact original
// coordinate formula (the hex constants are rounded to three decimals).
function closedOutline(cols,rows){
 if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<1||rows<1)return null;
 const lattice=[[1,0],[2,1],[2,3],[1,4],[0,3],[0,1]],edges=new Map(),points=new Map();
 function key(c,r,i){const [x,y]=lattice[i];return (2*c+odd(r)+x)+","+(3*r+y)}
 function add(c,r){const p=pos(c,r);for(let i=0;i<6;i++){const [nc,nr]=neighbor(c,r,i);if(inside(nc,nr,cols,rows))continue;
  const j=(i+1)%6,a=key(c,r,i),b=key(c,r,j);edges.set(a,b);points.set(a,[p.x+V[i][0],p.y+V[i][1]]);
 }}
 // Interior cells contribute no boundary edges.
 for(let c=0;c<cols;c++){add(c,0);if(rows>1)add(c,rows-1)}
 for(let r=1;r<rows-1;r++){add(0,r);if(cols>1)add(cols-1,r)}
 const start=edges.keys().next().value;if(start===undefined)return null;
 const loop=[];let k=start;do{if(!edges.has(k)||loop.length>=edges.size)return null;loop.push(points.get(k));k=edges.get(k)}while(k!==start);
 return loop.length===edges.size?"M"+loop.map(p=>p.join(",")).join(" L")+" Z":null;
}
function bounds(cols,rows,visible){const maxX=(cols-1)*W+W+(rows>1?W/2:0),maxY=(rows-1)*DY+H;if(!visible)return {minX:0,minY:0,w:maxX,h:maxY};const list=cells(cols,rows).map(v=>pos(v.c,v.r)),minX=Math.min(0,...list.map(p=>p.x)),minY=Math.min(0,...list.map(p=>p.y)),right=Math.max(maxX,...list.map(p=>p.x+W)),bottom=Math.max(maxY,...list.map(p=>p.y+H));return {minX,minY,w:right-minX,h:bottom-minY}}
const api={inside,pos,neighbor,cells,outline,closedOutline,bounds};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaMapExterior=api;
})(typeof globalThis!=="undefined"?globalThis:this);
