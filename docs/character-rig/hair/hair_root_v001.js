/* Head-local guide roots; deliberately schematic, NOT measured follicles. */
'use strict';
function roots({rings=4,perRing=12,scalpRadius=1,whorlAngle=0}={}) {
  const out=[];
  for(let ring=0;ring<rings;ring++){
    const theta=(ring+0.5)/rings*Math.PI*0.48;
    for(let j=0;j<perRing;j++){
      const phi=2*Math.PI*(j+(ring%2)*0.5)/perRing;
      const p=[scalpRadius*Math.sin(theta)*Math.cos(phi),scalpRadius*Math.cos(theta),scalpRadius*Math.sin(theta)*Math.sin(phi)];
      const meridian=[Math.cos(theta)*Math.cos(phi),-Math.sin(theta),Math.cos(theta)*Math.sin(phi)];
      const tangent=[-Math.sin(phi),0,Math.cos(phi)];
      const swirl=0.25*Math.exp(-theta*3);
      const dir=meridian.map((v,k)=>v*Math.cos(whorlAngle)+tangent[k]*(Math.sin(whorlAngle)+swirl));
      const mag=Math.hypot(...dir);
      out.push({id:`r${ring}_${j}`,root:p,direction:dir.map(x=>x/mag),region:ring===rings-1?'edge':'crown'});
    }
  }
  return out;
}
function guide(root,dir,length=0.5,segments=4){
  return Array.from({length:segments+1},(_,i)=>{const t=i/segments;return root.map((x,k)=>x+dir[k]*length*t+[0,-0.12*t*t,0][k]);});
}
function validate(guides){
  const finite=guides.every(g=>g.every(p=>p.length===3&&p.every(Number.isFinite)));
  const connected=guides.every(g=>g.every((p,i)=>i===0 || Math.hypot(...p.map((v,k)=>v-g[i-1][k]))>0));
  return {finite,connected,guideCount:guides.length,points:guides.reduce((n,g)=>n+g.length,0)};
}
if(typeof module!=='undefined')module.exports={roots,guide,validate};
