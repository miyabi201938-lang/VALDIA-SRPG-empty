"use strict";
const fs=require("node:fs");
const path=require("node:path");
const E=require("../hex-terrain-connection-engine.js");
const g=E.createGeometry({
 width:513.4,height:592.777,pitchX:513.4,pitchY:444.583,oddRowOffsetX:256.7,orientation:"odd-r",
 vertices:[[256.7,0],[513.4,148.194],[513.4,444.583],[256.7,592.777],[0,444.583],[0,148.194]]
});
const cases=[
 {name:"Lower-left → Upper-right",a:"lowerLeft",b:"upperRight"},
 {name:"Lower-right → Upper-left",a:"lowerRight",b:"upperLeft"}
];
const W=1120,H=560,parts=[
 `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
 '<rect width="100%" height="100%" fill="#f3efe6"/>',
 '<style>text{font-family:Arial,sans-serif;fill:#29251f}.hex{fill:#e8e0d0;stroke:#8a806e;stroke-width:2}.road{fill:#b38a57;stroke:#634b31;stroke-width:1.5}.center{fill:none;stroke:#8b1e16;stroke-width:2;stroke-dasharray:7 5}</style>',
 '<text x="24" y="32" font-size="22" font-weight="bold">Mirrored road curve geometry QA — diagnostic ribbon widths only</text>'
];
cases.forEach((c,index)=>{
 const line=E.buildCenterline(g,0,0,c.a,c.b,{samples:96,controlPull:.52});
 const band=E.buildRibbon(line,42);
 const ox=index===0?90:600,oy=92,scale=.72;
 const map=p=>({x:ox+(p.x)*scale,y:oy+p.y*scale});
 const hex=g.polygon(0,0).map(map).map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ");
 const road=band.outline.map(map).map(p=>p.x.toFixed(2)+","+p.y.toFixed(2)).join(" ");
 parts.push('<polygon class="hex" points="'+hex+'"/>');
 parts.push('<polygon class="road" points="'+road+'"/>');
 parts.push('<path class="center" d="'+E.toSvgPath(line.samples.map(map),false)+'"/>');
 const start=map(line.start),end=map(line.end);
 parts.push('<circle cx="'+start.x+'" cy="'+start.y+'" r="6" fill="#23844d"/>');
 parts.push('<circle cx="'+end.x+'" cy="'+end.y+'" r="6" fill="#b3261e"/>');
 const widthErrors=band.left.map((p,i)=>Math.abs(Math.hypot(p.x-band.right[i].x,p.y-band.right[i].y)-42));
 const maxError=Math.max(...widthErrors);
 const crossings=E.findSelfIntersections(band.outline,true).length;
 parts.push('<text x="'+ox+'" y="510" font-size="18">'+c.name+'</text>');
 parts.push('<text x="'+ox+'" y="535" font-size="14">width=42 diagnostic · max width error='+maxError.toExponential(2)+' · self-crossings='+crossings+'</text>');
});
parts.push('</svg>');
const out=path.join(__dirname,"road-mirror-curve-preview.svg");
fs.writeFileSync(out,parts.join("\n"),"utf8");
process.stdout.write(out+"\n");
