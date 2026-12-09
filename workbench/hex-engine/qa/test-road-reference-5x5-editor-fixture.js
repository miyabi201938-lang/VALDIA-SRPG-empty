"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../../..");
const read = p => fs.readFileSync(path.join(root, p), "utf8");
const library = JSON.parse(read("maps/terrain/masters/library-index.json"));
const map = JSON.parse(read("workbench/hex-engine/qa/road-reference-5x5-editor-fixture.json"));
const editor = read("tools/hex-map-editor/index.html");
const roadId = "decal-road-reference-440x560";
const matches = library.tiles.filter(t => t.id === roadId);
assert.equal(matches.length, 1, "draft road decal must appear exactly once in the shared index");
const road = matches[0];
assert.equal(road.kind, "decal");
assert.equal(road.type, "road");
assert.equal(road.width, 513.4);
assert.equal(road.height, 592.777);
assert.equal(road.image, "decoration/road-straight-preview.svg");
const preview = read("maps/terrain/masters/" + road.image);
assert.ok(preview.includes("road-dirt-grass-strip-512x128.svg"));
assert.equal(road.connection.material.textureImage, "../../maps/terrain/masters/decoration/road-dirt-grass-strip-512x128.svg");
assert.equal(road.connection.material.textureWidthPx, 256);
assert.equal(road.connection.material.textureHeightPx, 64);
assert.equal(road.connection.material.bodyWidth, 80);
const pngPath = path.join(root, "maps/terrain/masters/decoration/road-reference-440x560.png");
const png = fs.readFileSync(pngPath);
assert.deepEqual([...png.subarray(0, 8)], [137,80,78,71,13,10,26,10], "candidate image must be a PNG");
assert.equal(png.readUInt32BE(16), 440, "candidate PNG width");
assert.equal(png.readUInt32BE(20), 560, "candidate PNG height");
assert.equal(map.format, "valdia-hex-map");
assert.equal(map.version, 3);
assert.equal(map.cols, 5);
assert.equal(map.rows, 5);
assert.equal(map.geometry.cellWidth, 513.4);
assert.equal(map.geometry.cellHeight, 592.777);
assert.equal(map.geometry.horizontalPitch, 513.4);
assert.equal(map.geometry.verticalPitch, 444.583);
assert.equal(map.geometry.oddRowOffsetX, 256.7);
assert.deepEqual(map.objects.map(o => [o.c, o.r, o.id, o.layer, o.rotation]), [
  [1,2,roadId,"decoration",0],
  [2,2,roadId,"decoration",0],
  [3,2,roadId,"decoration",0]
], "fixture must contain three adjacent horizontal road cells only");
const curveMap = JSON.parse(read("workbench/hex-engine/qa/road-curve-5x5-editor-fixture.json"));
assert.equal(curveMap.format, "valdia-hex-map");
assert.equal(curveMap.cols, 5);
assert.equal(curveMap.rows, 5);
assert.deepEqual(curveMap.objects.map(o => [o.id,o.c,o.r,o.rotation,o.flipX]), [
  ["decal-road-curve-w-se-provisional",1,1,0,false],
  [roadId,2,2,60,false],
  [roadId,2,3,60,false]
], "curve fixture must connect one W-to-SE curve with two 60-degree straights");
const connectionAdapter = require("../adapters/connection-editor-adapter.js");
const curveReport = connectionAdapter.buildConnectionPreview(library, curveMap);
assert.equal(curveReport.ok, true, JSON.stringify(curveReport.errors));
assert.equal(curveReport.connections.length, 2, "curve fixture must connect across both shared edges");
assert.equal(curveReport.routes.length, 1, "curve and straights must form one continuous road route");
assert.equal(curveReport.routes[0].placements.length, 3);
assert.equal(curveReport.routes[0].material.textureImage, road.connection.material.textureImage, "the route must inherit the long source road texture atlas");
assert.ok(editor.includes("roadSourceH/roadSourceW"), "road image aspect ratio must be preserved");
assert.ok(editor.includes('cp.id="road-cell-clip-"+index'), "each road placement must have its own fixed hex clip");
assert.ok(editor.includes('drawLayer.setAttribute("clip-path","url(#"+cp.id+")")'), "clip must remain fixed on the parent layer while image transform rotates");
assert.ok(editor.includes('im.setAttribute("preserveAspectRatio","xMidYMid meet")'), "road source must not be non-uniformly stretched");
console.log([
  "PASS: draft road master uses the current hex preview and embedded transparent 256x64 dirt/grass texture; original 440x560 reference PNG is preserved.",
  "PASS: importable v3 fixture uses the current pointy-top odd-r 5x5 geometry.",
  "PASS: fixture contains exactly three adjacent horizontal road decal placements.",
  "PASS: editor preserves source aspect ratio and clips each transformed road image to its own hex.",
  "PASS: separate 5x5 curve fixture verifies curve-to-straight joins and texture inheritance; river materials, junctions, and browser visual QA remain separate."
].join("\n"));
