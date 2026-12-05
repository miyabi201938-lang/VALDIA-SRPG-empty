import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw


SOURCE_SCRIPT = Path(__file__).with_name("build_library_index.py")


class HexMasterPipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.repo = Path(self.temp.name)
        self.script = self.repo / "tools" / "hex-map-editor" / "scripts" / "build_library_index.py"
        self.script.parent.mkdir(parents=True)
        shutil.copy2(SOURCE_SCRIPT, self.script)

        self.masters = self.repo / "maps" / "terrain" / "masters"
        (self.masters / "incoming" / "ground").mkdir(parents=True)
        (self.masters / "incoming" / "objects").mkdir(parents=True)
        (self.masters / "incoming" / "decals").mkdir(parents=True)
        (self.masters / "ground").mkdir()
        (self.masters / "objects").mkdir()
        (self.masters / "decals").mkdir()
        self.index = self.masters / "library-index.json"
        self.index.write_text(json.dumps({
            "format": "valdia-hex-tile-library",
            "version": 3,
            "imageStorage": "external-png",
            "tiles": []
        }), encoding="utf-8")

    def tearDown(self):
        self.temp.cleanup()

    def add_metadata(self, folder, stem, data):
        (self.masters / "incoming" / folder / f"{stem}.json").write_text(
            json.dumps(data), encoding="utf-8"
        )

    def run_pipeline(self, expected=0):
        result = subprocess.run(
            [sys.executable, str(self.script)],
            cwd=self.repo,
            text=True,
            capture_output=True
        )
        if expected == 0:
            self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        else:
            self.assertNotEqual(result.returncode, 0, result.stdout)
        return result

    def test_ground_and_transparent_object_register_losslessly_and_idempotently(self):
        ground_path = self.masters / "incoming" / "ground" / "plain-test.png"
        ground = Image.new("RGB", (560, 440), (73, 112, 61))
        draw = ImageDraw.Draw(ground)
        for x in range(0, 560, 28):
            draw.line((x, 0, x, 439), fill=(82, 124, 66), width=2)
        ground.save(ground_path)
        self.add_metadata("ground", "plain-test", {
            "id": "plain-test-master",
            "name": "plain_test",
            "type": "plain",
            "size": "medium",
            "kind": "ground",
            "color": "#66765e"
        })

        object_path = self.masters / "incoming" / "objects" / "tree-test.png"
        obj = Image.new("RGBA", (72, 96), (0, 0, 0, 0))
        draw = ImageDraw.Draw(obj)
        draw.ellipse((8, 4, 64, 60), fill=(48, 105, 42, 255))
        draw.rectangle((32, 52, 40, 95), fill=(103, 67, 37, 255))
        obj.save(object_path)
        self.add_metadata("objects", "tree-test", {
            "id": "obj-tree-test",
            "name": "tree_test",
            "type": "tree",
            "size": "small",
            "kind": "object",
            "color": "#66765e",
            "lightSource": True,
            "glowColor": "#ff9a3c",
            "glowRadius": 1.4,
            "glowIntensity": 0.75
        })

        original_ground = Image.open(ground_path).tobytes()
        original_object = Image.open(object_path).tobytes()
        original_sources = (ground_path.read_bytes(), object_path.read_bytes())

        result = self.run_pipeline()
        index = json.loads(self.index.read_text(encoding="utf-8"))
        self.assertEqual(len(index["tiles"]), 2)
        self.assertEqual(index["version"], 3)
        self.assertEqual(index["imageStorage"], "external-png")
        light = next(tile for tile in index["tiles"] if tile["id"] == "obj-tree-test")
        self.assertTrue(light["lightSource"])
        self.assertEqual(light["glowColor"], "#ff9a3c")
        self.assertEqual(light["glowRadius"], 1.4)
        self.assertEqual(light["glowIntensity"], 0.75)

        for relative, original_pixels, mode, size in (
            ("ground/plain-test-master.png", original_ground, "RGB", (560, 440)),
            ("objects/obj-tree-test.png", original_object, "RGBA", (72, 96)),
        ):
            output = Image.open(self.masters / relative)
            self.assertEqual(output.mode, mode)
            self.assertEqual(output.size, size)
            self.assertEqual(output.tobytes(), original_pixels)

        self.assertEqual((ground_path.read_bytes(), object_path.read_bytes()), original_sources)
        self.assertIn("New masters registered: **2**", result.stdout)

        before_index = self.index.read_bytes()
        self.run_pipeline()
        self.assertEqual(self.index.read_bytes(), before_index)
        self.assertEqual((ground_path.read_bytes(), object_path.read_bytes()), original_sources)

    def test_transparent_ground_decal_registers_in_its_own_layer(self):
        source = self.masters / "incoming" / "decals" / "dirt-patch.png"
        decal = Image.new("RGBA", (84, 66), (0, 0, 0, 0))
        draw = ImageDraw.Draw(decal)
        draw.ellipse((8, 8, 76, 58), fill=(112, 77, 43, 255))
        draw.line((18, 18, 62, 45), fill=(75, 52, 32, 180), width=3)
        decal.save(source)
        original_pixels = Image.open(source).tobytes()
        self.add_metadata("decals", "dirt-patch", {
            "id": "decal-dirt-patch-small",
            "name": "dirt_patch_small",
            "type": "groundDecor",
            "size": "small",
            "kind": "decal",
            "color": "#66765e"
        })
        self.run_pipeline()
        index = json.loads(self.index.read_text(encoding="utf-8"))
        entry = next(tile for tile in index["tiles"] if tile["id"] == "decal-dirt-patch-small")
        self.assertEqual(entry["kind"], "decal")
        self.assertEqual(entry["image"], "decals/decal-dirt-patch-small.png")
        output = Image.open(self.masters / entry["image"])
        self.assertEqual(output.mode, "RGBA")
        self.assertEqual(output.size, (84, 66))
        self.assertEqual(output.tobytes(), original_pixels)

    def test_validation_failure_does_not_leave_partial_outputs(self):
        valid_ground = self.masters / "incoming" / "ground" / "valid.png"
        Image.new("RGB", (560, 440), (70, 110, 60)).save(valid_ground)
        self.add_metadata("ground", "valid", {
            "id": "plain-valid",
            "name": "plain_valid",
            "type": "plain",
            "size": "medium",
            "kind": "ground",
            "color": "#66765e"
        })

        invalid_object = self.masters / "incoming" / "objects" / "invalid.png"
        Image.new("P", (32, 32)).save(invalid_object)
        self.add_metadata("objects", "invalid", {
            "id": "obj-invalid",
            "name": "invalid_object",
            "type": "tree",
            "size": "small",
            "kind": "object",
            "color": "#66765e"
        })

        before = self.index.read_bytes()
        result = self.run_pipeline(expected=1)
        self.assertIn("must be RGB or RGBA", result.stderr)
        self.assertEqual(self.index.read_bytes(), before)
        self.assertFalse((self.masters / "ground" / "plain-valid.png").exists())
        self.assertFalse((self.masters / "objects" / "obj-invalid.png").exists())

    def test_rejects_ground_alpha_and_keeps_index_unchanged(self):
        source = self.masters / "incoming" / "ground" / "invalid.png"
        Image.new("RGBA", (560, 440), (30, 80, 40, 255)).save(source)
        self.add_metadata("ground", "invalid", {
            "id": "invalid-ground",
            "name": "invalid_ground",
            "type": "plain",
            "size": "medium",
            "kind": "ground",
            "color": "#66765e"
        })
        before = self.index.read_bytes()
        result = self.run_pipeline(expected=1)
        self.assertIn("must be RGB", result.stderr)
        self.assertEqual(self.index.read_bytes(), before)
        self.assertFalse((self.masters / "ground" / "invalid-ground.png").exists())

    def test_rejects_identical_pixels_under_a_different_id(self):
        published = self.masters / "objects" / "obj-tree-original.png"
        Image.new("RGBA", (48, 64), (0, 0, 0, 0)).save(published)
        self.index.write_text(json.dumps({
            "format": "valdia-hex-tile-library",
            "version": 3,
            "imageStorage": "external-png",
            "tiles": [{
                "id": "obj-tree-original", "name": "tree_original", "type": "tree",
                "size": "small", "kind": "object", "width": 48, "height": 64,
                "sourceName": "original.png", "addedAt": "2026-12-05T00:00:00Z",
                "color": "#66765e", "image": "objects/obj-tree-original.png"
            }]
        }), encoding="utf-8")
        incoming = self.masters / "incoming" / "objects" / "tree-copy.png"
        Image.new("RGBA", (48, 64), (0, 0, 0, 0)).save(incoming)
        self.add_metadata("objects", "tree-copy", {
            "id": "obj-tree-copy", "name": "tree_copy", "type": "tree",
            "size": "small", "kind": "object", "color": "#66765e"
        })
        before = self.index.read_bytes()
        result = self.run_pipeline(expected=1)
        self.assertIn("identical to existing master 'obj-tree-original'", result.stderr)
        self.assertEqual(self.index.read_bytes(), before)
        self.assertFalse((self.masters / "objects" / "obj-tree-copy.png").exists())

    def test_rejects_duplicate_pixels_between_incoming_files(self):
        first = self.masters / "incoming" / "objects" / "tree-one.png"
        second = self.masters / "incoming" / "objects" / "tree-two.png"
        artwork = Image.new("RGBA", (40, 52), (0, 0, 0, 0))
        ImageDraw.Draw(artwork).rectangle((8, 8, 30, 40), fill=(40, 120, 50, 255))
        artwork.save(first)
        artwork.save(second)
        for stem in ("tree-one", "tree-two"):
            self.add_metadata("objects", stem, {
                "id": "obj-" + stem, "name": stem, "type": "tree",
                "size": "small", "kind": "object", "color": "#66765e"
            })
        result = self.run_pipeline(expected=1)
        self.assertIn("image pixels are identical to existing master", result.stderr)
        self.assertFalse((self.masters / "objects" / "obj-tree-one.png").exists())
        self.assertFalse((self.masters / "objects" / "obj-tree-two.png").exists())

    def test_existing_master_can_gain_light_source_metadata(self):
        source = self.masters / "incoming" / "objects" / "campfire.png"
        Image.new("RGBA", (32, 40), (255, 120, 30, 255)).save(source)
        published = self.masters / "objects" / "obj-campfire-a.png"
        Image.open(source).save(published)
        self.index.write_text(json.dumps({
            "format": "valdia-hex-tile-library",
            "version": 3,
            "imageStorage": "external-png",
            "tiles": [{
                "id": "obj-campfire-a", "name": "campfire_a", "type": "campfire",
                "size": "small", "kind": "object", "width": 32, "height": 40,
                "sourceName": "campfire.png", "addedAt": "2026-12-04T00:00:00Z",
                "color": "#d46a2f", "image": "objects/obj-campfire-a.png"
            }]
        }), encoding="utf-8")
        self.add_metadata("objects", "campfire", {
            "id": "obj-campfire-a", "name": "campfire_a", "type": "campfire",
            "size": "small", "kind": "object", "color": "#d46a2f",
            "lightSource": True, "glowColor": "#ff9a3c",
            "glowRadius": 1.35, "glowIntensity": 0.72
        })
        self.run_pipeline()
        entry = json.loads(self.index.read_text(encoding="utf-8"))["tiles"][0]
        self.assertTrue(entry["lightSource"])
        self.assertEqual(entry["glowColor"], "#ff9a3c")
        self.assertEqual(entry["glowRadius"], 1.35)
        self.assertEqual(entry["glowIntensity"], 0.72)


if __name__ == "__main__":
    unittest.main()
