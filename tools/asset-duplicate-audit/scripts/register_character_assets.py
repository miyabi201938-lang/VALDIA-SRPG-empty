#!/usr/bin/env python3
"""Validate staged character images and append measured SHA-256 entries to the audit."""
from __future__ import annotations
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
INCOMING = ROOT / "assets" / "character-library" / "incoming"
AUDIT = ROOT / "assets" / "character-library" / "hash-audit.json"
ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{1,99}$")
ALLOWED = {".png", ".jpg", ".jpeg", ".webp"}

def fail(message: str) -> None:
    raise ValueError(message)

def main() -> int:
    audit = json.loads(AUDIT.read_text(encoding="utf-8"))
    if audit.get("schema") != "valdia-character-library-hash-audit" or audit.get("algorithm") != "SHA-256":
        fail("Unexpected character hash audit schema")
    assets = audit.setdefault("assets", [])
    by_id = {x.get("id"): x for x in assets}
    by_path = {x.get("path"): x for x in assets}
    by_hash = {x.get("sha256"): x for x in assets}
    manifests = sorted(INCOMING.glob("*.json")) if INCOMING.exists() else []
    added = 0
    for manifest_path in manifests:
        meta = json.loads(manifest_path.read_text(encoding="utf-8"))
        asset_id, rel = meta.get("id"), meta.get("path")
        if not isinstance(asset_id, str) or not ID_RE.fullmatch(asset_id):
            fail(f"{manifest_path}: invalid id")
        if not isinstance(rel, str) or not rel.startswith("characters/") or ".." in Path(rel).parts:
            fail(f"{manifest_path}: path must be inside characters/")
        image_path = ROOT / rel
        if image_path.suffix.lower() not in ALLOWED or not image_path.is_file():
            fail(f"{manifest_path}: image missing or unsupported: {rel}")
        data = image_path.read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        if meta.get("sha256") != digest or meta.get("bytes") != len(data):
            fail(f"{manifest_path}: SHA-256 or file size mismatch for {rel}")
        if asset_id in by_id or rel in by_path:
            old = by_id.get(asset_id) or by_path.get(rel)
            if old and old.get("id") == asset_id and old.get("path") == rel and old.get("sha256") == digest and old.get("bytes") == len(data):
                print(f"Already registered: {rel}")
                continue
            fail(f"ID or path collision; nothing was overwritten: {rel}")
        if digest in by_hash:
            old = by_hash[digest]
            fail(f"Duplicate image content already registered at {old.get('path')}; nothing was changed")
        assets.append({
            "id": asset_id,
            "path": rel,
            "hashStatus": "verified",
            "sha256": digest,
            "bytes": len(data)
        })
        by_id[asset_id] = assets[-1]
        by_path[rel] = assets[-1]
        by_hash[digest] = assets[-1]
        added += 1
        print(f"Registered: {rel} ({len(data)} bytes)")
    if added:
        audit["status"] = "verified"
        audit["verifiedAt"] = datetime.now(timezone.utc).date().isoformat()
        AUDIT.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"New character assets registered: {added}")
    return 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
