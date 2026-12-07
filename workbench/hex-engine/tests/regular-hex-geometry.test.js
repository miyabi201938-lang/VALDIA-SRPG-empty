"use strict";
const assert=require("node:assert/strict");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]});
const v=g.vertices;
const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const sides=v.map((p,i)=>dist(p,v[(i+1)%6]));
const mean=sides.reduce((a,b)=>a+b,0)/6;
assert.ok(Math.max(...sides)-Math.min(...sides)<0.01,"六辺の長さが一致すること");
assert.ok(sides.every(s=>Math.abs(s-mean)<0.01),"各辺が平均辺長から0.01論理px以内であること");
const angles=v.map((p,i)=>{const prev=v[(i+5)%6],next=v[(i+1)%6];const a={x:prev.x-p.x,y:prev.y-p.y},b={x:next.x-p.x,y:next.y-p.y};const cosine=(a.x*b.x+a.y*b.y)/(dist(p,prev)*dist(p,next));return Math.acos(Math.max(-1,Math.min(1,cosine)))*180/Math.PI;});
assert.ok(angles.every(a=>Math.abs(a-120)<0.01),"内角が120度±0.01度であること");
assert.ok(Math.abs(g.pitchX-g.width)<1e-9,"横ピッチは幅と一致");
assert.ok(Math.abs(g.pitchY-g.height*0.75)<0.001,"縦ピッチは高さの3/4");
assert.ok(Math.abs(g.oddRowOffsetX-g.width/2)<1e-9,"奇数行オフセットは幅の1/2");
for(const row of [0,1])for(let d=0;d<6;d++){const n=g.neighbor(4,row,d);const a=g.port(4,row,d),b=g.port(n.col,n.row,(d+3)%6);assert.ok(E.validateConnection(a,b,0.001).ok,"隣接ヘックスの接続ポートが一致");}
console.log(JSON.stringify({status:"PASS",meanSideLength:mean,sideLengths:sides,interiorAngles:angles,pitch:{x:g.pitchX,y:g.pitchY},oddRowOffsetX:g.oddRowOffsetX},null,2));
