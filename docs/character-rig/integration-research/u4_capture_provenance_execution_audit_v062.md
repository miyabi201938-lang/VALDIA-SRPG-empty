# U4 v062 — capture provenance metadata gate (2026-12-17)

## Reviewed main evidence
- v061 execution audit, v060 guarded adapter, v057 topology gate, v059 vertex identity guard, v056 loader provenance, and MIRA_DESIGN_REFERENCE_LOCK_v001.md were read from GitHub main.
- Existing tests establish only synthetic structural checks (v061 6/6). Actual U4 snapshots remain 0.
- Approved Mira hair is dark brown; original 45-degree artwork hair sample colors are observational, not license to change production palette.

## Completed isolated engineering step
Added `u4_capture_provenance_gate_v062.js` exclusively in this research folder. This additional preflight gate checks two capture records for a declared U4 runtime origin, 40-hex source revision, nonempty distinct capture IDs, increasing finite times, explicit non-synthetic flag, finite 16-element head-to-world matrices, nonempty triangle arrays and same source revision. It rejects an ungrounded claim of anatomical measurement.

Executed local Node.js self-test against the source before GitHub upload: **9/9 synthetic assertions passed**; output `{"syntheticCasesPassed":9,"realU4Frames":0,"practicalPass":false}`. This verifies the metadata gate behavior only. The sourceRevision and matrices in tests are **fabricated**, not U4 measurements. The origin string is self-reported, **not cryptographic runtime attestation**; a passing metadata contract cannot certify real capture. The v062 gate is not wired into v060 and does not modify any production code.

## Evidence boundary and next step
No actual U4 face/hair frames or skull FK matrices captured; no persistent vertex identity, hair dynamics, original artwork overlay or human dimensions verified. **Practical acceptance NOT MET**. Next use a research-only browser harness loading U1 before U4 (as v056 documents), extract two actual runtime snapshots, record immutable source revision and transforms, then apply v062 followed by v060. Do not claim capture authenticity solely from self-declared metadata.

## Technical reference
OpenUSD official UsdSkel Introduction, https://www.forum.openusd.org/release/api/_usd_skel__intro.html (checked 2026-12-17), distinguishes joint-local, skeleton and world transforms; it does not validate this engine.

No formal artwork, game, editors, asset library or approved Mira hair colors changed. No images generated.
