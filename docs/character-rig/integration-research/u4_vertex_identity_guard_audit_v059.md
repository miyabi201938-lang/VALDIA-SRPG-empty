# U4 v059 — Vertex label integrity guard (2026-12-17)

## Inputs
Read current main v058 counterexample audit and MIRA_DESIGN_REFERENCE_LOCK_v001.md. The v057 validator exact path was not located, so no claim is made that v057 was patched or executed. v058 identified a duplicate triangle-corner label acceptance flaw. Approved Mira dark-brown hair and all formal files remain untouched.

## Executed research step
Added isolated `u4_vertex_identity_guard_v059.js`. Node.js direct local execution: **PASS 6 synthetic assertions**, exit 0. Tests: valid shared corner; duplicate IDs within triangle; conflicting coordinates for shared ID; NaN coordinate; invalid triangle arity; empty mesh. Code fetched back from main and text matched. The tested local source and saved GitHub source were authored identically, but the saved GitHub blob was not independently executed.

## Scope and limitations
Structural integrity only; IDs are not proof of physical identity across frames. No comparison of two real U4 frames. No actual U4 rendering, head FK, skinning, dynamic hair, measured anatomy, or original art comparison. Real U4 frames=0; practicalPass=false. Coordinates in tests are synthetic unitless examples, not measured anatomy or calibrated game dimensions. Does not enforce geometric winding, area, or inter-frame topology; those are later gates.

## References
OpenUSD official UsdSkel introduction and transform spaces: https://openusd.org/release/api/usd_skel_page_front.html (consulted 2026-12-17). Joint hierarchy and vertex identity must not be inferred from triangle labels alone.

## Next step
Locate exact v057 module and integrate this guard into the research-only two-time capture path, then capture two real U4 meshes and validate their provenance, topology, coordinate spaces and motion. Do not promote a synthetic pass to a production acceptance.
