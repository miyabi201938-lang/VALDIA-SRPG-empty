# U4 v063 — rigid head transform integrity gate (2026-12-17)

## Main evidence reviewed
Read v062 capture provenance code and audit, v060 guarded pair adapter, HEAD_FRAME_CONTRACT_v001.md and MIRA_DESIGN_REFERENCE_LOCK_v001.md on main. The v062 gate only tests finite 16-element headToWorld matrices, allowing affine invalidity, scale, shear and reflections to pass its matrix check. v062 has 0 real U4 captures. Approved Mira hair remains dark brown.

## Engineering change and test
Added isolated research-only `u4_head_matrix_integrity_gate_v063.js` with explicit **column-major** affine rigid matrix convention, orthonormal basis check and positive determinant/handedness check, tolerance 1e-5 (engineering assumption, not anatomical measurement). It rejects non-finite, malformed, projective, scaled, sheared and reflected matrices. It returns `practicalPass:false` even on valid synthetic input.

Local Node.js direct execution before upload: `{"syntheticCasesPassed":9,"realU4Frames":0,"practicalPass":false}` (9/9). Input matrices were fabricated, not sampled from U4. No post-upload GitHub-version Node.js execution is claimed. This gate is not wired to production or v062; U4 matrix storage order must be verified before integration. The matrix check alone cannot establish real FK correctness, anatomical dimensions or renderer capture provenance.

## Remaining
Real U4 frames: **0**. Skull FK, face/hair correspondence, motion, artwork matching and real anatomy remain unverified. Practical acceptance **NOT MET**. Next: determine U4 actual matrix convention and capture real runtime head transforms at two times, then use v062/v063/v060 in a research-only harness. Do not conflate declared source metadata with attested provenance.

## Technical references
- OpenUSD UsdSkel Introduction https://www.forum.openusd.org/release/api/_usd_skel__intro.html (checked 2026-12-17): distinguishes joint-local, skeleton and world spaces and transform multiplication conventions.
- OpenUSD UsdSkel Best Practices https://www.forum.openusd.org/release/api/_usd_skel__best_practices.html (checked 2026-12-17): recommends clean orthonormal joint transforms for interoperability.
- Existing scalp/hair background references: NCBI https://www.ncbi.nlm.nih.gov/books/NBK551565/ and Disney hair pipeline https://media.disneyanimation.com/uploads/production/publication_asset/121/asset/hairPipeline.pdf; not used to invent dimensions.

No formal artwork, game, editors, asset library or Mira approved hair color changed. No images generated.
