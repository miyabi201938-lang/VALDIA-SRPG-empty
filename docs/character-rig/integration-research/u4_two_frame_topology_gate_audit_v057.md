# U4 v057 — conservative two-frame topology gate (2026-12-17)

## Inputs reviewed
GitHub main: v056 head-frame loader audit, v052 triangle validator, MIRA_DESIGN_REFERENCE_LOCK_v001.md. Approved Mira dark-brown palette remains unchanged.

## Completed work
Added research-only `u4_two_frame_topology_gate_v057.js` to reject missing or non-increasing timestamps, incompatible coordinate spaces/units, invalid triangle geometry, missing vertex labels and changed triangle ordering. The gate explicitly returns `persistentIdentityVerified:false`: even matching labels cannot prove physical vertex identity.

A local Node.js prototype of this gate ran seven synthetic cases successfully (1 valid pair, 6 rejected pairs), exit code 0. The uploaded GitHub version was fetched again and its contents and seven-case test structure checked, but **the exact uploaded bytes were not executed**; do not treat the local prototype result as verification of the saved version. GitHub blob SHA: `7b31b947088e8a8473d2a9c526f58190ec87e3f2`.

## Limits
Real U4 frames: 0. Actual two-time face/hair geometry, skull FK matrices, persistent IDs, hair physics, original-art comparisons, and human anatomical measurements: **not verified**. Engine units and coordinates in tests are synthetic, not measured. Practical acceptance: NOT MET.

## Reference
OpenUSD UsdSkel introduction and transform spaces (checked 2026-12-17): https://openusd.org/release/api/usd_skel_page_front.html . Its joint-local/skeleton/world distinction motivates explicit coordinate-space checks; this does not prove U4 compatibility.

## Next
Execute the exact saved gate and capture real U4 face/hair triangle data at two timestamps in an isolated harness with ordered head-frame dependencies. No production materials, game, editors, asset library, palette or generated imagery touched.
