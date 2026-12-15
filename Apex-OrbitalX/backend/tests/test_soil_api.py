"""
Tests for GET /api/soil/area (modelled soil estimate around Sindhanur).

Run from the backend folder (needs backend/.env, like the app itself):
    .venv/Scripts/python.exe tests/test_soil_api.py -v

Invented numbers are used only in temporary files. The real downloaded files
are checked too when they exist. No database access.
"""

import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import soil  # noqa: E402
from models import Farmer  # noqa: E402
from security import get_current_farmer  # noqa: E402

URL = "/api/soil/area"


def point(ph=(70, 50, 89), clay=(350, 20, 880), sand=(430, 50, 800), silt=(220, 10, 750)):
    def layer(name, v):
        return {"name": name, "unit_measure": {"d_factor": 10},
                "depths": [{"label": "0-5cm", "values": {"mean": v[0], "Q0.05": v[1], "Q0.95": v[2]}}]}
    return {"properties": {"layers": [layer("phh2o", ph), layer("clay", clay), layer("sand", sand), layer("silt", silt)]}}


class SoilApi(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.saved = main.area_soil_service
        main.area_soil_service = soil.AreaSoilService(self.tmp)
        self.client = TestClient(main.app)
        main.app.dependency_overrides[get_current_farmer] = lambda: Farmer(
            farmer_id=1, full_name="Test", phone="9000000001")

    def tearDown(self):
        main.app.dependency_overrides.clear()
        main.area_soil_service = self.saved
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write(self, *points):
        for name, p in zip(soil.POINT_FILES, points):
            (self.tmp / name).write_text(p if isinstance(p, str) else json.dumps(p), encoding="utf-8")

    def assert_unavailable(self):
        r = self.client.get(URL)
        self.assertEqual(r.status_code, 503)
        self.assertEqual(r.json(), {"detail": soil.UNAVAILABLE})  # no path or internal detail

    def test_login_required(self):
        main.app.dependency_overrides.clear()
        self.assertEqual(self.client.get(URL).status_code, 401)

    def test_average_and_widest_range(self):
        self.write(point(ph=(70, 50, 89)), point(ph=(72, 52, 88)), point(ph=(71, 51, 90)))
        body = self.client.get(URL).json()
        self.assertEqual(body["ph"], {"mean": 7.1, "likelyLow": 5.0, "likelyHigh": 9.0})
        self.assertEqual((body["points"], body["texture"]), (3, "Clay loam"))

    def test_always_marked_as_an_estimate(self):
        self.write(point(), point(), point())
        body = self.client.get(URL).json()
        self.assertEqual((body["kind"], body["fieldTested"]), ("area-estimate", False))
        self.assertEqual(body["licence"], "CC BY 4.0")

    def test_no_nutrients_or_rating(self):
        self.write(point(), point(), point())
        text = self.client.get(URL).text.lower()
        for word in ("nitrogen", "phosph", "potass", "carbon", "good", "poor", "rating"):
            self.assertNotIn(word, text)

    def test_missing_files(self):
        self.assert_unavailable()
        self.write(point(), point())
        self.assert_unavailable()

    def test_bad_files_are_refused(self):
        null = point()
        null["properties"]["layers"][0]["depths"][0]["values"]["mean"] = None
        for bad in ("{", "[]", {}, null, point(ph=(150, 50, 160)), point(ph=(40, 50, 89)), point(clay=(800, 20, 880))):
            self.write(point(), point(), bad)
            self.assert_unavailable()

    def test_reloads_when_a_file_changes(self):
        self.write(point(), point(), point())
        self.assertEqual(self.client.get(URL).json()["ph"]["likelyHigh"], 8.9)
        self.write(point(), point(), point(ph=(70, 50, 100)))
        self.assertEqual(self.client.get(URL).json()["ph"]["likelyHigh"], 10.0)

    def test_texture_names(self):
        self.assertEqual(soil.texture_name(50, 25, 25), "Clay")
        self.assertEqual(soil.texture_name(35, 43, 22), "Clay loam")
        self.assertIsNone(soil.texture_name(10, 80, 10))


@unittest.skipUnless((soil.DATA_DIR / soil.POINT_FILES[0]).exists(), "SoilGrids files not downloaded")
class RealFiles(unittest.TestCase):
    def test_real_files(self):
        s = soil.AreaSoilService().get()
        self.assertEqual((s.ph.mean, s.ph.likely_low, s.ph.likely_high), (7.0, 5.0, 8.9))
        self.assertEqual((s.texture, s.points, s.taluk), ("Clay loam", 3, "Sindhanur"))


if __name__ == "__main__":
    unittest.main()
