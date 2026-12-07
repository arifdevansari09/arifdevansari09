"""Automated tests for profile data, project configuration, and GitHub activity pipeline."""

from __future__ import annotations

import json
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

from scripts.config import PROFILE_DATA_PATH, PROJECTS_DATA_PATH, load_profile, load_projects
from scripts.generate_activity import _build_empty_weeks, _count_to_level, fetch_github_activity


class TestProfileAndProjectsData(unittest.TestCase):
    """Verify identity constraints and editable data integrity."""

    def test_profile_identity_constraints(self) -> None:
        profile = load_profile()
        self.assertEqual(profile["name"]["full"], "Arif Ansari")
        self.assertEqual(profile["github"]["username"], "arifdevansari09")
        self.assertEqual(profile["hero"]["role_label"], "BACKEND DEVELOPER AT HEART")
        self.assertEqual(
            profile["hero"]["identity"],
            "AI / ML ENGINEER • BACKEND DEVELOPER • BUILDER",
        )
        self.assertNotIn("Full Stack", json.dumps(profile))
        self.assertEqual(profile["footer"]["text"], "CONNECT • COLLABORATE • BUILD")
        self.assertEqual(len(profile["feature_cards"]), 3)
        self.assertEqual(len(profile["skills"]), 8)

    def test_projects_structure(self) -> None:
        data = load_projects()
        projects = data["projects"]
        self.assertEqual(len(projects), 3)
        names = [p["name"] for p in projects]
        self.assertEqual(
            names,
            ["PatchGuard AI", "AI Stock Research Assistant", "Developer Experiments"],
        )
        # Ensure JSON files parse cleanly from disk
        self.assertTrue(PROFILE_DATA_PATH.exists())
        self.assertTrue(PROJECTS_DATA_PATH.exists())


class TestActivityPipeline(unittest.TestCase):
    """Verify activity calculations, fallback preservation, and error handling."""

    def test_count_to_level_bounds(self) -> None:
        self.assertEqual(_count_to_level(0, 10), 0)
        self.assertEqual(_count_to_level(2, 10), 1)
        self.assertEqual(_count_to_level(5, 10), 2)
        self.assertEqual(_count_to_level(7, 10), 3)
        self.assertEqual(_count_to_level(10, 10), 4)

    def test_empty_weeks_has_53_columns(self) -> None:
        weeks = _build_empty_weeks()
        self.assertEqual(len(weeks), 53)
        self.assertTrue(all(len(w["contributionDays"]) <= 7 for w in weeks))

    def test_api_failure_preserves_cache(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            cache_file = Path(tmpdir) / "activity_cache.json"
            cached_payload = {
                "username": "arifdevansari09",
                "source": "graphql",
                "status": "ok",
                "total_contributions": 42,
                "weeks": _build_empty_weeks(),
            }
            cache_file.write_text(json.dumps(cached_payload), encoding="utf-8")

            with patch(
                "scripts.generate_activity._http_json",
                side_effect=urllib.error.URLError("offline"),
            ):
                result = fetch_github_activity("arifdevansari09", token="dummy", cache_path=cache_file)

            self.assertEqual(result["status"], "cached_fallback")
            self.assertEqual(result["total_contributions"], 42)

    def test_api_failure_without_cache_returns_unavailable(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            missing_cache = Path(tmpdir) / "missing_cache.json"
            with patch(
                "scripts.generate_activity._http_json",
                side_effect=urllib.error.URLError("offline"),
            ):
                result = fetch_github_activity("arifdevansari09", token=None, cache_path=missing_cache)

            self.assertEqual(result["status"], "unavailable")
            self.assertEqual(result["source"], "fallback")
            self.assertEqual(len(result["weeks"]), 53)


if __name__ == "__main__":
    unittest.main()
