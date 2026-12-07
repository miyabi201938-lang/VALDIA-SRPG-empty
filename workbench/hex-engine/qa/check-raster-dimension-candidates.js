"use strict";

const fs = require("node:fs");
const path = require("node:path");
const BASE = Object.freeze({ width: 513.4, height: 592.777 });
const SCALES = [2, 3, 4];
const EXPECTED = {
  2: { width: 1027, height: 1186 },
  3: { width: 1540, height: 1778 },
  4: { width: 2054, height: 2371 }
};

function roundPositive(value) {
  return Math.floor(value + 0.5);
}

function candidate(scale) {
  const width = roundPositive(BASE.width * scale);
  const height = roundPositive(BASE.height * scale);
  const targetRatio = BASE.width / BASE.height;
  const actualRatio = width / height;
  return {
    scale,
    width,
    height,
    pixels: width * height,
    actualRatio,
    relativeRatioErrorPercent: Math.abs(actualRatio / targetRatio - 1) * 100,
    effectiveScaleX: width / (BASE.width * scale),
    effectiveScaleY: height / (BASE.height * scale)
  };
}

const results = SCALES.map(candidate);
for (const item of results) {
  const expected = EXPECTED[item.scale];
  if (item.width !== expected.width || item.height !== expected.height) {
    throw new Error(`Unexpected rounded dimensions for ${item.scale}x`);
  }
}
const best = results.reduce((a, b) =>
  a.relativeRatioErrorPercent <= b.relativeRatioErrorPercent ? a : b
);
if (best.scale !== 3) throw new Error("Expected 3x to have the smallest ratio error among tested candidates");

const lines = [
  "# Pointy-top raster dimension candidate QA",
  "",
  "- Logical BASE: 513.4 × 592.777",
  `- Target aspect ratio: ${(BASE.width / BASE.height).toFixed(12)}`,
  "- Rounding rule: nearest integer independently for width and height.",
  "",
  "| Scale | PNG dimensions | Pixels | Relative aspect-ratio error | Effective X scale | Effective Y scale |",
  "|---:|---:|---:|---:|---:|---:|",
  ...results.map(x =>
    `| ${x.scale}x | ${x.width}×${x.height} | ${x.pixels.toLocaleString("en-US")} | ${x.relativeRatioErrorPercent.toFixed(8)}% | ${x.effectiveScaleX.toFixed(9)} | ${x.effectiveScaleY.toFixed(9)} |`
  ),
  "",
  `- Lowest ratio error among these candidates: ${best.scale}x (${best.width}×${best.height}).`,
  "- This is a mathematical candidate comparison only, not approval of a production raster scale.",
  "- Keep the logical BASE as the source of truth; generate art in logical coordinates and rasterize without independently stretching artwork.",
  "- Ground alpha policy, PNG file size for real art, editor validator changes, 5×5 image-composite seams, and mobile-device performance remain untested.",
  "- Existing 560×440 legacy PNGs must remain unchanged and must not be stretched/cropped into this geometry.",
  "- Official editor, game runtime, existing master PNGs, and shared library are not modified."
];
const report = lines.join("\n") + "\n";
fs.writeFileSync(path.join(__dirname, "raster-dimension-candidates.txt"), report, "utf8");
process.stdout.write(report);
