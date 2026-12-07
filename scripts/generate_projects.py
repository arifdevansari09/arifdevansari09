"""Generate Featured Projects section header and project card SVGs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from scripts.config import (
    ASSETS_DIR,
    CANVAS_WIDTH,
    FONTS,
    PALETTE,
    esc,
    load_projects,
    reduced_motion_css,
    write_svg,
)

STATUS_THEMES: dict[str, tuple[str, str]] = {
    "blue": (PALETTE["blue_soft"], PALETTE["blue_primary"]),
    "red": (PALETTE["red_soft"], PALETTE["red_text"]),
    "yellow": (PALETTE["yellow_soft"], PALETTE["yellow_text"]),
}


def _project_icon(kind: str) -> str:
    """Return compact icon SVG centered inside the 46x46 dark icon box at (14, 19)."""
    if kind == "shield":
        return """
    <path d="M 37 29 L 47 33 L 47 41.5 C 47 48 42.5 52.5 37 54.5 C 31.5 52.5 27 48 27 41.5 L 27 33 Z"
          fill="#1D5DF2" fill-opacity="0.72" stroke="#7EB0FF" stroke-width="1.3"/>
    <text x="37" y="44.5" text-anchor="middle" font-family="ui-monospace, monospace"
          font-size="8.2" font-weight="700" fill="#FFFFFF">&lt;/&gt;</text>"""
    if kind == "chart":
        return """
    <rect x="26" y="45" width="4" height="8" rx="1" fill="#4B7CF9"/>
    <rect x="32.5" y="41" width="4" height="12" rx="1" fill="#6F9BFF"/>
    <rect x="39" y="36" width="4" height="17" rx="1" fill="#9EC0FF"/>
    <path d="M 26 42 L 33 36 L 38 38 L 46 30" fill="none" stroke="#FFFFFF"
          stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M 42.5 30 L 46 30 L 46 33.5" fill="none" stroke="#FFFFFF"
          stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>"""
    # terminal / laptop icon
    return """
    <rect x="26.5" y="33" width="21" height="14" rx="2" fill="#232B42"
          stroke="#9BB5FF" stroke-width="1.3"/>
    <path d="M 24 49.5 L 50 49.5" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="30" y="36.5" width="14" height="7" rx="1" fill="#3B6CF0" fill-opacity="0.45"/>"""


def _approx_text_width(text: str, font_size: float, bold: bool = False) -> float:
    """Estimate sans-serif text width cleanly for inline status badge placement."""
    factor = 0.56 if bold else 0.52
    wide = sum(1 for ch in text if ch in "MWmwAG@")
    narrow = sum(1 for ch in text if ch in "ijlI1 .,/•")
    return (len(text) * factor + wide * 0.18 - narrow * 0.22) * font_size


def generate_section_header(output_path: Path = ASSETS_DIR / "section-projects.svg") -> Path:
    """Generate the FEATURED PROJECTS section header strip."""
    width, height = CANVAS_WIDTH, 28
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 {width} {height}"
     role="img" aria-label="Featured Projects">
  <rect x="4" y="0" width="196" height="{height}" rx="7" fill="{PALETTE['cream']}"/>
  <rect x="12" y="6" width="3" height="16" rx="1" fill="{PALETTE['blue_primary']}"/>
  <text x="23" y="18" font-family="{FONTS['sans']}" font-size="13" font-weight="700"
        letter-spacing="2.2" fill="{PALETTE['ink']}">FEATURED PROJECTS</text>
</svg>"""
    return write_svg(output_path, svg)


def _render_project_card(project: dict[str, Any], index: int) -> str:
    """Render one compact project card SVG."""
    gutter = 4
    card_w, height = 318, 108
    total_w = card_w + gutter * 2
    name = esc(project["name"])
    status = esc(project["status"])
    badge_bg, badge_fg = STATUS_THEMES.get(project.get("status_theme", "blue"), STATUS_THEMES["blue"])
    desc_lines = [esc(line) for line in project["description_lines"]]

    title_size = 13.2 if len(project["name"]) > 20 else 14.6
    title_w = _approx_text_width(project["name"], title_size, bold=True)
    badge_x = min(72 + title_w + 10, 236)
    badge_w = max(44, len(project["status"]) * 5.6 + 14)

    desc_svg = "\n  ".join(
        f'<text x="76" y="{58 + i * 15}" font-family="{FONTS["sans"]}" font-size="11.8" '
        f'fill="{PALETTE["ink_muted"]}">{line}</text>'
        for i, line in enumerate(desc_lines[:2])
    )
    delay = f"{index * 0.12:.2f}s"

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 {total_w} {height}"
     role="img" aria-label="{name} ({status})">
  <title>{name} — {status}</title>
  <style>
    .proj-card {{
      animation: projIn 0.55s ease-out {delay} both;
    }}
    .proj-arrow {{
      animation: arrowNudge 3.2s ease-in-out {delay} infinite;
    }}
    @keyframes projIn {{
      0% {{ transform: translateY(3px); opacity: 0.94; }}
      100% {{ transform: translateY(0); opacity: 1; }}
    }}
    @keyframes arrowNudge {{
      0%, 100% {{ transform: translateX(0); }}
      50% {{ transform: translateX(2.5px); }}
    }}
    {reduced_motion_css()}
  </style>

  <g transform="translate({gutter}, 0)" class="proj-card">
    <rect x="0.5" y="0.5" width="{card_w - 1}" height="{height - 1}" rx="10"
          fill="{PALETTE['cream_card']}" stroke="{PALETTE['border']}" stroke-width="1"/>

    <!-- Dark emblem box -->
    <rect x="14" y="22" width="54" height="54" rx="11" fill="{PALETTE['icon_box_bg']}"/>
    <g transform="translate(4, 3)">
    {_project_icon(project.get("icon", "shield"))}
    </g>

    <!-- Title and status pill -->
    <text x="76" y="40" font-family="{FONTS['sans']}" font-size="{title_size}"
          font-weight="700" fill="{PALETTE['ink']}">{name}</text>
    <rect x="{badge_x:.1f}" y="26" width="{badge_w:.1f}" height="17" rx="8.5" fill="{badge_bg}"/>
    <text x="{badge_x + badge_w / 2:.1f}" y="38.2" text-anchor="middle"
          font-family="{FONTS['sans']}" font-size="8.8" font-weight="700"
          letter-spacing="0.5" fill="{badge_fg}">{status}</text>

    <!-- Description -->
    {desc_svg}

    <!-- Subtle trailing arrow -->
    <path d="M 297 52 L 304 52 M 301 49 L 304.5 52 L 301 55"
          fill="none" stroke="{PALETTE['ink_muted']}" stroke-width="1.4"
          stroke-linecap="round" stroke-linejoin="round" class="proj-arrow"/>
  </g>
</svg>"""


def generate_projects(output_dir: Path = ASSETS_DIR) -> list[Path]:
    """Generate the section header and all project card SVGs."""
    projects = load_projects()["projects"]
    outputs = [generate_section_header(output_dir / "section-projects.svg")]
    for idx, proj in enumerate(projects):
        out = write_svg(output_dir / proj["filename"], _render_project_card(proj, idx))
        outputs.append(out)
    return outputs


if __name__ == "__main__":
    for p in generate_projects():
        print(f"Generated {p}")
