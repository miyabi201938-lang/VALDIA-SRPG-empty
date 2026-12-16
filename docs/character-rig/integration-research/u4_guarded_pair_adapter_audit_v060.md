# U4 v060 — Research-only guarded two-frame adapter (2026-12-17)

## Read from main
- v057 original `u4_two_frame_topology_gate_v057.js`, blob `7b31b947088e8a8473d2a9c526f58190ec87e3f2` (exact path recovered from commit cb01e62).
- v059 `u4_vertex_identity_guard_v059.js`, blob `6266a79870cfff568df160c31ea6382f97cb8a82`.
- v058 counterexample, v056 head-frame loader audit and MIRA_DESIGN_REFERENCE_LOCK_v001.md.
- The repository also contains parallel production changes; no existing file was overwritten.

## Completed engineering step
Added `u4_guarded_pair_adapter_v060.js` in this research-only directory, connecting the v059 per-frame vertex integrity guard **before** the v057 two-frame topology/order gate. The adapter converts each v057 triangle's `vertexIds` and `v` arrays into the v059 guard's `id` and `position` shape, checks both frames, then delegates to v057. It preserves `persistentIdentityVerified=false`, `realRendererVerified=false`, `practicalPass=false`. Saved on main at commit `edaefef424401715237aae074970fee8a4db2876`, fetched back with blob `86789e8366b22524593d984eb8761d9b1282ac5f`. Four static source-contract checks matched (imports, guard ordering, synthetic test entry, conservative pass flag).

## Execution evidence
Direct Node execution of the GitHub-saved adapter **NOT COMPLETED**: isolated container DNS lookup for raw.githubusercontent.com failed (curl exit 6). Six synthetic assertions are included in the saved adapter but **not counted as passed**. Real U4 renderer frames=0; no real two-timestamp capture; no validated FK, dynamic hair, anatomy measurements or original artwork comparison. All synthetic coordinates are unitless engine examples, not human measurements. A matching vertex label does not establish stable vertex identity. Practical acceptance **NOT MET**.

## Next
Retrieve exact saved v057/v059/v060 bytes into an executable Node environment; run the six adapter assertions and check exit status. Then capture two actual U4 frames using verified head-frame script load order, record coordinate spaces, timestamp, mesh provenance and skull transforms; never promote synthetic results to production approval.

## Technical reference
OpenUSD official UsdSkel schema documentation https://openusd.org/release/api/_usd_skel__schemas.html (consulted 2026-12-17), which distinguishes ordered joint influences and transforms; not a U4 runtime validation.

No formal assets, game, editors, shared library, approved Mira dark-brown hair color or image generation changed.
