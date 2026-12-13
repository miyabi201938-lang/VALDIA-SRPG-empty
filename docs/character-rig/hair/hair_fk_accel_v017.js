'use strict';
// FK knot positions in world coordinates -> acceleration in skull-local coordinates.
// Units: hypothetical rig-units/s^2. Rotation: skull-local to world, row-major.
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const mat=m=>Array.isArray(m)&&m.length===3&&m.every(vec);
function createKnotAcceleration(){
 let prev=null,velocity=null;
 function sample(position,rotation,dt){
  if(!vec(position)||!mat(rotation)||!Number.isFinite(dt)||dt<=0||dt>0.25)throw Error('invalid FK sample');
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const dot=rotation[i].reduce((s,x,k)=>s+x*rotation[j][k],0);
   if(Math.abs(dot-(i===j?1:0))>1e-5)throw Error('nonorthogonal rotation');
  }
  const m=rotation;
  const det=m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
  if(Math.abs(det-1)>1e-5)throw Error('invalid handedness');
  const v=prev?position.map((x,i)=>(x-prev[i])/dt):null;
  const a=velocity&&v?[0,1,2].map(i=>m[0][i]*(v[0]-velocity[0])/dt+m[1][i]*(v[1]-velocity[1])/dt+m[2][i]*(v[2]-velocity[2])/dt):[0,0,0];
  prev=position.slice();velocity=v;
  return a;
 }
 return {sample,reset(){prev=null;velocity=null}};
}
module.exports={createKnotAcceleration};
