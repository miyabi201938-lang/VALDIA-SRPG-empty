/* v003: exact chain-FK skull adapter. All head dimensions are PROVISIONAL, not measured. */
'use strict';
const {roots,guide}=require('./hair_root_v001');
const {scalpMask}=require('./hair_skull_adapter_v002');
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const distance=(a,b)=>Math.hypot(...sub(a,b));
function rotate(p,c,axis,degrees){
 const m=Math.hypot(...axis);if(!(m>0)||!Number.isFinite(degrees))throw Error('invalid axis or angle');
 const u=mul(axis,1/m),v=sub(p,c),t=degrees*Math.PI/180;
 return add(c,add(add(mul(v,Math.cos(t)),mul(cross(u,v),Math.sin(t))),mul(u,dot(u,v)*(1-Math.cos(t)))));
}
function fk(nodes,pose={},translation=[0,0,0]){
 const frames={};if(!Array.isArray(nodes)||!nodes.length||translation.length!==3||!translation.every(Number.isFinite))throw Error('invalid chain');
 for(const n of nodes){
  const angles=pose[n.id]||[];if(n.parent&&!frames[n.parent])throw Error('unordered chain '+n.id);
  if(angles.length>n.axes.length||!angles.every(Number.isFinite))throw Error('invalid pose '+n.id);
  const parent=n.parent?frames[n.parent]:{apply:p=>add(p,translation),inverse:p=>sub(p,translation)};
  const local=p=>n.axes.reduce((v,axis,i)=>rotate(v,n.pivot,axis,angles[i]||0),p);
  const inverse=p=>n.axes.reduceRight((v,axis,i)=>rotate(v,n.pivot,axis,-(angles[i]||0)),p);
  frames[n.id]={apply:p=>parent.apply(local(p)),inverse:p=>inverse(parent.inverse(p))};
 }
 if(!frames.skull)throw Error('missing skull');return frames;
}
function bind(chain,frames,{radius=90,centerOffset=[0,-45,0],length=0.5,segments=4}={}){
 const skull=chain.nodes.find(n=>n.id==='skull');
 if(!skull||skull.parent!=='cervical.C1'||!frames?.skull?.apply||!frames?.skull?.inverse)throw Error('invalid skull FK');
 if(!(radius>0)||!(length>0)||!Number.isInteger(segments)||segments<1||centerOffset.length!==3||![radius,length,...centerOffset].every(Number.isFinite))throw Error('invalid calibration');
 const center=add(skull.pivot,centerOffset),out=[];
 for(const r of roots().filter(x=>scalpMask(x.root))){
  const localRoot=add(center,mul(r.root,radius)),localGuide=guide(r.root,r.direction,length,segments).map(p=>add(center,mul(p,radius)));
  const worldRoot=frames.skull.apply(localRoot),worldGuide=localGuide.map(p=>frames.skull.apply(p));
  out.push({id:r.id,parent:'skull',localRoot,worldRoot,localGuide,worldGuide});
 }
 return {guides:out,calibration:{radius,centerOffset,length,segments,units:'existing rig units',measured:false,headSurfaceVerified:false}};
}
module.exports={fk,bind,distance};
