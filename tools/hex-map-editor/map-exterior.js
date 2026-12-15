(function(root){
"use strict";
const V=[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]];
const W=513.4,H=592.777,DY=444.583,odd=r=>((r%2)+2)%2,inside=(c,r,cols,rows)=>c>=0&&r>=0&&c<cols&&r<rows;
const pos=(c,r)=>({x:c*W+odd(r)*W/2,y:r*DY});
function neighbor(c,r,i){const o=odd(r);return [[c+o,r-1],[c+1,r],[c+o,r+1],[c+o-1,r+1],[c-1,r],[c+o-1,r-1]][i]}
function cells(cols,rows){const out=[];for(let r=-1;r<=rows;r++)for(let c=-1;c<=cols;c++)if(!inside(c,r,cols,rows))out.push({c,r,sourceC:Math.max(0,Math.min(cols-1,c)),sourceR:Math.max(0,Math.min(rows-1,r))});return out}
function outline(cols,rows){const out=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){if(c>0&&r>0&&c<cols-1&&r<rows-1)continue;const p=pos(c,r);for(let i=0;i<6;i++){const [nc,nr]=neighbor(c,r,i);if(inside(nc,nr,cols,rows))continue;const a=V[i],b=V[(i+1)%6];out.push("M"+(p.x+a[0])+" "+(p.y+a[1])+"L"+(p.x+b[0])+" "+(p.y+b[1]))}}return out.join(" ")}
function bounds(cols,rows,visible){const maxX=(cols-1)*W+W+(rows>1?W/2:0),maxY=(rows-1)*DY+H;if(!visible)return {minX:0,minY:0,w:maxX,h:maxY};const list=cells(cols,rows).map(v=>pos(v.c,v.r)),minX=Math.min(0,...list.map(p=>p.x)),minY=Math.min(0,...list.map(p=>p.y)),right=Math.max(maxX,...list.map(p=>p.x+W)),bottom=Math.max(maxY,...list.map(p=>p.y+H));return {minX,minY,w:right-minX,h:bottom-minY}}
const api={inside,pos,neighbor,cells,outline,bounds};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaMapExterior=api;
})(typeof globalThis!=="undefined"?globalThis:this);
