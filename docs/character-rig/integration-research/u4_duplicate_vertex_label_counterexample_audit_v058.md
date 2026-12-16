# U4 v058 — duplicate vertex ID counterexample (2026-12-17)

## Sources reviewed
GitHub main v057 validator (blob 7b31b947088e8a8473d2a9c526f58190ec87e3f2), v057 audit, v056 head-frame dependency audit and MIRA_DESIGN_REFERENCE_LOCK_v001.md. Main source checked afresh.

## Executed step
Ran a deterministic JavaScript source-contract check against the fetched v057 text: it joins each triangle's three vertex IDs and compares the resulting ordered strings between frames, but has no Set-based distinctness check. Constructed two synthetic frames with identical ['a','a','a'] vertex IDs in one triangle at times 0 and 1, matching head-local coordinate spaces and engine units. The duplicate labels pass the current label comparison even though the three triangle corners have different coordinates. Check result: counterexample confirmed. This is a source-based counterexample, NOT an execution of the saved v057 module or real U4 renderer. Node direct execution remains unverified due to container DNS failure.

## Correction gate
Add a per-triangle distinct-ID check; check shared-ID coordinate consistency within a frame, record mesh provenance, and never equate matching labels with physical vertex identity. Next run should execute exact saved code and collect two actual U4 frames.

## Evidence limits
Real U4 frames=0. Head FK, dynamic hair, anatomy, and approved artwork matching are unverified; practicalPass=false. Engine units are synthetic, not measurements. OpenUSD official UsdSkel transform spaces reference: https://openusd.org/release/api/usd_skel_page_front.html (checked 2026-12-17). No formal assets, game, editors, library, approved dark-brown palette or imagery modified.
