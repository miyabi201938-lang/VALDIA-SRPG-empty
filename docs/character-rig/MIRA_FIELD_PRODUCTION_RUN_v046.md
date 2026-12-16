# MIRA FIELD PRODUCTION RUN v046 — 2026-12-17 01:30 JST

## Reviewed
main: MIRA_FIELD_PRODUCTION_v001.md (tail), MIRA_DESIGN_REFERENCE_LOCK_v001.md, MIRA_STATIC_MASTER_APPROVAL_GATE.md, CHARACTER_ART_ENGINE_INTEGRATION_PLAN.md, v040 real-FK runner, v045 smoke test. No edits to shared engine.

## Actual production change
Created [mira-field-cloth-underarmor-separator-v046.cjs](mira-field-cloth-underarmor-separator-v046.cjs) in production-only scope. It separates visible cloth pixels using source RGBA + explicit cloth/armor masks, preserves original RGB and alpha, and emits an occluded-region mask to direct later hand-painted hidden cloth. It **does not synthesize** under-armor hidden pixels. It refuses unverified source input and reports artApproved=false. Includes Node synthetic 3-pixel self-test, **not executed** this run.

## Limits / gates
Original v041 PNG (SHA256 790ce7807866ae7c1ad7f8d533f9a17f65fe52bec513afd16a312808677eba36) and v004 trousers pixels are not accessible as verified bytes in this run. Thus no real mask, actual cloth painting, PNG export, visual approval, or real FK four-pose PASS. Existing v045 and v040 Node runs remain unverified. Local git network DNS failed; GitHub connector write succeeded.

v041 provisional design, v004 partially approved trousers, v005 knee pad unapproved. No changes to approved originals, official assets, game, asset vault, or independent shared-engine research. No animation.

## Next
Run v046 Node self-test and v040/v045 real Node tests when repository files can be materialized. Acquire original PNG bytes and verify SHA before drawing masks and hidden cloth; then provide real transparent PNG, checkerboard and reduced-size comparisons. Do not promote synthetic masks or test data to art approval.
