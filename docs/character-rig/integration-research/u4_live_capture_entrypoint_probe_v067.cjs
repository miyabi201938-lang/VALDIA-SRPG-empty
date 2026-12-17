'use strict';
// Research-only U4 v067 static source wiring audit. Run from repository root:
// node docs/character-rig/integration-research/u4_live_capture_entrypoint_probe_v067.cjs
const fs=require('node:fs');
const root=require('node:path').resolve(__dirname,'../../..');
const read=p=>fs.readFileSync(require('node:path').join(root,p),'utf8');
const html=read('docs/character-rig/unified-character-u4-v008.html');
const mesh=read('docs/character-rig/unified-character-mesh-u4-v008.js');
const bundle=read('docs/character-rig/integration-research/u4_capture_bundle_builder_v047.js');
const checks={
 pose:html.includes('z=body.pose(t,mode)'),
 headFrame:html.includes('createUnifiedHeadFrame({frames:z.r.F'),
 hair:html.includes('createSharedTailTrack(')&&html.includes('.at(t)'),
 body:html.includes('renderUnifiedBody(engines,z,yaw'),
 portrait:html.includes('renderUnifiedPortrait(engines,z,yaw'),
 raster:html.includes('putImageData(new ImageData'),
 noCaptureHook:!html.includes('buildU4CaptureBundle('),
 bundleRequiresGeometry:/vertices|triangles/.test(bundle),
 meshHasPolygon:/polygon|polys|triangles/i.test(mesh)
};
const passed=Object.values(checks).filter(Boolean).length;
const result={checks,passed,total:9,realU4Frames:0,practicalPass:false,scope:'static source inspection only'};
console.log(JSON.stringify(result));
if(passed!==9)process.exitCode=1;
