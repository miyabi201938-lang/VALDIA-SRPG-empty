'use strict';
// v029 research-only head-frame transform contract. No production writes.
const assert=require('node:assert/strict'),fs=require('node:fs');
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function validateFrame(f,tol=1e-5){
 if(!f||!vec(f.origin)||!Array.isArray(f.axes)||f.axes.length!==3||!f.axes.every(vec))return {ok:false,reason:'missing/nonfinite origin or axes'};
 const a=f.axes;
 if(a.some(v=>Math.abs(Math.hypot(...v)-1)>tol))return {ok:false,reason:'nonunit axis'};
 if(Math.abs(dot(a[0],a[1]))>tol||Math.abs(dot(a[0],a[2]))>tol||Math.abs(dot(a[1],a[2]))>tol)return {ok:false,reason:'nonorthogonal axes'};
 if(Math.abs(dot(cross(a[0],a[1]),a[2])-1)>tol)return {ok:false,reason:'reflected/left-handed frame'};
 return {ok:true};
}
function worldToLocal(f,p){const d=p.map((v,i)=>v-f.origin[i]);return f.axes.map(a=>dot(a,d))}
function localToWorld(f,p){return f.origin.map((v,i)=>v+f.axes.reduce((s,a,j)=>s+a[i]*p[j],0))}
function inspectEvidence(a){
 const count=['stand','walk','run'].reduce((s,m)=>s+(Number.isSafeInteger(a?.results?.[m]?.frames)?a.results[m].frames:0),0);
 return {stage:'v029',previousSourceFrames:count,completeSkullFrameCount:0,independentFaceAnchorFrames:0,independentHairAnchorFrames:0,trackingVerified:false,practicalPass:false,reason:'v025 audit has first/last skull origins only; per-frame axes and independent face/hair geometry anchors unavailable'};
}
function tests(){
 const f={origin:[10,-2,3],axes:[[0,1,0],[-1,0,0],[0,0,1]]},p=[2,-4,6];
 assert.equal(validateFrame(f).ok,true);
 assert.deepEqual(worldToLocal(f,localToWorld(f,p)),p);
 assert.equal(validateFrame({origin:f.origin,axes:[[1,0,0],[0,1,0],[0,0,-1]]}).ok,false);
 assert.equal(validateFrame({origin:f.origin,axes:[[1,0,0],[1,0,0],[0,0,1]]}).ok,false);
 assert.equal(validateFrame({origin:f.origin,axes:[[2,0,0],[0,1,0],[0,0,1]]}).ok,false);
 assert.equal(validateFrame({origin:[NaN,0,0],axes:f.axes}).ok,false);
 assert.equal(validateFrame({origin:f.origin}).ok,false);
 return {passed:7,total:7,synthetic:true};
}
if(require.main===module){const a=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));console.log(JSON.stringify({tests:tests(),evidence:inspectEvidence(a)},null,2))}
module.exports={validateFrame,worldToLocal,localToWorld,inspectEvidence,tests};
