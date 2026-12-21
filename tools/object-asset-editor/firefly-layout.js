(function(root){
"use strict";
const W=360,H=300,NS="http://www.w3.org/2000/svg";
function settings(count,size){return {count:Math.max(1,Math.min(3,Math.round(Number(count)||1))),size:Math.max(12,Math.min(48,Math.round(Number(size)||24)))}}
function dots(count,size){const s=settings(count,size),positions=[[[.5,.5]],[[.31,.35],[.69,.65]],[[.28,.32],[.73,.45],[.48,.73]]][s.count-1];return positions.map(([x,y],i)=>({x:x*W,y:y*H,r:s.size/2,phase:i*3000/s.count}))}
function render(doc,t,box,phase,gradientId){
 const make=(name,attrs)=>{const n=doc.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
 const g=make("g",{"data-night-glow":"true","pointer-events":"none"});
 const scale=Math.min(box.w/W,box.h/H),intensity=Math.max(.1,Math.min(1,Number(t.glowIntensity)||.42)),spread=Math.max(.5,Math.min(3,Number(t.glowRadius)||2));
 const color=/^#[0-9a-f]{6}$/i.test(t.glowColor||"")?t.glowColor:"#83d8ff";
 for(const d of dots(t.fireflyCount,t.fireflyDotSize)){
  const x=box.x+d.x/W*box.w,y=box.y+d.y/H*box.h,r=d.r*scale;
  // Keep the core small, but give it a readable halo even at whole-map zoom.
  const pulse=make("g",{opacity:1,"data-firefly-dot":"true"});
  pulse.append(make("circle",{cx:x,cy:y,r:r*Math.max(3.5,spread*3),fill:"url(#"+gradientId+")",opacity:intensity}));
  pulse.append(make("circle",{cx:x,cy:y,r,fill:color,opacity:.85}));
  pulse.append(make("circle",{cx:x,cy:y,r:r*.48,fill:"#e8fbff"}));
  pulse.append(make("animate",{attributeName:"opacity",values:".28;1;.28",dur:"3s",begin:-((phase+d.phase)%3000)/1000+"s",repeatCount:"indefinite"}));
  g.append(pulse);
 }
 return g;
}
const api={W,H,settings,dots,render};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaFireflyLayout=api;
})(typeof globalThis!=="undefined"?globalThis:this);

