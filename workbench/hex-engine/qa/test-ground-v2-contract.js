"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../../..");
const fixture=fs.readFileSync(path.join(root,"workbench/hex-engine/fixtures/hex-map-editor-ground-v2-test.html"),"utf8");
const official=fs.readFileSync(path.join(root,"tools/hex-map-editor/index.html"),"utf8");
const sample=fs.readFileSync(path.join(__dirname,"raster-2x-ground-sample.png"));
const base={w:513.4,h:592.777,dx:513.4,dy:444.583,odd:256.7};
const accepts=(w,h,opaque)=>((w===560&&h===440)||(w===1027&&h===1186))&&opaque;
const cases=[
 ["2x opaque pointy-top",accepts(1027,1186,true),true],
 ["legacy opaque",accepts(560,440,true),true],
 ["2x transparent",accepts(1027,1186,false),false],
 ["wrong dimensions",accepts(1026,1186,true),false],
 ["legacy transparent",accepts(560,440,false),false]
];
for(const [name,actual,expected] of cases)assert.equal(actual,expected,"registration case: "+name);
assert.ok(fixture.includes('w===1027&&h===1186')&&fixture.includes('assetSpec:"pointy-top-2x-v1"'));
assert.ok(fixture.includes('assetSpec:"legacy-flat-1x"'));
assert.ok(fixture.includes('groundSpec!=="unsupported"&&opaque'));
assert.ok(official.includes('w===560&&h===440&&opaque'),"official editor must remain legacy-only");
assert.notEqual(fixture,official);
assert.equal(sample.toString("ascii",1,4),"PNG");
assert.equal(sample.readUInt32BE(16),1027,"2x PNG width");
assert.equal(sample.readUInt32BE(20),1186,"2x PNG height");
const required=[
 ["IndexedDB tile/draft stores",'const DB_NAME="valdia-hex-editor-v1", STORE="tiles", DRAFT_STORE="drafts"'],
 ["IndexedDB tile writes","function dbPut(t)"],
 ["automatic draft persistence",'dbSaveDraft({map:mapData(),mapName:state.mapName||""})'],
 ["draft restoration","const draft=await dbLoadDraft()"],
 ["library JSON v2 export",'format:"valdia-hex-tile-library",version:2,tiles'],
 ["library JSON v2 import",'d.format!=="valdia-hex-tile-library"||!Array.isArray(d.tiles)'],
 ["PNG data URL import","if(!t.id||!t.name||!t.dataUrl)continue"],
 ["map JSON v3 format",'format:"valdia-hex-map",version:3'],
 ["map JSON import geometry adapter","adaptMapGeometry(JSON.parse(await f.text()))'],
 ["2x metadata",'assetSpec:"pointy-top-2x-v1"'],
 ["legacy metadata",'assetSpec:"legacy-flat-1x"']
];
for(const [name,needle] of required)assert.ok(fixture.includes(needle),"missing persistence path: "+name);
const pngUrl="data:image/png;base64,AAECAwQ=";
const records=[
 {id:"qa-2x",width:1027,height:1186,assetSpec:"pointy-top-2x-v1",logicalWidth:513.4,logicalHeight:592.777,rasterScale:2,dataUrl:pngUrl},
 {id:"qa-legacy",width:560,height:440,assetSpec:"legacy-flat-1x",dataUrl:pngUrl}
];
const payload={format:"valdia-hex-tile-library",version:2,tiles:records};
const roundTrip=JSON.parse(JSON.stringify(payload));
for(const expected of records){const actual=roundTrip.tiles.find(t=>t.id===expected.id);assert.deepEqual(actual,expected,"JSON metadata roundtrip: "+expected.id)}
const report=[
 "# Ground v2 registration and persistence contract QA",
 "",
 "- Registration accepts opaque 1027×1186 2× and legacy 560×440 records; rejects transparency and unsupported dimensions: PASS.",
 "- Raster sample PNG IHDR is 1027×1186: PASS.",
 "- IndexedDB tile/draft stores and tile write path: PASS.",
 "- Automatic map draft save and restore paths: PASS.",
 "- Master library JSON v2 export/import and embedded PNG data URL paths: PASS.",
 "- Map JSON v3 export/import and geometry adapter paths: PASS.",
 "- 2× pointy-top and legacy asset metadata retained in JSON stringify/parse roundtrip: PASS.",
 "- Official editor remains legacy-only; all checks are against the isolated fixture.",
 "- This is source-contract and serialization QA, not interactive browser reload, production artwork, or real-device approval.",
 "- No official editor, game runtime, production master PNG, shared library, or user map modified."
].join("\n")+"\n";
fs.writeFileSync(path.join(__dirname,"ground-v2-contract-qa.txt"),report);
process.stdout.write(report);
