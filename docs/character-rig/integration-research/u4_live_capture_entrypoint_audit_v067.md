# U4 v067 — live capture entrypoint readiness audit (2026-12-17)

## Source identity and actual execution
Read current main integration plan, Mira approved design lock, v066 audit and research code, U4 v008 HTML, U4 v008 mesh module, and v047 capture bundle builder through the connected GitHub repository. Source blob SHAs: HTML e417a411579c542c77be366e57927ddabe737a4a; mesh e7e4a6f520ab0726f8634da6a1012ea4f62d96ad; bundle 66fee4cf1f7b4e5ef9b69d7ad98d9de4e1caf812.

Ran nine source-text assertions against the **actual retrieved contents** in a JavaScript V8 execution context: pose acquisition, head frame, dynamic hair sampling, body rendering, portrait rendering, raster delivery, absence of a bundle hook in HTML, geometry requirements in bundle, and polygon-related implementation in mesh: **9/9 true**. This is a reproducible static inspection, not live U4 execution, not Node execution of the saved module, and not a mesh capture. No synthetic geometry is reported as actual.

## Exact remaining connection
The HTML draw() obtains `z=body.pose(t,mode)`, constructs `A=createUnifiedHeadFrame({frames:z.r.F,...})`, samples dynamic hair via `createSharedTailTrack(...).at(t)`, and calls `renderUnifiedBody` and `renderUnifiedPortrait`. It then sends only RGBA to canvas. The v047 `buildCaptureBundle(meta,samples)` requires at least two timed samples with explicit vertex/triangle geometry and renderer revision. It is **not called by HTML**. Therefore the next useful engineering step is a research-only isolated loader that taps the actual pre-raster polygon assembly and captures two distinct times with stable IDs; no extra synthetic gate should substitute for this.

A direct git network fetch from the local Node/container runtime failed with DNS resolution of github.com (2026-12-17). The connected GitHub reader succeeded, so this is an execution-environment network limitation, not evidence of inaccessible repository or an action the user must take. Actual renderer launch and pre-raster vertex extraction remain unverified. Do not claim U4 frames were captured.

## Evidence classification
- Observed: 9/9 static assertions on repository contents; GitHub blob identities; draw() wiring; missing bundle invocation.
- Engineering assumptions: prospective vertex ID scheme and coordinate conventions; not implemented or accepted.
- Real U4 mesh frames: **0**. Skull FK validation, time-varying hair mesh, anatomical measurement, original-art match, and practical acceptance: **unverified / false**.
- Reference checked 2026-12-17: OpenUSD official UsdSkel introduction https://www.forum.openusd.org/release/api/_usd_skel__intro.html and best practices https://openusd.org/dev/api/_usd_skel__best_practices.html . Joint-local, skeleton, and world coordinates must not be conflated; orthonormality is recommended for interchange, not proof of anatomical accuracy.

No changes to production assets, game, editor, shared asset store, or approved Mira dark-brown hair. No image generation. No user-only blocker confirmed. Next: real two-time U4 capture and byte-verified execution.
