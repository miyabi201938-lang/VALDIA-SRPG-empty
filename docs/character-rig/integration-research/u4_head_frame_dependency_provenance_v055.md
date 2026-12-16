# U4 v055 — head-frame dependency provenance check (2026-12-17)

## Inputs and execution
Read current main U4 source `docs/character-rig/unified-character-mesh-u4-v008.js` (blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad`), v054 audit, v052 triangle contract, and Mira reference lock. Executed six source-contract checks in JavaScript against the retrieved original text: `{"callsHeadFrame":true,"noLocalDeclaration":true,"loaderDefined":true,"faceMeshCall":true,"hairMeshCall":true,"tailTrack":true}`. All six matched their explicit expectations. These are **static source observations**, not U4 runtime tests.

## New finding
`createUnifiedHeadFrame({ ... })` is called in U4 but **is not declared in this U4 source** as a function/const/let/var. Therefore the earlier v054 failed literal check should not be interpreted as a missing function or a harmless declaration-style variation: it is an **external dependency requiring explicit provenance and load-order resolution**. Loading the U4 source alone in a research harness is not sufficient evidence that head-frame sampling will work. Locate the declaration in the companion script(s), then load dependencies in documented order. This is not yet a user-only blocker.

## Next runnable gate
1. Locate the defining source and verify its blob SHA and runtime availability.
2. In isolated research-only harness, load real body/face HTML and master, call the actual loader, and sample two timestamps. Record raw face/hair triangle corners, engine coordinate space, source hashes and separate head frame transform; reject missing dependency.
3. Apply v052 validator and do not infer stable vertex IDs or 4x4 skull FK from a frame object.

## Evidence boundaries
Real U4 frames **0**; actual two-time sampling **not performed**; hair deformation, FK matrix, anatomical measurement and artwork match **unverified**. The source checks do not imply practical pass. OpenUSD UsdSkel reference: https://openusd.org/release/api/usd_skel_page_front.html (checked 2026-12-17), distinguishes joint-local, skeleton and world transforms; this does not measure U4 geometry.

Approved Mira dark-brown hair unchanged. No image generation. No changes to formal assets, renderer, game, editors, or library.
