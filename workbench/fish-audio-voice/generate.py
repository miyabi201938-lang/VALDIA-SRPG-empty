"""作業中／未採用／公開機能から未接続。Fish Audio無料TTS試作。"""
import hashlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

URL = "https://api.fish.audio/v1/tts"
MODEL = "s3-pro-free"
MAX_BYTES = 5 * 1024 * 1024

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def synthesize(text, voice, key, out, opener=None):
    if not isinstance(text, str) or not text.strip() or len(text) > 300:
        raise ValueError("セリフは1〜300文字")
    if not re.fullmatch(r"[0-9a-fA-F]{32}", voice or ""):
        raise ValueError("利用許可のあるボイスの32桁モデルIDを指定")
    if not key or not key.strip():
        raise ValueError("FISH_API_KEY 未登録")
    payload = {"text": text.strip(), "reference_id": voice, "format": "mp3"}
    request = urllib.request.Request(URL, data=json.dumps(payload, ensure_ascii=False).encode(),
        headers={"Authorization": "Bearer " + key, "Content-Type": "application/json", "model": MODEL}, method="POST")
    client = opener or urllib.request.build_opener(NoRedirect())
    try:
        with client.open(request, timeout=60) as response:
            if response.status != 200 or response.headers.get_content_type() not in ("audio/mpeg", "audio/mp3", "application/octet-stream"):
                raise ValueError("音声応答ではないため停止")
            data = response.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as exc:
        raise ValueError(f"Fish Audio HTTP {exc.code}: 停止（再試行・有料切替なし）") from None
    if not 4 <= len(data) <= MAX_BYTES or not (data.startswith(b"ID3") or (data[0] == 255 and data[1] & 224 == 224)):
        raise ValueError("MP3形式またはサイズが不正")
    out = Path(out)
    out.mkdir(parents=True, exist_ok=False)
    (out / "preview.mp3").write_bytes(data)
    (out / "manifest.json").write_text(json.dumps({
        "schema": "valdia-voice-preview-v1", "status": "unapproved-preview",
        "provider": "fish-audio", "model": MODEL, "reference_id": voice,
        "text": payload["text"], "file": "preview.mp3",
        "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data)
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

if __name__ == "__main__":
    try:
        synthesize(os.environ.get("VOICE_TEXT", ""), os.environ.get("VOICE_ID", ""),
                   os.environ.get("FISH_API_KEY", ""), "voice-preview")
    except Exception:
        # 外部応答や秘密情報をログへ出さない。失敗時に再試行しない。
        print("音声生成停止：入力・APIキー・無料枠・応答を確認してください。自動再試行なし。", file=sys.stderr)
        sys.exit(1)
