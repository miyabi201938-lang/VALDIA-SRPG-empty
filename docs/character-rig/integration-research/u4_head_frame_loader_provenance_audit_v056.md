# U4 v056 — head-frame definition and browser load-order provenance (2026-12-17)

## Verified inputs (GitHub main)
- `unified-character-u4-v008.html`: blob `e417a411579c542c77be366e57927ddabe737a4a`.
- `unified-character-mesh-u4-v008.js`: blob `e7e4a6f520ab0726f8634da6a1012ea4f62d96ad`.
- `unified-head-frame-u1-v001.js`: blob `420acd3310cf1677e42ceca05e1e5d8ba9d9bab7`.
- v055 dependency audit and `MIRA_DESIGN_REFERENCE_LOCK_v001.md` reviewed.

## One completed research gate
Located the missing `createUnifiedHeadFrame` declaration in `unified-head-frame-u1-v001.js`. The actual U4 HTML includes **two ordered classic scripts**:
```html
<script src="unified-head-frame-u1-v001.js"></script>
<script src="unified-character-mesh-u4-v008.js"></script>
```
The first defines `function createUnifiedHeadFrame(...)`; the second calls it. This resolves the *static declaration provenance and intended load order* flagged in v055. An isolated harness must load the head-frame script first and preserve classic-script global scope; loading only the U4 mesh file is invalid.

Executed five explicit JavaScript source checks against the fetched head-frame original: declaration, world mapping, axes output, scale output, finite-value guard — **5/5 matched**. These are **static checks**, not execution of the U4 browser engine. The helper returns `scale,origin,axes,world,inverse,rest,neck,cameraPose,effectiveYaw`; it does **not** return an independently validated 4×4 skull FK matrix. The `neck` samples use `frames[id].apply(nodes[id].pivot)` and therefore depend on complete cervical/skull nodes.

## Evidence boundary and next gate
Actual U4 runtime frames: **0**; face/hair triangle extraction at two timestamps: **not run**; temporal vertex identity, dynamic hair, original artwork match, and anatomical dimensions: **unverified**. Provisional scale `bodyRadius/faceRadius` is engine configuration, not a human measurement. Next: run an isolated browser/JS harness with the verified script order, real body/face HTML and master JSON; capture two timestamped triangle sets and skull transforms, then apply v052 validator. Reject missing dependencies or coordinate-space metadata.

OpenUSD UsdSkel documentation (consulted 2026-12-17): https://openusd.org/release/api/usd_skel_page_front.html — reference for distinguishing joint-local, skeleton and world transforms, not evidence of U4 conformance.

No production files, game, editors, asset library or approved Mira dark-brown hair palette changed. No images generated. Practical integration acceptance: **NOT MET**.
