#!/usr/bin/env python3
"""Validate and losslessly optimize incoming hex-master PNGs, then rebuild library-index.json.

Input layout:
  maps/terrain/masters/incoming/ground/<file>.png + <file>.json
  maps/terrain/masters/incoming/objects/<file>.png + <file>.json
  maps/terrain/masters/incoming/decals/<file>.png + <file>.json

Metadata JSON required fields: id, name, type, size, kind, color.
The original files in incoming/ are never modified or deleted.
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3] / "maps" / "terrain" / "masters"
INDEX = ROOT / "library-index.json"
INCOMING = ROOT / "incoming"
ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{1,79}$")
COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
REQUIRED = ("id", "name", "type", "size", "kind", "color")


def fail(message: str) -> None:
    raise ValueError(message)


def load_index() -> dict:
    data = json.loads(INDEX.read_text(encoding="utf-8"))
    if data.get("format") != "valdia-hex-tile-library":
        fail("Unexpected library index format")
    if data.get("version") != 3 or data.get("imageStorage") != "external-png":
        fail("Expected library-index version 3 with external-png storage")
    if not isinstance(data.get("tiles"), list):
        fail("library-index.json must contain a tiles array")
    if not isinstance(data.get("archivedTiles", []), list):
        fail("Archived library list is invalid")
    ids = [item.get("id") for item in data["tiles"] + data.get("archivedTiles", [])]
    if len(ids) != len(set(ids)):
        fail("Existing library index contains duplicate IDs")
    purged = data.get("purgedIds", [])
    if not isinstance(purged, list) or any(not isinstance(v, str) or not v or v in ids for v in purged) or len(purged) != len(set(purged)):
        fail("Invalid purged master IDs")
    # Bridge pairs are registered atomically through the editor, not incoming sidecars.
    for tile in data["tiles"] + data.get("archivedTiles", []):
        if "destruction" not in tile:
            continue
        d = tile["destruction"]
        if (not isinstance(d, dict) or d.get("kind") != "bridge" or d.get("repairable") is not True
                or tile.get("kind") != "object" or tile.get("type") != "bridge"
                or tile.get("animation") or tile.get("compositeParts") or tile.get("lightSource")):
            fail(f"{tile.get('id')}: invalid destroyed bridge metadata")
        paths = [tile.get("image"), d.get("image")]
        if paths[0] == paths[1] or any(not isinstance(p, str) or not re.fullmatch(r"objects/[a-z0-9-]+\.png", p) for p in paths):
            fail(f"{tile.get('id')}: invalid destroyed bridge image paths")
        sizes = [read_png(ROOT / p, "object").size for p in paths]
        if sizes[0] != sizes[1] or sizes[0] != (tile.get("width"), tile.get("height")):
            fail(f"{tile.get('id')}: destroyed bridge dimensions mismatch")
    return data


def validate_metadata(meta: dict, expected_kind: str, source: Path) -> None:
    if "destruction" in meta:
        fail(f"{source}: use editor shared registration for destroyed bridge pairs")
    missing = [key for key in REQUIRED if key not in meta]
    if missing:
        fail(f"{source}: missing metadata fields: {', '.join(missing)}")
    if not isinstance(meta["id"], str) or not ID_RE.fullmatch(meta["id"]):
        fail(f"{source}: id must match {ID_RE.pattern}")
    for key in ("name", "type", "size"):
        if not isinstance(meta[key], str) or not meta[key].strip():
            fail(f"{source}: {key} must be a non-empty string")
    if meta["kind"] != expected_kind:
        fail(f"{source}: kind must be '{expected_kind}'")
    if not isinstance(meta["color"], str) or not COLOR_RE.fullmatch(meta["color"]):
        fail(f"{source}: color must be a six-digit hex color such as #66765e")
    if "terrainEffectId" in meta and meta["terrainEffectId"] is not None:
        rules_path = Path(__file__).resolve().parents[1] / "terrain-draft.json"
        definitions = json.loads(rules_path.read_text(encoding="utf-8"))["definitions"]
        if not isinstance(meta["terrainEffectId"], str) or meta["terrainEffectId"] not in definitions:
            fail(f"{source}: unknown shared terrainEffectId")
    if "addedAt" in meta and (not isinstance(meta["addedAt"], str) or not meta["addedAt"].strip()):
        fail(f"{source}: addedAt must be a non-empty ISO date string")


def read_png(path: Path, kind: str) -> Image.Image:
    try:
        image = Image.open(path)
        if image.format != "PNG":
            fail(f"{path}: file is not PNG")
        image.load()
    except Exception as exc:
        fail(f"{path}: cannot decode PNG ({exc})")
    if image.width * image.height > 100_000_000:
        fail(f"{path}: image exceeds 100 megapixels")
    if kind == "ground":
        if image.size != (560, 440):
            fail(f"{path}: ground image must be exactly 560x440 (got {image.width}x{image.height})")
        if image.mode != "RGB":
            fail(f"{path}: ground image must be RGB with no alpha channel (got {image.mode})")
    elif image.mode not in ("RGB", "RGBA"):
        fail(f"{path}: object/decal image must be RGB or RGBA (got {image.mode})")
    return image


def encode_lossless(image: Image.Image, original: bytes) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True, compress_level=9)
    candidate = buffer.getvalue()
    return candidate if len(candidate) < len(original) else original


def same_pixels(a: Image.Image, b: Image.Image) -> bool:
    return a.mode == b.mode and a.size == b.size and a.tobytes() == b.tobytes()


def pixel_fingerprint(image: Image.Image) -> str:
    """Stable identity for exact decoded pixels, independent of PNG compression."""
    digest = hashlib.sha256()
    digest.update(image.mode.encode("ascii"))
    digest.update(b"\\0")
    digest.update(f"{image.width}x{image.height}".encode("ascii"))
    digest.update(b"\\0")
    digest.update(image.tobytes())
    return digest.hexdigest()


def main() -> int:
    index = load_index()
    by_id = {tile["id"]: tile for tile in index["tiles"]}
    archived_ids = {tile["id"] for tile in index.get("archivedTiles", [])}
    purged_ids = set(index.get("purgedIds", []))
    seen_ids: set[str] = set()
    # Detect identical decoded artwork even when PNG compression or filenames differ.
    known_pixels: dict[str, str] = {}
    for existing in index["tiles"]:
        existing_path = ROOT / existing.get("image", "")
        if existing.get("connection"):
            # Connection engine masters may be SVG composites, not incoming PNGs.
            continue
        if not existing_path.is_file():
            continue
        existing_kind = existing.get("kind", "object")
        existing_image = read_png(existing_path, existing_kind)
        known_pixels[pixel_fingerprint(existing_image)] = existing["id"]
    report = []
    additions = []
    pending_outputs = []
    index_changed = False

    for folder, kind in (("ground", "ground"), ("decals", "decal"), ("objects", "object")):
        intake = INCOMING / folder
        if not intake.exists():
            continue
        for sidecar in sorted(intake.glob("*.json")):
            if not sidecar.with_suffix(".png").is_file():
                fail(f"{sidecar}: metadata has no matching PNG")
        for source in sorted(intake.glob("*.png")):
            sidecar = source.with_suffix(".json")
            if not sidecar.is_file():
                fail(f"{source}: matching metadata sidecar is required")
            meta = json.loads(sidecar.read_text(encoding="utf-8"))
            validate_metadata(meta, kind, sidecar)
            tile_id = meta["id"]
            if tile_id in seen_ids:
                fail(f"Duplicate incoming ID: {tile_id}")
            seen_ids.add(tile_id)
            if tile_id in purged_ids:
                report.append((tile_id, source.stat().st_size, 0, "purged; skipped"))
                continue
            if tile_id in archived_ids:
                report.append((tile_id, source.stat().st_size, 0, "archived; skipped"))
                continue

            original_image = read_png(source, kind)
            fingerprint = pixel_fingerprint(original_image)
            duplicate_id = known_pixels.get(fingerprint)
            if duplicate_id and duplicate_id != tile_id:
                fail(
                    f"{tile_id}: image pixels are identical to existing master "
                    f"'{duplicate_id}'; reuse that ID instead of registering a duplicate"
                )
            original_bytes = source.read_bytes()
            optimized_bytes = encode_lossless(original_image, original_bytes)
            output_dir = ROOT / folder
            output_dir.mkdir(parents=True, exist_ok=True)
            output_path = output_dir / f"{tile_id}.png"
            relative_image = f"{folder}/{tile_id}.png"

            existing = by_id.get(tile_id)
            if existing:
                if existing.get("image") != relative_image or not output_path.is_file():
                    fail(f"{tile_id}: ID already exists in index with a different image path")
                existing_image = read_png(output_path, kind)
                if not same_pixels(original_image, existing_image):
                    fail(f"{tile_id}: ID already exists with different image pixels; use a new ID")
                optional_light_fields = {
                    "lightSource": meta.get("lightSource") is True,
                    "glowColor": meta.get("glowColor", "#ff9a3c"),
                    "glowRadius": meta.get("glowRadius", 1.35),
                    "glowIntensity": meta.get("glowIntensity", 0.72),
                }
                if optional_light_fields["lightSource"]:
                    if meta.get("lightEffect") == "firefly":
                        optional_light_fields["lightEffect"] = "firefly"
                        if type(meta.get("fireflyCount")) is int:
                            optional_light_fields["fireflyCount"] = max(1, min(3, meta["fireflyCount"]))
                            size = meta.get("fireflyDotSize", 24)
                            optional_light_fields["fireflyDotSize"] = max(12, min(48, size)) if type(size) is int else 24
                    for field, value in optional_light_fields.items():
                        if existing.get(field) != value:
                            existing[field] = value
                            index_changed = True
                report.append((tile_id, len(original_bytes), output_path.stat().st_size, "already registered"))
                known_pixels[fingerprint] = tile_id
                continue

            if output_path.exists():
                existing_image = read_png(output_path, kind)
                if not same_pixels(original_image, existing_image):
                    fail(f"{output_path}: destination exists with different pixels")
                fail(f"{output_path}: image exists but index entry is missing; inspect manually")

            optimized_image = Image.open(io.BytesIO(optimized_bytes))
            optimized_image.load()
            if not same_pixels(original_image, optimized_image):
                fail(f"{tile_id}: lossless optimization changed image pixels")
            pending_outputs.append((output_path, optimized_bytes))

            entry = {
                "id": tile_id,
                "name": meta["name"],
                "type": meta["type"],
                "size": meta["size"],
                "kind": kind,
                "width": original_image.width,
                "height": original_image.height,
                "sourceName": source.name,
                "addedAt": meta.get("addedAt") or datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
                "color": meta["color"],
                "image": relative_image,
            }
            # Only apply incoming terrain metadata to new entries. Never overwrite edited shared values.
            if "terrainEffectId" in meta:
                entry["terrainEffectId"] = meta["terrainEffectId"]
            # Optional rendering behavior is metadata, not baked into the PNG.
            if meta.get("lightSource") is True:
                entry["lightSource"] = True
                entry["glowColor"] = meta.get("glowColor", "#ff9a3c")
                entry["glowRadius"] = meta.get("glowRadius", 1.35)
                entry["glowIntensity"] = meta.get("glowIntensity", 0.72)
                if meta.get("lightEffect") == "firefly":
                    entry["lightEffect"] = "firefly"
                    if type(meta.get("fireflyCount")) is int:
                        entry["fireflyCount"] = max(1, min(3, meta["fireflyCount"]))
                        size = meta.get("fireflyDotSize", 24)
                        entry["fireflyDotSize"] = max(12, min(48, size)) if type(size) is int else 24
            additions.append(entry)
            known_pixels[fingerprint] = tile_id
            before = len(original_bytes)
            after = len(optimized_bytes)
            saved = max(0, before - after)
            pct = (saved / before * 100) if before else 0
            report.append((tile_id, before, after, f"added; saved {saved} bytes ({pct:.1f}%)"))

    written_outputs = []
    try:
        for output_path, output_bytes in pending_outputs:
            output_path.parent.mkdir(parents=True, exist_ok=True)
            output_path.write_bytes(output_bytes)
            written_outputs.append(output_path)

        if additions:
            index["tiles"].extend(additions)
            index_changed = True
        if index_changed:
            temporary_index = INDEX.with_suffix(".json.tmp")
            temporary_index.write_text(
                json.dumps(index, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8"
            )
            temporary_index.replace(INDEX)
    except Exception:
        for output_path in written_outputs:
            output_path.unlink(missing_ok=True)
        raise

    lines = [
        "## Hex master PNG pipeline",
        "",
        f"- New masters registered: **{len(additions)}**",
        "- Originals in incoming/ were retained.",
        "- PNG pixel data was checked for exact equality after optimization.",
        "",
        "| ID | Before | Published | Result |",
        "|---|---:|---:|---|",
    ]
    for tile_id, before, after, result in report:
        lines.append(f"| {tile_id} | {before:,} B | {after:,} B | {result} |")
    if not report:
        lines.append("| — | — | — | No incoming PNGs found |")
    summary = "\n".join(lines) + "\n"
    print(summary)
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write(summary)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
