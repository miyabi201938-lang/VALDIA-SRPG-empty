# Ground bleed / clipPath audit (isolated fixture)

Updated: 2026-12-08

## Scope

Read-only comparison of `workbench/hex-engine/fixtures/hex-map-editor-ground-v2-test.html` and `workbench/hex-engine/qa/test-svg-dom-renderer.js`. No production editor, game runtime, master PNG, library index, or user map is changed.

## Current fixture behavior

- Logical cell: 513.4 × 592.777; pointy-top regular hexagon.
- At render time, `groundBleed = min(4, max(0.5, 0.75 / max(0.01, zoom)))`.
- The ground image is placed at `(-groundBleed, -groundBleed)` and sized to `(BASE.w + 2*groundBleed, BASE.h + 2*groundBleed)`.
- The clip polygon is also expanded using `translate(-groundBleed, -groundBleed)` and scale factors `(BASE.w + 2*groundBleed)/BASE.w`, `(BASE.h + 2*groundBleed)/BASE.h`.
- `clipPathUnits` is omitted on per-tile clips, so SVG's default `userSpaceOnUse` applies. The board-wide clip explicitly sets `userSpaceOnUse`.
- The direct Chromium SVG QA repeats a single synthetic ground image across all 25 cells. It verifies center and shared-edge sample coverage, but does not test adjacent cells with different artwork.

## Risk identified

Expanding both the image and the clipping polygon means neighboring cells' clip regions can overlap around a shared edge. The expansion is 0.75 screen-pixel-equivalent per side at ordinary zoom (subject to the clamp), so the overlap is small but can be order-dependent when adjacent hexes use different ground masters. A same-image 5×5 test cannot reveal that case.

This is a risk to test, not a confirmed visible defect. Do not remove bleed or change the production renderer based only on this geometric observation.

## Next isolated QA

1. Render two or more adjacent cells with strongly contrasting synthetic ground colors.
2. Sample just inside both sides of each shared edge at multiple zoom values.
3. Compare the current expanded-clip method with a strict-hex clip while retaining image bleed.
4. Record whether the current method paints across a neighbor boundary and whether strict clipping introduces antialias gaps.
5. Only after the result is visible and repeatable, decide whether to adjust the isolated fixture. Production editor changes require a separate approval.

## Related work

- `qa/test-svg-dom-renderer.js`: direct SVG image + clipPath Chromium QA.
- `qa/generate-raster-scale-qa.js`: same synthetic logical source sampled at 2× and 3×, with PNG byte and decoded-memory measurements.
- `qa/test-overlay-asset-contract.js`: isolated metadata contract tests for transparent road/river overlays, six edge ports, layer/group separation, and centerline endpoints.

All sample art and dimensions remain diagnostic. No production raster scale or road/river material width is approved by these tests.
