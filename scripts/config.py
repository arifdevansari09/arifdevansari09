"""Central configuration, design tokens, and shared SVG helpers."""

from __future__ import annotations

import html
import json
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
ASSETS_DIR = ROOT_DIR / "assets"
SKILLS_DIR = ASSETS_DIR / "skills"
REFERENCE_DIR = ROOT_DIR / "reference"
TESTS_DIR = ROOT_DIR / "tests"

PROFILE_DATA_PATH = DATA_DIR / "profile.json"
PROJECTS_DATA_PATH = DATA_DIR / "projects.json"
ACTIVITY_CACHE_PATH = DATA_DIR / "activity_cache.json"

REFERENCE_PHOTO_PATH = REFERENCE_DIR / "profile-photo.webp"
PROCESSED_PHOTO_PATH = ASSETS_DIR / "profile-photo.png"

# Exact design palette sampled from reference/target-design.webp
PALETTE = {
    "cream": "#F7F3E9",
    "cream_card": "#FAF6EC",
    "cream_soft": "#EFE8DA",
    "black": "#0E0E14",
    "ink": "#18181F",
    "ink_muted": "#55555C",
    "grey": "#777777",
    "border": "#DDD6C7",
    "divider": "#CFC8B8",
    "blue_primary": "#1847DE",
    "blue_dark": "#042478",
    "blue_mid": "#0B36A8",
    "blue_bright": "#3B70F5",
    "blue_soft": "#DCE4FA",
    "red_dark": "#8D1514",
    "red_mid": "#B62220",
    "red_soft": "#FCE4E4",
    "red_text": "#B91C1C",
    "yellow_dark": "#C28604",
    "yellow_mid": "#FBBF24",
    "yellow_bright": "#FFD24C",
    "yellow_soft": "#FEF0C7",
    "yellow_text": "#A16207",
    "icon_box_bg": "#131826",
    "contrib_levels": [
        "#EAE4D7",  # Level 0 (0 contributions)
        "#C7D7FB",  # Level 1
        "#86AAFA",  # Level 2
        "#3A6AF0",  # Level 3
        "#133CC7",  # Level 4
    ],
}

FONTS = {
    "serif": "Georgia, 'Times New Roman', Times, serif",
    "sans": "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    "mono": "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
}

CANVAS_WIDTH = 980


def load_json(path: Path) -> dict[str, Any]:
    """Load and parse a UTF-8 JSON file."""
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def save_json(path: Path, payload: dict[str, Any]) -> None:
    """Persist JSON data with stable indentation."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2, ensure_ascii=False)
        fh.write("\n")


def load_profile() -> dict[str, Any]:
    """Return profile configuration from data/profile.json."""
    return load_json(PROFILE_DATA_PATH)


def load_projects() -> dict[str, Any]:
    """Return projects configuration from data/projects.json."""
    return load_json(PROJECTS_DATA_PATH)


def esc(text: str) -> str:
    """Escape text for safe embedding inside SVG/XML nodes."""
    return html.escape(str(text), quote=True)


def write_svg(path: Path, svg_content: str) -> Path:
    """Ensure parent directories exist and write SVG output cleanly."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(svg_content.strip() + "\n", encoding="utf-8")
    return path


def reduced_motion_css() -> str:
    """Return standard reduced-motion media query for SVG stylesheets."""
    return (
        "@media (prefers-reduced-motion: reduce) {"
        " *, *::before, *::after { animation: none !important; transition: none !important; }"
        " }"
    )
