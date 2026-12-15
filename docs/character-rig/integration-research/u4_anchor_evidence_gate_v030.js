'use strict';
// v030 research-only: independent face/hair geometry evidence gate.
const assert=require('node:assert/strict'),fs=require('node:fs');
const v3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function validFrame(f,tol=1e-5){
 if(!f||!v3(f.origin)||!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(v3))return false;
 const [x,y,z]=f.axes;
 return [x,y,z].every(a=>Math.abs(dot(a,a)-1)<=tol)&&Math.abs(dot(x,y))<=tol&&Math.abs(dot(y,z))<=tol&&Math.abs(dot(x,z))<=tol&&Math.abs(dot(cross(x,y),z)-1)<=tol;
}
function toLocal(f,p){const d=p.map((v,i)=>v-f.origin[i]);return f.axes.map(a=>dot(a,d));}
function evaluate(records,threshold=1e-3){
 if(!Array.isArray(records)||records.length<2)return {pass:false,reason:'insufficient consecutive frames',frames:0};
 if(!Number.isFinite(threshold)||threshold<0)return {pass:false,reason:'invalid threshold',frames:0};
 const bases={};let maxError=0;
 for(let i=0;i<records.length;i++){
  const r=records[i];
  if(!validFrame(r?.skull))return {pass:false,reason:'invalid skull frame '+i,frames:i};
  for(const k of ['face','hair']){
   const a=r?.anchors?.[k];
   if(!a||a.source!=='independent-render-geometry'||!v3(a.world))return {pass:false,reason:'missing independent '+k+' geometry '+i,frames:i};
   const local=toLocal(r.skull,a.world);
   if(i===0)bases[k]=local;
   else maxError=Math.max(maxError,Math.hypot(...local.map((v,j)=>v-bases[k][j])));
  }
 }
 return {pass:maxError<=threshold,reason:maxError<=threshold?'local anchor stability verified':'anchor drift',frames:records.length,maxError,units:'provisional U4 internal units; threshold test-only'};
}
function tests(){
 const skull=x=>({origin:[x,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]});
 const rec=(x,d=0)=>({skull:skull(x),anchors:{face:{source:'independent-render-geometry',world:[x+1+d,2,0]},hair:{source:'independent-render-geometry',world:[x,3,0]}}});
 assert.equal(evaluate([rec(0),rec(10)]).pass,true);
 assert.equal(evaluate([rec(0),rec(10,.2)]).pass,false);
 assert.equal(evaluate([rec(0)]).pass,false);
 const b=rec(10);b.anchors.hair.source='synthetic';assert.equal(evaluate([rec(0),b]).pass,false);
 const c=rec(10);c.skull.axes[2]=[0,0,-1];assert.equal(evaluate([rec(0),c]).pass,false);
 const d=rec(10);delete d.anchors.face;assert.equal(evaluate([rec(0),d]).pass,false);
 assert.equal(evaluate([rec(0),rec(10)],NaN).pass,false);
 return {passed:7,total:7,synthetic:true};
}
function auditPrevious(a){
 const n=['stand','walk','run'].reduce((s,k)=>s+(Number.isSafeInteger(a?.results?.[k]?.frames)?a.results[k].frames:0),0);
 return {previousU4SkullSamples:n,independentFaceSamples:0,independentHairSamples:0,realTrackingPass:false,reason:'v025 contains aggregate skull origins, not independently sampled face/hair geometry'};
}
if(require.main===module){const a=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));console.log(JSON.stringify({stage:'v030',tests:tests(),previousEvidence:auditPrevious(a),practicalPass:false},null,2))}
module.exports={validFrame,toLocal,evaluate,tests,auditPrevious};
