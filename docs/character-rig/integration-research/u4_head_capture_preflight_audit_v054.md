# U4 v054 — 実メッシュ収集前の境界・出所監査 (2026-12-17)

## Inputs read from main
- `unified-character-mesh-u4-v008.js` Git blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad` (GitHub connector, full source)
- `u4_triangle_capture_contract_v052.js` blob `b5f777c04e16a0e46db6221e9634bee674b5ba63`
- `u4_v052_byte_verified_execution_audit_v053.md`, `u4_face_hair_polygon_entry_audit_v051.md`, `MIRA_DESIGN_REFERENCE_LOCK_v001.md`

## Executed source checks
The fetched U4 source was inspected in the JavaScript V8 execution environment with eight explicit string-contract assertions:
```json
{"loader":true,"faceExport":true,"faceConsumed":true,"headFrame":false,"worldTransform":true,"faceRenderer":true,"noIdsInCapture":true,"dynamic":true}
```
**7/8 matched, 1/8 unmatched.** `headFrame` looked for the literal `function createUnifiedHeadFrame(` and did not find it. This is a **static pattern mismatch**, not proof that the function is missing: U4 source calls `createUnifiedHeadFrame` from both contact inspection and rendering. No runtime claim follows from this check.

## Verified integration boundary
- `loadSharedMeshEngines` exposes `face.mesh=faceMesh` and `face.hairMesh=Hmesh` via a dynamically compiled source; this is the direct triangle collection boundary.
- `inspectUnifiedHeadContacts` consumes `[...face.mesh(1),...face.hairMesh(hair)]`, and transforms each triangle corner with `A.world`. The corners are not demonstrated to have persistent vertex IDs.
- `createTailDynamics:Hdyn` is exposed, but **no time-varying sample was executed**. A static function export is not a dynamic hair test.
- A head frame transform is **not automatically a 4×4 skull FK matrix**. Do not label it as such until basis, units, handedness, parent space, and timestamp are validated.
- v052 synthetic tests were previously executed (5/5, per v053), but this v054 run did **not** execute the GitHub v052 file in Node or run the browser U4 renderer.

## Next runnable research step
In an isolated research harness, load the *actual* U4 HTML dependencies and master JSON without editing originals, call `loadSharedMeshEngines`, collect face/hair triangles at two explicit timestamps, record source commit + source blob + coordinate space + timestamp + triangle corner order. Capture the skull FK transform separately and reject missing or inconsistent transforms. Do not invent stable vertex IDs or claim physical units. Apply v052 validation to the resulting data. A static inspection or synthetic fixture cannot satisfy this requirement.

## Reference and scope
OpenUSD UsdSkel documentation, https://openusd.org/release/api/usd_skel_page_front.html (checked 2026-12-17), distinguishes joint-local/skeleton/world transforms and mesh bindings. It is a conceptual CG reference, **not** U4 anatomical measurement. No human measurements taken; engine coordinates remain unmeasured. Actual U4 frames: **0**. Real hair deformation: **unverified**. Original artwork comparison: **unverified**. Practical pass: **false**.

No changes to formal assets, game, editors, library, renderer, or concurrent production. Approved Mira dark-brown hair is preserved; no images generated.
