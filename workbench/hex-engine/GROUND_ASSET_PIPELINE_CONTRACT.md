# Ground Asset Pipeline Contract — Regular Pointy-top Hexagon Editor

Status: specification under verification; not yet a production migration approval.
Updated: 2026-12-08

## 1. Source of truth

The live editor geometry in `tools/hex-map-editor/index.html` is authoritative for all new assets:

- Logical cell bounds: 513.4 × 592.777
- Vertices: (256.7,0), (513.4,148.194), (513.4,444.583), (256.7,592.777), (0,444.583), (0,148.194)
- Shape: regular-hexagon design (rounded BASE coordinates; maximum side-length spread about 0.0168 logical px and maximum interior-angle deviation about 0.004°)
- Orientation/layout: pointy-top, odd-row offset (odd-r)
- Pitch: X 513.4, Y 444.583, odd-row X offset 256.7
- Position: x = col × 513.4 + (row mod 2) × 256.7; y = row × 444.583

The logical geometry is the contract. Integer PNG dimensions are raster outputs, not a replacement for the logical geometry.

## 2. Legacy assets

The existing `plain-grass-day-master-no-tufts-560x440.png` and its library record are legacy flat-top assets:

- 560 × 440 px, RGB, fully opaque
- Old flat-top shape and old placement rules
- Existing upload validator accepts only 560 × 440 opaque PNGs
- The current editor draws a ground image into the pointy-top logical bounds with `preserveAspectRatio="none"`

This legacy asset must remain unchanged and must not be stretched, cropped, or silently reclassified as a current regular-hex master. It is retained for historical preservation and explicit compatibility testing only; visual compatibility in the current editor is not asserted.

## 3. New regular-hex raster candidates

All new regular-hex pointy-top artwork must be authored in the logical 513.4 × 592.777 coordinate system and rasterized with the same uniform scale in X and Y. Never use independent X/Y resizing to force an image into the cell.

Current integer candidates:

| Scale | PNG dimensions | Pixels per cell | Status |
|---:|---:|---:|---|
| 2× | 1027 × 1186 | 1,218,022 | candidate; lighter mobile option |
| 3× | 1540 × 1778 | 2,738,120 | candidate; lower integer-ratio error |
| 4× | 2054 × 2371 | 4,870,034 | candidate; not yet evaluated on devices |

The dimensions above are rounded from the exact logical bounds. Rounding error must be measured and documented. The existing workbench raster QA uses synthetic patterns only; it is not approval of artwork or a production scale.

No final raster scale is selected yet. Compare 2× and 3× with actual detailed art, file size, decoded memory, crispness at editor zoom levels, and iPhone Safari/PC performance before locking the standard. 4× remains a mathematical candidate only.

## 4. Ground image and editor registration contract

- Ground master: RGB opaque, unless a future explicit design decision changes this.
- The hex silhouette is supplied by the editor clip path, not baked into the PNG.
- No baked border, seam line, white edge, transparent corner, blur, feather, or post-generation geometric distortion.
- Registration must validate the new dimensions/scale and record logical geometry or scale metadata. It must not keep assuming 560 × 440 for new pointy-top assets.
- The legacy 560 × 440 record must continue to load during migration.
- Thumbnail aspect ratio, editor display bounds, image registration, IndexedDB records, JSON import/export, shared library index, and any stage data references must be audited together before a production change.
- Do not alter the official editor, existing PNG, library index, game runtime, or user maps as part of workbench specification/QA.

## 5. Required QA before production migration

For each actual ground master and each visual variant:

1. Single-cell inspection at native raster size.
2. 5×5 odd-row layout generated from the exact logical position formula.
3. 5×5 without outlines and with independent outline overlay; identical tile pixels and positions in both outputs.
4. All three edge pairings and all six directions inspected at 1× and enlarged views.
5. Shared-edge ownership, antialiasing, triple vertices, no gaps, no neighboring material bleed, and no double seams.
6. At least two actual ground materials adjacent; synthetic tint is diagnostic only and cannot replace real material QA.
7. Day/night variants retain identical composition and pixel registration.
8. PC browser and iPhone Safari checks for visual quality, loading, memory, zoom, and editing interaction.

A preview or synthetic fixture is not a pass for actual art. No new ground master is production-approved until the required QA and user visual confirmation are complete.

## 6. Safe implementation sequence

1. Keep the current editor and all masters untouched.
2. Finalize the pointy-top logical-to-raster contract and select 2× or 3× only after actual-art/device comparison.
3. Implement a versioned dual-format loader/validator in a test branch or isolated fixture; preserve legacy 560 × 440 imports.
4. Test import, save, reload, JSON export/import, shared library sync, thumbnails, and 5×5 rendering.
5. Verify no change to existing user maps and no loss of local/browser data.
6. Only after all tests and explicit approval, plan production editor integration and migration.

## 7. Known unresolved decisions

- Final 2× versus 3× production scale.
- Exact rasterization/resampling method for high-detail pixel art.
- New format metadata and backwards-compatible library schema.
- Whether old stage maps require coordinate conversion or only asset-loader compatibility.
- Actual artwork boundary continuity and device performance.

Until these decisions are closed, new pointy-top ground masters must not be registered into the current production library.
