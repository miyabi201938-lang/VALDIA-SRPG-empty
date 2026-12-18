# U4 body pre-raster capture — 2026-12-19

## Actual change
- Added `u4_body_polygon_capture_v068.js`: isolated read-only adapter for `body.pose(t,mode).polys` pre-raster polygons. Preserves each part ID, source polygon index, vertex index, world XYZ and frame time. Rejects invalid/empty/nonfinite geometry. Does not alter the existing renderer, approved Mira art, gameplay, or shared stores.
- Added `u4_body_polygon_capture_v068.test.cjs`: fixture-based regression of IDs, values, copying, input rejection and no false approval.
- Main commits: `56d3870d16a1bd6452aaa8f575871c86f3fe9dd9`, `dbc4f12f9fde31a373857a7a97bc274fb7790b73`.

## Verification / limitations
- Re-fetched actual GitHub blob `d370c5184bc86847e388317d52696b05d9024842` and executed exported function with an isolated fixture in the JS tool: 1 polygon, 3 vertices, stable `collar:0:0` ID, original unchanged, empty geometry rejected. No full Node test execution or actual U4 renderer capture performed.
- The adapter only captures **body** polygons. Face and hair pre-raster mesh vertices and skull FK matrix are still missing. The v047 full bundle requires those; **0 actual U4 two-time capture frames**, no practical or visual acceptance. The fixture must not be represented as a real captured frame.
- Source U4 v008 HTML currently draws body/portrait directly to RGBA; no capture hook is connected. The adapter is deliberately isolated to avoid collision with the Mira artwork task.

## One next step
Connect this adapter to a *research-only* U4 v008 loader at two distinct times, then capture real face/hair geometry and skull FK from the same frame before attempting the v047 bundle. Avoid additional numerical-only audits without actual renderer frames. Existing common master and approved original art remain authoritative.
