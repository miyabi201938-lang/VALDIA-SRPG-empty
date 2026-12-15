(function(root){
"use strict";
function lightNode(doc,t,box,phase,gradientId,night,blurId){
 const ns="http://www.w3.org/2000/svg";
 const make=(tag,attrs)=>{const n=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
 const fly=t.lightEffect==="firefly",cluster=fly&&Number.isInteger(t.fireflyCount);
 if(cluster&&typeof globalThis.ValdiaFireflyLayout!=="undefined"){
  const node=globalThis.ValdiaFireflyLayout.render(doc,t,box,phase,gradientId);
  if(!night)node.setAttribute("display","none");return node;
 }
 const radius=Math.max(.5,Math.min(3,Number(t.glowRadius)||1.35)),intensity=Math.max(.1,Math.min(1,Number(t.glowIntensity)||.72));
 const g=make("ellipse",{cx:box.x+box.w/2,cy:box.y+box.h*(fly?.5:.8),rx:box.w*radius,ry:box.h*.68*radius,fill:"url(#"+gradientId+")",opacity:intensity,"data-night-glow":"true","pointer-events":"none"});
 if(!night)g.setAttribute("display","none");if(!fly&&blurId)g.setAttribute("filter","url(#"+blurId+")");
 g.append(make("animate",{attributeName:"opacity",values:(fly?[intensity*.12,intensity,intensity*.12]:[intensity*.78,intensity,intensity*.86,intensity*.96,intensity*.78]).join(";"),dur:fly?"3s":"2.6s",begin:-(phase% (fly?3000:2600))/1000+"s",repeatCount:"indefinite"}));return g;
}
function gradient(doc,id,t){
 const ns="http://www.w3.org/2000/svg",g=doc.createElementNS(ns,"radialGradient");g.setAttribute("id",id);
 const color=/^#[0-9a-f]{6}$/i.test(t.glowColor||"")?t.glowColor:"#ff9a3c";
 for(const [offset,opacity] of [["0%",.95],["38%",.58],["100%",0]]){const s=doc.createElementNS(ns,"stop");s.setAttribute("offset",offset);s.setAttribute("stop-color",color);s.setAttribute("stop-opacity",String(opacity));g.append(s)}return g;
}
function legacyFlyImage(doc,im,phase,night){
 im.setAttribute("data-night-glow","true");if(!night)im.setAttribute("display","none");
 const a=doc.createElementNS("http://www.w3.org/2000/svg","animate");for(const [k,v] of Object.entries({attributeName:"opacity",values:".12;1;.12",dur:"3s",begin:-(phase%3000)/1000+"s",repeatCount:"indefinite"}))a.setAttribute(k,v);im.append(a);
}
const api={lightNode,gradient,legacyFlyImage};if(typeof module==="object"&&module.exports)module.exports=api;root.ValdiaCompositeLight=api;
})(typeof globalThis!=="undefined"?globalThis:this);
