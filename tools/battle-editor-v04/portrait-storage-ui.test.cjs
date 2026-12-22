const A=require("node:assert/strict"),fs=require("node:fs"),P=require("./speech-portraits"),F=require("./portrait-fx");
const png=name=>Object.assign(new Blob([new Uint8Array([137,80,78,71,13,10,26,10])],{type:"image/png"}),{name});
A.throws(()=>P.assignments([png("mira-overlay-wound-heavy.png")],"mira","normal"),/レイヤーPNG登録/);
A.throws(()=>P.overlayAssignments([png("mira-face-01-neutral.png")],"mira","wound"),/表情PNG登録/);
A.equal(P.assignments([png("mira-face-15-fatigueheavy (1).png")],"mira","")[0].expression,"fatigueheavy");
A.equal(P.overlayAssignments([png("mira-overlay-sweat-heavy (1).png")],"mira","")[0].expression,"sweat-heavy");
const coverage=n=>Uint8Array.from({length:400},(_,i)=>i%4===3&&i/4<n?255:0);
A.throws(()=>P.validateCoverage(coverage(1),"face"),/表情画像/);
A.throws(()=>P.validateCoverage(coverage(95),"overlay"),/透過PNG/);
P.validateCoverage(coverage(75),"face");P.validateCoverage(coverage(8),"overlay");
const ops=[],img=src=>({src,complete:true,naturalWidth:1254,naturalHeight:1254,hidden:false}),ctx=new Proxy({globalCompositeOperation:"source-over"},{get(o,k){if(k in o)return o[k];if(k==="createRadialGradient"||k==="createLinearGradient")return()=>({addColorStop(){}});return(...a)=>ops.push([k,...a])},set(o,k,v){o[k]=v;return true}}),canvas={width:256,getContext:()=>ctx},base=img("base");
const v={dirt:100,wound:100,sweat:100,light:"normal",lightStrength:0,offsetX:0,offsetY:0,scale:1,mirror:false};
F.paint(canvas,base,v,{},false);A.ok(!ops.some(o=>["fillRect","stroke","fill"].includes(o[0])));A.equal(F.selectLayer({},"wound",1),null);
ops.length=0;const layer=img("wound");F.paint(canvas,base,v,{wound:layer},false);A.ok(ops.some(o=>o[0]==="drawImage"&&o[1]===layer));A.ok(!ops.some(o=>["fillRect","stroke","fill"].includes(o[0])));
A.equal(F.selectLayer({wound:layer,"wound-medium":img("wound-medium")},"wound",1).slot,"wound-medium");A.equal(F.selectLayer({"wound-heavy":layer},"wound",.35),null);
// Ensure markup and scripts agree on the two separate saved-file pickers, and no duplicate preset.
const html=fs.readFileSync(__dirname+"/index.html","utf8"),js=fs.readFileSync(__dirname+"/editor.js","utf8");
for(const id of ["speechFaceStored","portraitOverlayStored","speechFaceSummary","portraitOverlaySummary"]){A.ok(html.includes('id="'+id+'"'));A.ok(js.includes('$("'+id+'")')||js.includes('$text("'+id+'"'))}
A.ok(!html.includes('id="portraitOverlayApplyLevel"'));A.ok(!js.includes('$("portraitOverlayApplyLevel")'));
console.log("portrait storage: wrong panel rejection, iOS duplicate suffix, coverage, image-only draw, tier fallback, separate stored-file selectors PASS");
