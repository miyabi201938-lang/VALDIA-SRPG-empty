#!/usr/bin/env python3
"""Automatically hash newly added/modified character images from the current push.

Requires full git history so the push base can be compared reliably.
"""
from __future__ import annotations
import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
AUDIT = ROOT / "assets" / "character-library" / "hash-audit.json"
IMAGE_RE = re.compile(r"^characters/.+\.(png|jpe?g|webp)$", re.IGNORECASE)
ZERO = "0" * 40

def fail(message: str) -> None:
    raise ValueError(message)

def changed_images() -> list[str]:
    event_path = os.environ.get("GITHUB_EVENT_PATH")
    if not event_path:
        fail("GITHUB_EVENT_PATH is missing")
    event = json.loads(Path(event_path).read_text(encoding="utf-8"))
    before, after = event.get("before"), event.get("after")
    if not after:
        fail("Push event does not contain an after commit")
    if before and before != ZERO:
        raw = subprocess.check_output(
            ["git", "diff", "--name-only", "--diff-filter=AM", before, after, "--", "characters/"],
            cwd=ROOT, text=True
        )
    else:
        raw = subprocess.check_output(
            ["git", "ls-tree", "-r", "--name-only", after, "--", "characters/"],
            cwd=ROOT, text=True
        )
    return sorted(p for p in raw.splitlines() if IMAGE_RE.match(p))

def main() -> int:
    audit = json.loads(AUDIT.read_text(encoding="utf-8"))
    if audit.get("schema") != "valdia-character-library-hash-audit" or audit.get("algorithm") != "SHA-256":
        fail("Unexpected character hash audit schema")
    assets = audit.setdefault("assets", [])
    by_path = {x.get("path"): x for x in assets}
    by_hash = {x.get("sha256"): x for x in assets}
    incoming = ROOT / "assets" / "character-library" / "incoming"
    manifest_by_path = {}
    if incoming.exists():
        for manifest_path in incoming.glob("*.json"):
            meta = json.loads(manifest_path.read_text(encoding="utf-8"))
            if isinstance(meta.get("path"), str):
                manifest_by_path[meta["path"]] = meta
    added = 0
    for rel in changed_images():
        path = ROOT / rel
        if not path.is_file():
            continue
        data = path.read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        old_path = by_path.get(rel)
        if old_path:
            if old_path.get("sha256") == digest and old_path.get("bytes") == len(data):
                print(f"Already verified: {rel}")
                continue
            fail(f"Existing path has different content: {rel}; nothing was overwritten")
        old_hash = by_hash.get(digest)
        if old_hash:
            fail(f"Duplicate image content already registered at {old_hash.get('path')}; nothing was changed")
        meta = manifest_by_path.get(rel, {})
        if meta and (meta.get("sha256") != digest or meta.get("bytes") != len(data)):
            fail(f"Manifest does not match image bytes: {rel}")
        asset_id = meta.get("id") or ("auto-" + digest[:16])
        assets.append({
            "id": asset_id,
            "path": rel,
            "hashStatus": "verified",
            "sha256": digest,
            "bytes": len(data),
            "registeredAt": datetime.now(timezone.utc).date().isoformat(),
            "registrationMethod": "automatic-push-audit"
        })
        by_path[rel] = assets[-1]
        by_hash[digest] = assets[-1]
        added += 1
        print(f"Automatically verified and registered: {rel}")
    if added:
        audit["status"] = "verified"
        audit["verifiedAt"] = datetime.now(timezone.utc).date().isoformat()
        AUDIT.write_text(json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Automatically audited character images: {added}")
    return 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
