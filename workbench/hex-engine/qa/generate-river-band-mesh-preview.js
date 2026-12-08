"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const geometry=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const cells=[
 {col:0,row:0,entryDirection:"left",exitDirection:"right"},
 {col:1,row:0,entryDirection:"left",exitDirection:"lowerRight"},
 {col:1,row:1,entryDirection:"upperLeft",exitDirection:"right"},
 {col:2,row:1,entryDirection:"left",exitDirection:"lowerLeft"},
 {col:2,row:2,entryDirection:"upperRight",exitDirection:"lowerRight"},
 {col:2,row:3,entryDirection:"upperLeft",exitDirection:"right"},
 {col:3,row:3,entryDirection:"left",exitDirection:"lowerLeft"},
 {col:3,row:4,entryDirection:"upperRight",exitDirection:"right"},
 {col:4,row:4,entryDirection:"left",exitDirection:"right"}
];
const route=E.buildRouteCenterline(geometry,cells,{samples:72,controlPull:.52});
const profile=E.createRiverProfile({
 waterWidth:54,leftBankWidth:18,rightBankWidth:22,
 waterMaterial:"diagnostic-water",leftBankMaterial:"diagnostic-left-bank",rightBankMaterial:"diagnostic-right-bank"
});
const meshes=E.buildRiverTexturedMeshes(route,profile,{
 waterTexture:{textureWidthPx:256,textureHeightPx:128},
 leftBankTexture:{textureWidthPx:440,textureHeightPx:314},
 rightBankTexture:{textureWidthPx:440,textureHeightPx:314},
 miterLimit:2,fadeLength:180
});
const maxGap=(a,b,keyA,keyB)=>Math.max(...a.sections.map((s,i)=>Math.hypot(s[keyA].x-b.sections[i][keyB].x,s[keyA].y-b.sections[i][keyB].y)));
const leftGap=maxGap(meshes.water,meshes.leftBank,"left","right");
const rightGap=maxGap(meshes.water,meshes.rightBank,"right","left");
const scale=.22,origin={x:700,y:1000},width=2000,height=1700;
const map=p=>({x:origin.x+p.x*scale,y:origin.y+p.y*scale});
const pointsToSvg=pts=>pts.map((p,i)=>(i?"L":"M")+map(p).x.toFixed(2)+","+map(p).y.toFixed(2)).join(" ")+" Z";
const polygon=(pts,fill,stroke)=>'<path d="'+pointsToSvg(pts)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.5" stroke-linejoin="round"/>';
const hexes=[];
for(let row=0;row<5;row++)for(let col=0;col<5;col++){
 const o=geometry.origin(col,row);
 const pts=geometry.vertices.map(v=>({x:v.x+o.x,y:v.y+o.y}));
 hexes.push(polygon(pts,"#8da66b","#65794d"));
}
const band=(mesh,fill,stroke)=>{
 const poly=mesh.sections.map(s=>s.left).concat(mesh.sections.slice().reverse().map(s=>s.right));
 return polygon(poly,fill,stroke);
};
const svg=[
'<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">',
'<rect width="100%" height="100%" fill="#f1eee5"/>',
'<text x="'+origin.x+'" y="'+(origin.y-35)+'" font-family="Arial" font-size="26" font-weight="bold" fill="#29251f">RIVER · 5×5 GEOMETRY / PLACEHOLDER MATERIALS</text>',
...hexes,
band(meshes.leftBank,"#b8a078","#8d7650"),
band(meshes.rightBank,"#b8a078","#8d7650"),
band(meshes.water,"#5e9eae","#367b8c"),
'<text x="'+origin.x+'" y="'+(origin.y+560)+'" font-family="Arial" font-size="17" fill="#29251f">Water 54 · Left bank 18 · Right bank 22 · Fade 180 (diagnostic values only)</text>',
'<text x="'+origin.x+'" y="'+(origin.y+590)+'" font-family="Arial" font-size="15" fill="#555">Synthetic flat colors: no river master texture exists yet</text>',
'</svg>'
].join("\n");
const previewPath=path.join(__dirname,"river-band-mesh-preview.svg");
const reportPath=path.join(__dirname,"river-band-mesh-preview-qa.txt");
fs.writeFileSync(previewPath,svg);
const report=[
"# River band mesh preview QA","",
"- Renderer: isolated SVG polygons from shared river UV ribbon meshes.",
"- Route: 9 connected hexes on a complete 5×5 odd-r grid; "+route.samples.length+" centerline samples.",
"- Water / left bank / right bank widths: "+profile.waterWidth+" / "+profile.leftBankWidth+" / "+profile.rightBankWidth+" logical px.",
"- Water-left to left-bank-inner maximum seam gap: "+leftGap.toFixed(12)+" logical px.",
"- Water-right to right-bank-inner maximum seam gap: "+rightGap.toFixed(12)+" logical px.",
"- Mesh cross-sections: "+meshes.water.sections.length+"; all three bands use the same normal field and 2× miter limit.",
"- Endpoint fade: 180 logical px; diagnostic only.",
"- Materials are flat diagnostic colors, not final art. No river master PNG has been created or registered.",
"- Preview: workbench/hex-engine/qa/river-band-mesh-preview.svg",
"- Official editor, mobile runtime and map save/restore remain untouched.",
""
].join("\n");
fs.writeFileSync(reportPath,report);
if(leftGap>1e-8||rightGap>1e-8)throw new Error("River bank seam mismatch: left="+leftGap+" right="+rightGap);
console.log(report);
