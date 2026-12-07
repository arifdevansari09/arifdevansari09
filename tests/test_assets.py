"""Automated tests for SVG generation, XML validity, and README asset integrity."""

from __future__ import annotations

import unittest

from scripts.config import ASSETS_DIR, PROCESSED_PHOTO_PATH, ROOT_DIR, SKILLS_DIR, load_profile
from scripts.validate_assets import REQUIRED_SVGS, validate_all, validate_svg_file


class TestGeneratedAssets(unittest.TestCase):
    """Verify all SVG assets, portrait output, and README links."""

    def test_validate_all_passes(self) -> None:
        errors = validate_all()
        self.assertEqual(errors, [], f"Asset validation errors: {errors}")

    def test_required_svgs_exist_and_valid(self) -> None:
        for svg_name in REQUIRED_SVGS:
            path = ASSETS_DIR / svg_name
            self.assertTrue(path.exists(), f"Missing {path}")
            self.assertEqual(validate_svg_file(path), [])

    def test_skill_svgs_match_profile_config(self) -> None:
        profile = load_profile()
        for skill in profile["skills"]:
            badge = SKILLS_DIR / f"{skill['id']}.svg"
            self.assertTrue(badge.exists(), f"Missing skill badge {badge}")
            self.assertEqual(validate_svg_file(badge), [])

    def test_portrait_exists_and_has_alpha(self) -> None:
        from PIL import Image

        self.assertTrue(PROCESSED_PHOTO_PATH.exists())
        with Image.open(PROCESSED_PHOTO_PATH) as im:
            self.assertEqual(im.mode, "RGBA")

    def test_readme_has_no_fake_live_data_or_linkedin(self) -> None:
        readme = (ROOT_DIR / "README.md").read_text(encoding="utf-8")
        self.assertNotIn("linkedin.com", readme.lower())
        activity_svg = (ASSETS_DIR / "github-activity.svg").read_text(encoding="utf-8")
        self.assertNotIn("LIVE GITHUB DATA", activity_svg)


if __name__ == "__main__":
    unittest.main()
