import tempfile
from pathlib import Path
from django.test import TestCase, override_settings

_tmp = Path(tempfile.mkdtemp())
(_tmp).mkdir(parents=True, exist_ok=True)
(_tmp / "index.html").write_text("<!doctype html><title>Presenza SPA</title>", encoding="utf-8")


@override_settings(SPA_DIR=_tmp)
class SpaCatchAllTests(TestCase):
    def test_root_serves_spa_index(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"Presenza SPA", resp.content)

    def test_unknown_app_route_serves_spa_index(self):
        resp = self.client.get("/events/42")
        self.assertEqual(resp.status_code, 200)
        self.assertIn(b"Presenza SPA", resp.content)

    def test_api_paths_are_not_swallowed(self):
        # an unknown /api path must 404 as API, not return the SPA shell
        resp = self.client.get("/api/does-not-exist/")
        self.assertEqual(resp.status_code, 404)
        self.assertNotIn(b"Presenza SPA", resp.content)
