# U4 v066 — off-axis affine probe gate (2026-12-17)

## Inputs and scope
Read main integration plan, character completion workflow, Mira original design lock, field production record, and research v063/v064/v065 code and audit. Prior v064 uses origin, three unit axes, and one midpoint; v065 integrates its matrix with the rigid transform gate. Both are synthetic-only. Approved dark-brown hair remains locked.

## Engineering change
Added research-only `u4_affine_multiprobe_gate_v066.cjs`. Six additional independent off-axis and negative-axis probes compare the original apply() result with the affine transform reconstructed by v064; v063 still validates rigid handedness. This detects nonlinear transforms constructed to agree with v064's original four basis samples and one midpoint. Probe positions and tolerances are engineering test choices, not human measurements. Finite sampling cannot prove global affinity.

## Execution evidence
Node.js v22.16.0 executed the v066 runner locally with local source copies of v063/v064 inspected via GitHub connector. Observed output: `{"syntheticCasesPassed":5,"realU4Frames":0,"actualSkullFKVerified":false,"faceHairMeshesCaptured":0,"practicalPass":false}`. Cases: identity; rigid 90-degree rotation + translation; two off-axis nonlinear mappings rejected; scale rejected. Direct raw.githubusercontent.com retrieval failed DNS resolution (curl exit 6). The local dependency copies were not independently byte-compared to GitHub blobs; GitHub-stored v066 itself has not been directly executed. The GitHub file was created only in the research directory; no formal code was changed.

## Reference and interpretation
OpenUSD official UsdSkel introduction https://www.forum.openusd.org/release/api/_usd_skel__intro.html and best practices https://openusd.org/dev/api/_usd_skel__best_practices.html (checked 2026-12-17): joint-local, skeleton, world and bind spaces differ; orthonormal transforms are recommended for interchange, not mandated universally. This gate is deliberately stricter for the sampled U4 head frame and does not establish physical anatomy or hair accuracy.

## Acceptance / next
Practical pass **false**. Real U4 frames **0**; actual skull FK, two-time face/hair mesh acquisition, dynamic hair and original-art visual match **unverified**. Next prioritize isolated actual U1/U4 runtime capture of two frames with source revision and coordinate-space provenance; do not continue adding synthetic gates without that evidence. Handoff to Mira art team: no new verified real geometry. No images generated; no production art, game, editor, shared asset library or approved hair color changed.
