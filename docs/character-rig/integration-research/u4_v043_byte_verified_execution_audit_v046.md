# U4 v043 byte-verified direct execution audit v046 — 2026-12-16

Research-only scope. No production assets, game, editors, shared library, images, or approved Mira dark-brown hair changed.

## Source read from main
- `docs/character-rig/integration-research/u4_correspondence_digest_gate_v043.js`, GitHub blob SHA `6292ed1ddc3352c2ec0ce235eb7b023200d174a4`.
- `docs/character-rig/integration-research/u4_v043_node_reproduction_audit_v045.md`, which reported a byte mismatch.
- `docs/character-rig/MIRA_DESIGN_REFERENCE_LOCK_v001.md`, preserving original design and hair colors.
- Current main repository tree was enumerated to avoid overwriting parallel work.

## Executed and checked
The UTF-8 file returned by the GitHub connector was copied exactly, including final newline, to local `/tmp/valdia-research/u4_correspondence_digest_gate_v043.js`. Local `git hash-object` returned `6292ed1ddc3352c2ec0ce235eb7b023200d174a4`, **identical to the GitHub blob SHA**. Thus the prior v045 byte-mismatch gap is closed for this module.

Direct command: `node /tmp/valdia-research/u4_correspondence_digest_gate_v043.js`
Runtime: Node.js v22.16.0; exit code 0.
Observed stdout:
```json
{"syntheticTestsPassed":10,"actualU4Frames":0,"practicalPass":false}
```
The tests verify synthetic vertex-ID order, topology, monotonic timestamps and finite coordinates; they are not tests on real U4 frames.

## Remaining evidence gap
Actual U4 continuous face/hair vertices, skull FK at matching timestamps, source provenance and strand deformation remain **unmeasured**. The `source:'U4'` label is user-supplied data, not authenticated provenance. No practical pass. The coordinates are synthetic arbitrary units, not human anatomical measurements. No original-art image comparison occurred.

## Next decisive step
Acquire real U4 frame data directly from the executing renderer, record its source commit/entrypoint, skull FK, frame time, mesh topology and stable vertex IDs, then run this exact byte-verified gate on that captured evidence. Avoid further synthetic-only gates.

Reference: OpenUSD UsdSkel Introduction, https://openusd.org/release/api/_usd_skel__intro.html (accessed 2026-12-16), distinguishing joint-local, skeleton and world spaces and bind transforms.
