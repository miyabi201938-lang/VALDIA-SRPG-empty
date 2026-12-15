'use strict';
// Research-only, fail-closed contract probe. Run: node u4_renderer_geometry_contract_v033.js [path-to-real-U4-js]
const fs=require('node:fs'),assert=require('node:assert/strict');
function inspect(source){
 if(typeof source!=='string'||source.length<100)throw Error('missing real renderer source');
 const evidence={hasMeshEngine:source.includes('function loadSharedMeshEngines('),hasBodyRaster:source.includes('function raster('),hasVertexEmission:/\b(?:emitVertices|exportVertices|captureVertices|geometryAnchors)\b/.test(source),hasIndependentFaceHairCapture:/\b(?:faceVertices|hairVertices)\b/.test(source)};
 return {evidence,realGeometryCaptureReady:evidence.hasVertexEmission&&evidence.hasIndependentFaceHairCapture,actualFaceFrames:0,actualHairFrames:0,practicalPass:false};
}
function test(){
 const src='function loadSharedMeshEngines(){} function raster(){} '+ 'x'.repeat(120);
 assert.equal(inspect(src).realGeometryCaptureReady,false);
 assert.equal(inspect(src).actualFaceFrames,0);
 assert.equal(inspect(src).actualHairFrames,0);
 assert.throws(()=>inspect(''));assert.throws(()=>inspect(null));
 assert.equal(inspect(src+' function emitVertices(){} const faceVertices=[]; const hairVertices=[];').realGeometryCaptureReady,true);
 return {passed:6,total:6,synthetic:true};
}
if(require.main===module){
 const tests=test(),file=process.argv[2];
 console.log(JSON.stringify({tests,realSource:file?inspect(fs.readFileSync(file,'utf8')):null,practicalPass:false},null,2));
}
module.exports={inspect,test};