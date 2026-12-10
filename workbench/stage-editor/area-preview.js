"use strict";
(function(){
 const $=id=>document.getElementById(id),canvas=$("board"),ctx=canvas.getContext("2d"),map={cols:9,rows:7},engine=window.ValdiaSkillArea.create(map),actor={id:"caster",name:"使用者",side:"ally",cell:"3,3",hp:20},units=[actor,{id:"ally1",name:"味方1",side:"ally",cell:"2,3",hp:20},{id:"ally2",name:"味方2",side:"ally",cell:"3,4",hp:20},{id:"e1",name:"敵1",side:"enemy",cell:"4,3",hp:20},{id:"e2",name:"敵2",side:"enemy",cell:"4,2",hp:20},{id:"e3",name:"敵3",side:"enemy",cell:"5,3",hp:20},{id:"e4",name:"敵4",side:"enemy",cell:"6,2",hp:20}];
 const presets={sweep:["fan",1,1,1,"enemy",false],charge:["line",1,1,3,"enemy",false],volley:["targetRadius",2,5,1,"enemy",false],snipe:["single",3,6,0,"enemy",false],rally:["selfRadius",0,0,2,"ally",false]};
 let anchor=null,legal=[],def=null;
 const center=k=>{const [c,r]=k.split(",").map(Number);return [42+Math.sqrt(3)*34*(c+(r%2)*.5),40+51*r]};
 function hex(k){const [x,y]=center(k);ctx.beginPath();for(let i=0;i<6;i++){const a=(i*60-90)*Math.PI/180,xx=x+33*Math.cos(a),yy=y+33*Math.sin(a);i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)}ctx.closePath()}
 function load(){const [shape,min,max,size,side,self]=presets[$("preset").value];$("shape").value=shape;$("min").value=min;$("max").value=max;$("size").value=size;$("side").value=side;$("self").checked=self;anchor=null;draw()}
 function draw(){
  ctx.clearRect(0,0,620,430);let affected=new Set(),targets=new Set(),error="";
  try{def=engine.validate({shape:$("shape").value,minRange:Number($("min").value),maxRange:Number($("max").value),size:Number($("size").value),targetSide:$("side").value,includeSelf:$("self").checked});legal=engine.anchors(actor.cell,def);if(!legal.includes(anchor))anchor=def.shape==="selfRadius"?actor.cell:null;if(anchor){const v=engine.select(actor,anchor,def,units);affected=new Set(v.cells);targets=new Set(v.targetIds)}}catch(e){def=null;legal=[];anchor=null;error=e.message}
  const legalSet=new Set(legal);for(let r=0;r<map.rows;r++)for(let c=0;c<map.cols;c++){const k=c+","+r;hex(k);ctx.fillStyle=affected.has(k)?"#97683a":"#38473e";ctx.fill();ctx.strokeStyle=legalSet.has(k)?"#70b6ff":"#89998d";ctx.lineWidth=legalSet.has(k)?3:1;ctx.stroke();const u=units.find(u=>u.cell===k);if(u){const [x,y]=center(k);ctx.beginPath();ctx.arc(x,y,19,0,2*Math.PI);ctx.fillStyle=u.side==="ally"?"#447db1":"#b34c4c";ctx.fill();if(targets.has(u.id)){ctx.strokeStyle="#ffe08a";ctx.lineWidth=4;ctx.stroke()}ctx.fillStyle="#fff";ctx.font="bold 12px sans-serif";ctx.textAlign="center";ctx.fillText(u.name,x,y+4)}}
  $("result").textContent=error||(!anchor?"青枠をタップしてください":"指定地点 "+anchor+" ／ 範囲 "+affected.size+"ヘックス\n対象 "+(units.filter(u=>targets.has(u.id)).map(u=>u.name).join("、")||"なし"));
 }
 canvas.onclick=ev=>{const b=canvas.getBoundingClientRect(),x=(ev.clientX-b.left)*canvas.width/b.width,y=(ev.clientY-b.top)*canvas.height/b.height;let best=null,d=Infinity;for(const k of legal){const [a,c]=center(k),n=Math.hypot(x-a,y-c);if(n<d){best=k;d=n}}if(d<=34){anchor=best;draw()}};
 $("preset").onchange=load;for(const id of ["shape","min","max","size","side","self"])$(id).onchange=()=>{anchor=null;draw()};load();
})();