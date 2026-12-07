"""Generate skill pill badges (assets/skills/*.svg), skills label, and footer SVG."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from scripts.config import (
    ASSETS_DIR,
    CANVAS_WIDTH,
    FONTS,
    PALETTE,
    SKILLS_DIR,
    esc,
    load_profile,
    write_svg,
)


def _skill_icon(icon_name: str) -> str:
    """Return a clean 16x16 vector icon centered around (19, 17)."""
    icons: dict[str, str] = {
        "python": """
      <path d="M 18.8 9.5 C 15.6 9.5 15.8 10.9 15.8 10.9 L 15.8 12.4 L 19.0 12.4 L 19.0 13.0 L 14.4 13.0 C 14.4 13.0 12.2 12.7 12.2 16.0 C 12.2 19.3 14.1 19.1 14.1 19.1 L 15.3 19.1 L 15.3 17.4 C 15.3 17.4 15.2 15.5 17.1 15.5 L 20.2 15.5 C 20.2 15.5 22.0 15.5 22.0 13.8 L 22.0 11.1 C 22.0 11.1 22.3 9.5 18.8 9.5 Z" fill="#3776AB"/>
      <circle cx="17.2" cy="11.0" r="0.65" fill="#FFFFFF"/>
      <path d="M 19.2 24.5 C 22.4 24.5 22.2 23.1 22.2 23.1 L 22.2 21.6 L 19.0 21.6 L 19.0 21.0 L 23.6 21.0 C 23.6 21.0 25.8 21.3 25.8 18.0 C 25.8 14.7 23.9 14.9 23.9 14.9 L 22.7 14.9 L 22.7 16.6 C 22.7 16.6 22.8 18.5 20.9 18.5 L 17.8 18.5 C 17.8 18.5 16.0 18.5 16.0 20.2 L 16.0 22.9 C 16.0 22.9 15.7 24.5 19.2 24.5 Z" fill="#F7C948"/>
      <circle cx="20.8" cy="23.0" r="0.65" fill="#FFFFFF"/>""",
        "fastapi": """
      <circle cx="19" cy="17" r="7.5" fill="#009688"/>
      <path d="M 19.6 11.8 L 15.6 17.6 L 18.8 17.6 L 18.1 22.2 L 22.4 16.3 L 19.1 16.3 Z" fill="#FFFFFF"/>""",
        "sql": """
      <ellipse cx="19" cy="12.2" rx="6.2" ry="2.2" fill="#2563EB"/>
      <path d="M 12.8 12.2 L 12.8 16.8 C 12.8 18.0 15.6 19.0 19.0 19.0 C 22.4 19.0 25.2 18.0 25.2 16.8 L 25.2 12.2"
            fill="#3B82F6" fill-opacity="0.88" stroke="#1D4ED8" stroke-width="0.9"/>
      <path d="M 12.8 16.8 L 12.8 21.6 C 12.8 22.8 15.6 23.8 19.0 23.8 C 22.4 23.8 25.2 22.8 25.2 21.6 L 25.2 16.8"
            fill="#60A5FA" fill-opacity="0.85" stroke="#1D4ED8" stroke-width="0.9"/>""",
        "docker": """
      <rect x="14.5" y="13.5" width="2.5" height="2.3" rx="0.3" fill="#2496ED"/>
      <rect x="17.5" y="13.5" width="2.5" height="2.3" rx="0.3" fill="#2496ED"/>
      <rect x="20.5" y="13.5" width="2.5" height="2.3" rx="0.3" fill="#2496ED"/>
      <rect x="17.5" y="10.7" width="2.5" height="2.3" rx="0.3" fill="#2496ED"/>
      <path d="M 12.2 16.6 L 24.4 16.6 C 25.4 16.6 26.2 15.6 26.6 14.9 C 27.1 15.5 27.3 16.6 26.8 17.5 C 25.8 20.7 22.6 22.6 18.6 22.6 C 14.5 22.6 12.0 20.1 12.2 16.6 Z"
            fill="#2496ED"/>
      <circle cx="15.0" cy="18.7" r="0.7" fill="#FFFFFF"/>""",
        "linux": """
      <ellipse cx="19" cy="18.0" rx="5.2" ry="6.2" fill="#1F2937"/>
      <ellipse cx="19" cy="19.2" rx="3.3" ry="4.4" fill="#F9FAFB"/>
      <circle cx="19" cy="13.2" r="3.4" fill="#1F2937"/>
      <circle cx="17.8" cy="12.6" r="0.8" fill="#FFFFFF"/>
      <circle cx="20.2" cy="12.6" r="0.8" fill="#FFFFFF"/>
      <polygon points="17.6,14.1 20.4,14.1 19.0,15.6" fill="#F59E0B"/>
      <ellipse cx="16.4" cy="23.6" rx="1.8" ry="0.9" fill="#F59E0B"/>
      <ellipse cx="21.6" cy="23.6" rx="1.8" ry="0.9" fill="#F59E0B"/>""",
        "git": """
      <rect x="13.5" y="11.5" width="11" height="11" rx="2" transform="rotate(45 19 17)" fill="#F05032"/>
      <circle cx="17.5" cy="14.6" r="1.15" fill="#FFFFFF"/>
      <circle cx="17.5" cy="19.6" r="1.15" fill="#FFFFFF"/>
      <circle cx="21.2" cy="17.1" r="1.15" fill="#FFFFFF"/>
      <path d="M 17.5 14.6 L 17.5 19.6 M 17.5 15.2 L 21.2 17.1" stroke="#FFFFFF" stroke-width="1.2"/>""",
        "aws": """
      <path d="M 14.2 18.8 C 12.5 18.8 11.6 17.6 11.8 16.2 C 12.0 15.0 13.0 14.2 14.1 14.2 C 14.6 12.3 16.5 11.2 18.6 11.4 C 20.7 11.6 22.3 13.0 22.6 14.9 C 24.3 15.0 25.6 16.1 25.5 17.4 C 25.4 18.5 24.3 18.8 23.0 18.8 Z"
            fill="#232F3E"/>
      <path d="M 13.4 20.8 Q 19.0 24.0 24.6 20.8" fill="none" stroke="#FF9900"
            stroke-width="1.6" stroke-linecap="round"/>
      <path d="M 23.4 20.3 L 24.9 20.7 L 24.2 22.1" fill="none" stroke="#FF9900"
            stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>""",
        "api": """
      <path d="M 15.5 11.8 C 14.0 11.8 13.8 12.6 13.8 13.8 L 13.8 15.4 C 13.8 16.4 13.0 16.9 12.3 17.0 C 13.0 17.1 13.8 17.6 13.8 18.6 L 13.8 20.2 C 13.8 21.4 14.0 22.2 15.5 22.2"
            fill="none" stroke="#1847DE" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M 22.5 11.8 C 24.0 11.8 24.2 12.6 24.2 13.8 L 24.2 15.4 C 24.2 16.4 25.0 16.9 25.7 17.0 C 25.0 17.1 24.2 17.6 24.2 18.6 L 24.2 20.2 C 24.2 21.4 24.0 22.2 22.5 22.2"
            fill="none" stroke="#1847DE" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="17.0" cy="17.0" r="1.1" fill="#1847DE"/>
      <circle cx="19.0" cy="17.0" r="1.1" fill="#3B70F5"/>
      <circle cx="21.0" cy="17.0" r="1.1" fill="#1847DE"/>""",
    }
    return icons.get(icon_name, icons["api"])


def _render_skill_badge(skill: dict[str, Any]) -> tuple[str, int]:
    """Render one pill badge SVG and return (svg_content, pixel_width)."""
    raw_label = skill["label"]
    label = esc(raw_label)
    # Estimate text width accurately so short labels (SQL, Git, AWS) stay snug
    char_units = sum(
        0.5 if ch in "ilI1 " else (0.74 if ch in "ftrsj" else (1.15 if ch in "MWmw" else 0.92))
        for ch in raw_label
    )
    width = max(62, int(round(36 + char_units * 7.0 + 10)))
    height = 42
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}"
     viewBox="0 0 {width} {height}" role="img" aria-label="{label}">
  <title>{label}</title>
  <rect x="0.5" y="0.5" width="{width - 1}" height="{height - 1}" rx="21"
        fill="{PALETTE['cream_card']}" stroke="{PALETTE['border']}" stroke-width="1"/>
  <g transform="translate(2, 3)">
  {_skill_icon(skill.get("icon", "api"))}
  </g>
  <text x="31" y="26" font-family="{FONTS['sans']}" font-size="13.5"
        font-weight="600" fill="{PALETTE['ink']}">{label}</text>
</svg>"""
    return svg, width


def generate_skills_label(output_path: Path = ASSETS_DIR / "section-skills.svg") -> Path:
    """Generate the inline | SKILLS section label pill."""
    width, height = 92, 42
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}"
     viewBox="0 0 {width} {height}" role="img" aria-label="Skills">
  <rect width="{width}" height="{height}" rx="10" fill="{PALETTE['cream']}"/>
  <rect x="9" y="12" width="3" height="18" rx="1" fill="{PALETTE['blue_primary']}"/>
  <text x="21" y="26" font-family="{FONTS['sans']}" font-size="13" font-weight="700"
        letter-spacing="2.1" fill="{PALETTE['ink']}">SKILLS</text>
</svg>"""
    return write_svg(output_path, svg)


def generate_footer(output_path: Path = ASSETS_DIR / "footer.svg") -> Path:
    """Generate the centered editorial footer SVG."""
    profile = load_profile()
    footer_text = esc(profile["footer"]["text"])
    width, height = CANVAS_WIDTH, 44
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 {width} {height}"
     role="img" aria-label="{footer_text}">
  <line x1="28" y1="22" x2="342" y2="22" stroke="{PALETTE['divider']}" stroke-width="1"/>
  <rect x="348" y="5" width="284" height="34" rx="10" fill="{PALETTE['cream']}"/>
  <text x="{width // 2}" y="27" text-anchor="middle" font-family="{FONTS['sans']}"
        font-size="12" font-weight="600" letter-spacing="3.2" fill="{PALETTE['ink']}">{footer_text}</text>
  <line x1="638" y1="22" x2="{width - 28}" y2="22" stroke="{PALETTE['divider']}" stroke-width="1"/>
</svg>"""
    return write_svg(output_path, svg)


def generate_stats_and_skills(
    assets_dir: Path = ASSETS_DIR,
    skills_dir: Path = SKILLS_DIR,
) -> list[Path]:
    """Generate all skill badge SVGs, the skills label, and the footer SVG."""
    profile = load_profile()
    outputs: list[Path] = [
        generate_skills_label(assets_dir / "section-skills.svg"),
        generate_footer(assets_dir / "footer.svg"),
    ]
    for skill in profile["skills"]:
        svg_str, _ = _render_skill_badge(skill)
        out = write_svg(skills_dir / f"{skill['id']}.svg", svg_str)
        outputs.append(out)
    return outputs


if __name__ == "__main__":
    for p in generate_stats_and_skills():
        print(f"Generated {p}")
