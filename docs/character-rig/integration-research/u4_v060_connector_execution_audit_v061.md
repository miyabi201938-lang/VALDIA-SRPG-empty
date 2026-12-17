# U4 v061 — GitHub-saved guarded adapter execution audit (2026-12-17)

## Main inputs verified
- v057 topology gate blob: `7b31b947088e8a8473d2a9c526f58190ec87e3f2`.
- v059 vertex guard blob: `6266a79870cfff568df160c31ea6382f97cb8a82`.
- v060 adapter blob: `86789e8366b22524593d984eb8761d9b1282ac5f`.
- MIRA_DESIGN_REFERENCE_LOCK_v001.md inspected; approved dark brown remains unchanged.

## Executed step
Fetched the three exact GitHub main file contents via the authenticated GitHub connector. Executed their source in a JavaScript V8 isolate using a CommonJS-compatible module/require shim, in dependency order v059, v057, v060. Called the actual exported v060 `validateGuardedPair` with the six synthetic inputs corresponding to its embedded assertions (one accepted structural-only pair and five rejection cases: duplicate triangle-corner ID, conflicting shared vertex coordinates, coordinate-space mismatch, triangle-order mismatch, and equal timestamps).

**Observed result: 6/6 synthetic assertions passed; no exceptions escaped the test driver.** This is execution of the fetched source, but **not** execution of the saved file under Node.js and **not** a U4 renderer integration test. The Node container could not resolve raw.githubusercontent.com (curl exit 6); the connector-mediated V8 execution avoided that transport issue. The test driver's assertions are independent of the module's `require.main` entry point. All sample coordinates and times are synthetic engine values, not anatomy measurements.

## Acceptance status
- Real U4 frames captured: **0**.
- Persistent vertex identity, actual two-time topology, FK/head frame, moving hair, original artwork comparison and measured anatomy: **NOT VERIFIED**.
- Practical pass: **false**. Matching vertex labels do not prove persistent identity.
- No change to formal assets, game, editors, shared storage, or Mira's approved hair color. No image generation.

## Next engineering step
Use a research-only runtime harness with the verified U1 head-frame loader before U4 to capture two actual mesh snapshots, provenance and coordinate transforms; then apply the already-tested v060 adapter. Do not promote synthetic passes to practical approval.

## Technical reference
OpenUSD official UsdSkel Introduction, https://www.forum.openusd.org/release/api/_usd_skel__intro.html (checked 2026-12-17): joint-local, skeleton and world spaces differ; the documented transforms provide conceptual reference, not U4 validation.
