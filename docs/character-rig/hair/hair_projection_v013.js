'use strict';
// Orthographic scalp diagnostic, not an anatomical measurement or approved art.
const {evaluate}=require('./hair_region_mask_v012');
function project(settings={}){
 const m=evaluate(settings),r=m.parameters.radius,w=m.whorl;
 const wh=[r*Math.sin(w.polar)*Math.cos(w.azimuth),-r*Math.cos(w.polar),r*Math.sin(w.polar)*Math.sin(w.azimuth)];
 const views={front:[2,1],back:[2,-1],left:[0,-1],right:[0,1]};
 const points=[...m.accepted.map(p=>({...p,allowed:true})),...m.rejected.map(p=>({...p,allowed:false}))];
 const result={schema:'hair-projection-v013',coordinate:'Y down; +Z front PROVISIONAL',radius:r,measured:false,visualApproved:false,artAxisVerified:false,views:{}};
 for(const [name,[axis,sign]] of Object.entries(views)){
  const map=p=>({x:(axis===2?(sign===1?p[0]:-p[0]):(sign===1?-p[2]:p[2]))/r,y:p[1]/r,visible:sign*p[axis]>=-1e-10});
  result.views[name]={roots:points.map(p=>({id:p.id,zone:p.zone,allowed:p.allowed,...map(p.root)})),whorl:map(wh)};
 }
 return result;
}
function svg(view,options={}){
 const size=options.size??400;if(!Number.isFinite(size)||size<100||size>2000)throw Error('invalid size');
 const cx=size/2,scale=size*.42;
 const dot=(p,color)=>'<circle cx="'+(cx+p.x*scale).toFixed(3)+'" cy="'+(cx+p.y*scale).toFixed(3)+'" r="'+(p.visible?3.5:2)+'" fill="'+color+'" opacity="'+(p.visible?1:.22)+'"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" role="img" aria-label="Provisional scalp mask projection"><circle cx="'+cx+'" cy="'+cx+'" r="'+scale+'" fill="none" stroke="#777" stroke-dasharray="5 5"/>'+view.roots.map(p=>dot(p,p.allowed?'#268a7b':'#cf5347')).join('')+dot(view.whorl,'#9b57cf')+'</svg>';
}
module.exports={project,svg};
if(require.main===module)console.log(JSON.stringify(project(),null,2));
