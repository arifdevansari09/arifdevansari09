"""Validate generated SVGs, JSON configs, and README references."""

from __future__ import annotations

import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from scripts.config import (
    ASSETS_DIR,
    PROCESSED_PHOTO_PATH,
    PROFILE_DATA_PATH,
    PROJECTS_DATA_PATH,
    ROOT_DIR,
    SKILLS_DIR,
    load_profile,
    load_projects,
)

REQUIRED_SVGS = [
    "hero.svg",
    "build-card.svg",
    "explore-card.svg",
    "learn-card.svg",
    "github-activity.svg",
    "section-projects.svg",
    "section-skills.svg",
    "footer.svg",
]


def validate_svg_file(svg_path: Path) -> list[str]:
    """Return a list of validation errors for a single SVG file."""
    errors: list[str] = []
    if not svg_path.exists():
        return [f"Missing SVG file: {svg_path}"]
    raw = svg_path.read_text(encoding="utf-8")
    if not raw.strip():
        return [f"Empty SVG file: {svg_path}"]

    try:
        root = ET.fromstring(raw)
    except ET.ParseError as exc:
        return [f"Invalid XML in {svg_path.name}: {exc}"]

    if not root.tag.endswith("svg"):
        errors.append(f"Root tag is not <svg> in {svg_path.name}")
    if "viewBox" not in root.attrib:
        errors.append(f"Missing viewBox attribute in {svg_path.name}")

    # GitHub camo blocks external image links inside SVGs; require data: URIs
    for elem in root.iter():
        if elem.tag.endswith("image"):
            href = elem.attrib.get("{http://www.w3.org/1999/xlink}href") or elem.attrib.get("href", "")
            if not href.startswith("data:image/"):
                errors.append(f"Non-embedded <image> href in {svg_path.name}: {href[:40]}")

    return errors


def validate_all() -> list[str]:
    """Run all asset, configuration, and README checks."""
    errors: list[str] = []

    if not PROCESSED_PHOTO_PATH.exists():
        errors.append(f"Missing processed portrait: {PROCESSED_PHOTO_PATH}")

    try:
        profile = load_profile()
    except Exception as exc:
        return [f"Failed to parse {PROFILE_DATA_PATH.name}: {exc}"]

    try:
        projects = load_projects()
    except Exception as exc:
        return [f"Failed to parse {PROJECTS_DATA_PATH.name}: {exc}"]

    if profile["hero"]["role_label"] != "BACKEND DEVELOPER AT HEART":
        errors.append("Unexpected hero role_label in profile.json")
    if profile["hero"]["identity"] != "AI / ML ENGINEER • BACKEND DEVELOPER • BUILDER":
        errors.append("Unexpected hero identity in profile.json")

    for name in REQUIRED_SVGS:
        errors.extend(validate_svg_file(ASSETS_DIR / name))

    for proj in projects.get("projects", []):
        errors.extend(validate_svg_file(ASSETS_DIR / proj["filename"]))

    for skill in profile.get("skills", []):
        errors.extend(validate_svg_file(SKILLS_DIR / f"{skill['id']}.svg"))

    readme_path = ROOT_DIR / "README.md"
    if not readme_path.exists():
        errors.append("Missing README.md")
    else:
        readme = readme_path.read_text(encoding="utf-8")
        srcs = re.findall(r'src="([^"]+)"', readme)
        if not srcs:
            errors.append("README.md contains no image references")
        for src in srcs:
            if not src.startswith("http"):
                target = ROOT_DIR / src
                if not target.exists():
                    errors.append(f"README.md references missing asset: {src}")

    if len(projects.get("projects", [])) != 3:
        errors.append("projects.json must define exactly 3 featured projects")

    return errors


if __name__ == "__main__":
    issues = validate_all()
    if issues:
        for issue in issues:
            print(f"ERROR: {issue}", file=sys.stderr)
        sys.exit(1)
    print("All SVG, JSON, and README asset checks passed.")
