"""ネット接続を使わない安全性テスト。"""
import json
import tempfile
import unittest
from pathlib import Path
from email.message import Message
from urllib.error import HTTPError
from unittest.mock import Mock
from generate import synthesize, NoRedirect, URL, MODEL, diagnostic, PreviewHTTPError

VOICE = "a" * 32
class Response:
    status = 200
    def __init__(self, data=b"ID3fake-test-only", mime="audio/mpeg"):
        self.data = data
        self.headers = Message()
        self.headers["Content-Type"] = mime
    def __enter__(self): return self
    def __exit__(self, *args): pass
    def read(self, maximum): return self.data[:maximum]

class TestVoice(unittest.TestCase):
    def test_free_only_and_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)/"result"
            opener = Mock()
            opener.open.return_value = Response()
            synthesize("そこだ。逃がさない。", VOICE, "fake-secret", out, opener)
            req = opener.open.call_args.args[0]
            self.assertEqual(req.full_url, URL)
            self.assertEqual(req.get_header("Model"), MODEL)
            self.assertEqual(req.get_header("Model"), "s3-pro-free")
            self.assertEqual(json.loads(req.data)["reference_id"], VOICE)
            self.assertEqual(json.loads(req.data)["language"], "ja")
            self.assertEqual(opener.open.call_count, 1)
            meta = json.loads((out/"manifest.json").read_text())
            self.assertEqual(meta["status"], "unapproved-preview")
            self.assertNotIn("fake-secret", (out/"manifest.json").read_text())
    def test_limits_stop_without_retry(self):
        for code in (301, 402, 429, 500):
            with tempfile.TemporaryDirectory() as tmp:
                opener = Mock()
                opener.open.side_effect = HTTPError(URL, code, "", {}, None)
                out = Path(tmp)/"result"
                with self.assertRaises(ValueError):
                    synthesize("試験", VOICE, "fake-secret", out, opener)
                self.assertEqual(opener.open.call_count, 1)
                self.assertFalse(out.exists())
    def test_invalid_before_network(self):
        for text, voice, key in (("", VOICE,"key"), ("x"*301, VOICE,"key"), ("test","wrong","key"),("test",VOICE,"")):
            opener = Mock()
            with self.assertRaises(ValueError):
                synthesize(text, voice, key, "never", opener)
            opener.open.assert_not_called()
    def test_non_audio_rejected(self):
        for response in (Response(b"{}", "application/json"), Response(b"not mp3")):
            with tempfile.TemporaryDirectory() as tmp:
                opener = Mock()
                opener.open.return_value = response
                out = Path(tmp)/"result"
                with self.assertRaises(ValueError):
                    synthesize("test", VOICE, "key", out, opener)
                self.assertFalse(out.exists())
    def test_redirect_disabled(self):
        self.assertIsNone(NoRedirect().redirect_request(None,None,302,"",{}, "https://example.com/"))
    def test_safe_diagnostics(self):
        for wait in ("60", "secret", "15\nsecret", "99999999999999"):
            error = HTTPError("secret", 429, "secret", {"Retry-After":wait}, None)
            msg = diagnostic(PreviewHTTPError(error))
            self.assertIn("429", msg)
            self.assertNotIn("secret", msg)
            self.assertEqual("待機" in msg, wait == "60")
        for error in (ValueError("secret"), TimeoutError("secret")):
            self.assertNotIn("secret", diagnostic(error))

if __name__ == "__main__":
    unittest.main()
