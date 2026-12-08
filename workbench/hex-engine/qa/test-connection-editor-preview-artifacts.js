"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=__dirname;
function read(name){return fs.readFileSync(path.join(root,name));}
function textFile(name){return read(name).toString("utf8");}
function png(name){
 const b=read(name);
 assert.ok(b.length>1000,name+" must be a rendered PNG, not an empty placeholder");
 assert.deepEqual([...b.subarray(0,8)],[137,80,78,71,13,10,26,10],name+" PNG signature");
}
const basic=textFile("connection-editor-5x5-preview-qa.txt");
assert.match(basic,/Fixture overlay placements: 10 \(road 5, river 5\)/);
assert.match(basic,/Connected edges: 8 \(road 4, river 4\)/);
assert.match(basic,/Adapter source mutation: none/);
assert.match(basic,/Official editor, IndexedDB, shared masters, game runtime and user maps: unchanged/);
png("connection-editor-5x5-preview.png");
assert.ok(textFile("connection-editor-5x5-preview.svg").includes("<svg"));
const textured=textFile("connection-editor-textured-5x5-preview-qa.txt");
assert.match(textured,/Canvas2D triangle UV mapping/);
assert.match(textured,/Fixture placements: 10 across 2 continuous UV routes \(road 1, river 1\)/);
assert.match(textured,/continuous UV routes/);
assert.match(textured,/temporary diagnostics, not approved production assets/);\nassert.match(textured,/continuous UV routes/);
png("connection-editor-textured-5x5-preview.png");
const idb=textFile("browser-indexeddb-roundtrip-qa.txt");
assert.match(idb,/Exact serialized JSON equality: PASS/);
assert.match(idb,/View, provenance and unknown future fields: PASS/);
assert.match(idb,/Browser process: exited before second launch/);
assert.match(idb,/Official editor database, shared masters and user maps: not accessed/);
const report=[
 "# Connection editor preview artifact integrity QA","",
 "- Isolated 5x5 topology preview: SVG and PNG exist; 10 placements and 8 internal connections.",
 "- Textured 5x5 preview: PNG exists; road reference texture and temporary river patterns reported.",
 "- IndexedDB: two-process restart/restore report confirms exact JSON equality.",
 "- All generated preview files have valid PNG signatures and non-trivial size.",
 "- This test verifies generated workbench artifacts only; it does not authorize official master registration or editor integration."
].join("\n")+"\n";
fs.writeFileSync(path.join(root,"connection-editor-preview-artifacts-qa.txt"),report);
process.stdout.write(report);
