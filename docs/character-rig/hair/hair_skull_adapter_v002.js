/* Skull attachment contract. All dimensions illustrative, not measured. */
'use strict';
const {roots,guide}=require('./hair_root_v001');
const SKULL_NODE='skull';
function rotateAxis(v,axis,angle){const n=Math.hypot(...axis);if(!(n>0))throw Error('zero axis');const u=axis.map(x=>x/n),c=Math.cos(angle),s=Math.sin(angle),d=u.reduce((z,x,i)=>z+x*v[i],0);return v.map((x,i)=>x*c+cross(u,v)[i]*s+u[i]*d*(1-c));}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function localToWorld(p,frame){if(frame.parentNode!==SKULL_NODE)throw Error('expected skull parent');const q=rotateAxis(p,frame.axis,frame.angle);return q.map((x,i)=>x+frame.origin[i]);}
function makeFrame(chain,angle=0,axis=[0,0,1],translation=[0,0,0]){const skull=chain.nodes.find(n=>n.id===SKULL_NODE);if(!skull||skull.parent!=='cervical.C1')throw Error('incompatible skeleton');if(![...axis,...translation,angle].every(Number.isFinite))throw Error('nonfinite');return {parentNode:SKULL_NODE,origin:skull.pivot.map((v,i)=>v+translation[i]),axis,angle};}
function scalpMask(p){/* illustrative cap, not a biological hairline; allow top 0.48π */const r=Math.hypot(...p);return r>0&&p[1]/r>=Math.cos(Math.PI*.48)-1e-10;}
function attach(chain,frame,options={}){const rr=roots(options).filter(x=>scalpMask(x.root));return rr.map(x=>({id:x.id,parent:SKULL_NODE,localRoot:x.root,worldRoot:localToWorld(x.root,frame),localGuide:guide(x.root,x.direction),worldGuide:guide(x.root,x.direction).map(p=>localToWorld(p,frame))}));}
module.exports={SKULL_NODE,rotateAxis,localToWorld,makeFrame,scalpMask,attach};
