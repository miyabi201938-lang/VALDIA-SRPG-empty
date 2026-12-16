# U4 v043 Node reproduction audit v045 — 2026-12-16

Scope: research only. No formal assets, game, editor, shared storage, approved Mira hair color, or images changed.

## Read from main
- CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md (U4 v008 and completion/parallel-work contract)
- MIRA_DESIGN_REFERENCE_LOCK_v001.md (approved dark-brown hair and original-art constraints)
- MIRA_FIELD_PRODUCTION_v001.md (parallel production record)
- integration-research/u4_real_frame_anchor_sampling_v035.js
- integration-research/u4_correspondence_digest_gate_v043.js
- integration-research/u4_v043_provenance_boundary_audit_v044.md

## Executed
A manually transcribed **local reproduction** of v043 was run with Node.js v22.16.0, exit 0:
```json
{"syntheticTestsPassed":10,"actualU4Frames":0,"practicalPass":false}
```
The 10 synthetic assertions cover stationary and moved vertices, ID changes/duplication, triangle winding and index validity, nonfinite coordinates, nonmonotonic timestamps, mesh ID change, and false source label. The reproduction was **not byte-identical** to the GitHub blob (local git hash-object ef5569cae2ca1c8f5a3f88a3ec3140706db47d12; main v043 blob 6292ed1ddc3352c2ec0ce235eb7b023200d174a4), so this is **not a direct saved-source execution**. Direct raw GitHub download failed with DNS resolution error for raw.githubusercontent.com. No direct U4 source capture or dynamic hair frames were executed.

## Interpretation
The synthetic test passing is a software-contract check only. Neither source:'U4' nor a topology hash authenticates mesh provenance; real U4 frame IDs, triangle arrays, FK timestamps, dynamic strand motion and art comparison remain unverified. The synthetic coordinates are arbitrary units, not anatomical measurements. Practical acceptance: false.

## Next decisive step
Run the **byte-verified GitHub v043 module** directly against a real U4 continuous-frame capture, preserving module SHA, FK timestamp, vertex IDs, topology, and skull-local coordinates in the same manifest. Do not add more synthetic gates without closing this evidence gap.

Reference: OpenUSD UsdSkel transforms and skinning https://openusd.org/release/api/_usd_skel__intro.html (consulted 2026-12-16).
