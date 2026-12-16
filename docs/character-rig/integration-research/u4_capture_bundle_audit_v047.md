# U4 synchronized capture bundle v047 — 2026-12-16

Scope: research only. Read main's v043 gate and v046 execution audit, plus Mira design lock and latest field production notes. No production/editor/assets/library changes; approved dark dark-brown hair preserved; no images generated.

## Implementation
Added `u4_capture_bundle_builder_v047.js`. This is a concrete input adapter for future renderer exports, not a new assertion that artificial samples are genuine U4. Requires a 40-hex renderer commit, entrypoint, two increasing frame times, a finite 4x4 skull FK matrix, and face/hair vertex-ID, local-coordinate and triangle payloads at each time. It preserves both streams in one bundle and explicitly returns `actualRendererVerified:false`, `practicalPass:false`.

## Executed
Ran the exact authored function body in a V8 JavaScript isolate before commit: four synthetic checks passed (one valid bundle, rejection of invalid commit, duplicate timestamp and missing FK). Actual renderer frames: **0**. This is not Node execution or a byte-verified saved-file run. No real motion or visual quality has been verified. Test coordinates and identity matrices are synthetic, not anatomical measurements.

## Remaining
Find actual U4 renderer entrypoint and export synchronized face/hair meshes and skull FK; record genuine GitHub commit provenance. Then run saved adapter and v043 gate on real frames and compare Mira's approved art. Do not call this practical PASS before then.

Reference: OpenUSD UsdSkel documentation, https://openusd.org/release/api/_usd_skel__intro.html and https://openusd.org/release/api/_usd_skel__schemas.html (consulted 2026-12-16); joint-local/skeleton/world space and skinning bind transform distinctions motivate explicit FK capture.
