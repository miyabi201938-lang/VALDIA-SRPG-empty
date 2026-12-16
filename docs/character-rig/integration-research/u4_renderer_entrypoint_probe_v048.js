'use strict';
// Research-only source-contract probe. Usage: node u4_renderer_entrypoint_probe_v048.js <u4-html> <u4-js> <v047-js>
// This is static wiring evidence, NOT live renderer capture.
const fs=require('node:fs'),assert=require('node:assert/strict');
function inspect(html,engine,builder){
 const checks={
  browserEntrypoint:html.includes('unified-character-mesh-u4-v008.js'),
  pose:html.includes('body.pose(t,mode)'),
  skullFK:html.includes('createUnifiedHeadFrame({frames:z.r.F'),
  dynamicHairTrack:html.includes('createSharedTailTrack(engines,lengthModule.exports'),
  hairAtTime:html.includes('.at(t)'),
  bodyRender:html.includes('renderUnifiedBody(engines,z,yaw'),
  portraitRender:html.includes('renderUnifiedPortrait(engines,z,yaw'),
  sharedMeshLoader:engine.includes('function loadSharedMeshEngines('),
  bundleBuilder:builder.includes('function buildCaptureBundle(meta, samples)'),
  noCaptureInvocation:!html.includes('buildCaptureBundle(')
 };
 return {checks,passed:Object.values(checks).filter(Boolean).length,total:Object.keys(checks).length,actualRendererFrames:0,practicalPass:false};
}
if(require.main===module){
 assert.equal(process.argv.length,5,'three source paths required');
 const result=inspect(...process.argv.slice(2).map(p=>fs.readFileSync(p,'utf8')));
 console.log(JSON.stringify(result,null,2));
 if(result.passed!==result.total)process.exitCode=1;
}
module.exports={inspect};
