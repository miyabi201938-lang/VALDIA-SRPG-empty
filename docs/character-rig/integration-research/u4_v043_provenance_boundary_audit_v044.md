# U4 v043 provenance boundary audit v044 — 2026-12-16

Scope: research-only; no formal assets, game, editor, storage, or approved Mira dark-brown hair changed. No image generation.

## Inputs inspected
- main: docs/character-rig/integration-research/u4_correspondence_digest_gate_v043.js and u4_correspondence_digest_audit_v043.json
- main: docs/character-rig/MIRA_DESIGN_REFERENCE_LOCK_v001.md and production record (latest read)
- Reference: https://openusd.org/release/api/_usd_skel__intro.html (transform spaces and skinning), https://openusd.org/release/api/usd_skel_page_front.html

## Executed check (Node.js v22.16.0)
A standalone local reproduction of the v043 fingerprint expression was executed with two synthetic triangle frames whose source property was manually set to 'U4'. Assertions confirmed the frames have identical digest and the claimed source tag remains 'U4' despite synthetic origin. 2 assertions passed; exit code 0. This is a test of the provenance boundary, **not direct execution of the saved v043 module**.

The v043 source itself explicitly notes that source labels do not constitute cryptographic provenance. Its return object hard-codes actualU4Verified:false. This is a correctly conservative limit, not an identified runtime defect.

## Interpretation and next concrete step
The topology digest can validate matching ordered IDs/indices, but cannot establish capture from real U4, temporal FK synchronization, hair deformation, or visual likeness. Actual U4 frames sampled: 0; anatomical measurements: 0; practical pass: false. Synthetic values are arbitrary internal units. Next: capture real U4 frame provenance (module/blob SHA, runtime, FK timestamp, face/hair mesh identifiers and vertex/index arrays), then run the saved v043 validator directly with an independently traceable capture manifest. Do not claim verified provenance merely because a JSON field reads source:'U4'.
