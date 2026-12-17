# U4 v064 — actual head-frame representation audit and sampling adapter (2026-12-17)

## Source review
Read main U1 head frame (blob 420acd3310cf1677e42ceca05e1e5d8ba9d9bab7), U4 HTML (e417a411579c542c77be366e57927ddabe737a4a), v063 gate (291f3ba27826c5a080d02d6378e860335beaae5a), v063 audit, v056 dependency audit, and Mira design reference lock. U1 constructs its head mapping from `frames.skull.apply` and `inverse`; its returned object has `world`, `axes`, `origin`, etc., **not** a 16-element `headToWorld` matrix. U4 calls U1 but does not emit `headToWorld`. Thus v063's column-major 16-element gate cannot directly validate existing U4 output. This is a data-shape mismatch, not evidence of a bad FK transform.

## Completed isolated step
Added `u4_frame_apply_matrix_adapter_v064.js` (research only), sampling `frame.apply` at origin and three basis points to construct a column-major matrix. A fourth sample checks affine consistency. This samples the actual frame API shape but **not an actual U4 frame instance**. GitHub source static checks: 7/7 matched (U1 apply/inverse, no matrix output, U4 invocation/no matrix output, v063 array and convention). Local Node.js direct execution of new adapter: `{"syntheticCasesPassed":6,"realU4Frames":0,"actualSkullFKVerified":false,"practicalPass":false}`. Cases: identity, translation, missing apply, NaN, nonlinear transform, malformed point. All inputs fabricated. Numerical affine tolerance 1e-7 is an engineering assumption, not anatomical measurement. The adapter is intentionally **not wired** into v063 or production.

## Next
Run a research-only isolated U4 harness loading U1 before U4, obtain actual `z.r.F.skull` from the real body engine, sample its apply(), then validate with v063 and collect two timestamped face/hair triangle sets using v060/v062. Compare source revision and transform spaces; distinguish declared provenance from independently observed capture. Actual U4 captures remain **0**, skull FK, moving hair, face correspondence, original artwork and anatomical dimensions unverified. Practical acceptance **NOT MET**.

## References
OpenUSD UsdSkel Introduction https://www.forum.openusd.org/release/api/_usd_skel__intro.html and Best Practices https://openusd.org/dev/api/_usd_skel__best_practices.html (consulted 2026-12-17). The reference distinguishes local/skeleton/world spaces and recommends orthonormal transforms; it does not validate U4.

No formal art, game, editors, shared asset library or approved Mira dark-brown hair color changed; no images generated.
