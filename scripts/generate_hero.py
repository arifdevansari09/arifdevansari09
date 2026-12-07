"""Generate the animated editorial hero SVG (assets/hero.svg)."""

from __future__ import annotations

import base64
from pathlib import Path

from PIL import Image

from scripts.config import (
    ASSETS_DIR,
    CANVAS_WIDTH,
    FONTS,
    PALETTE,
    PROCESSED_PHOTO_PATH,
    esc,
    load_profile,
    reduced_motion_css,
    write_svg,
)
from scripts.process_portrait import process_portrait


def _sparkle_path(cx: float, cy: float, r: float) -> str:
    """Return an SVG path for a crisp 4-pointed star sparkle."""
    ir = r * 0.24
    return (
        f"M {cx:.1f} {cy - r:.1f} "
        f"Q {cx + ir * 0.35:.1f} {cy - ir * 0.35:.1f} {cx + r:.1f} {cy:.1f} "
        f"Q {cx + ir * 0.35:.1f} {cy + ir * 0.35:.1f} {cx:.1f} {cy + r:.1f} "
        f"Q {cx - ir * 0.35:.1f} {cy + ir * 0.35:.1f} {cx - r:.1f} {cy:.1f} "
        f"Q {cx - ir * 0.35:.1f} {cy - ir * 0.35:.1f} {cx:.1f} {cy - r:.1f} Z"
    )


def generate_hero(output_path: Path = ASSETS_DIR / "hero.svg") -> Path:
    """Render the editorial hero SVG with embedded halftone portrait."""
    profile = load_profile()
    if not PROCESSED_PHOTO_PATH.exists():
        process_portrait()

    with Image.open(PROCESSED_PHOTO_PATH) as im:
        pw, ph = im.size

    portrait_b64 = base64.b64encode(PROCESSED_PHOTO_PATH.read_bytes()).decode("ascii")

    width = CANVAS_WIDTH
    height = 276

    target_ph = 278.0
    target_pw = target_ph * (pw / ph)
    portrait_cx = 762.0
    portrait_x = portrait_cx - target_pw / 2.0
    portrait_y = height - target_ph  # rests flush on bottom baseline

    role_label = esc(profile["hero"]["role_label"])
    first_name = esc(profile["name"]["first"])
    last_name = esc(profile["name"]["last"])
    identity = esc(profile["hero"]["identity"])
    tag_1 = esc(profile["hero"]["tagline_lines"][0])
    tag_2 = esc(profile["hero"]["tagline_lines"][1])

    sparkle_lg = _sparkle_path(896, 46, 13)
    sparkle_sm = _sparkle_path(916, 72, 8.5)

    serif_display = "'Times New Roman', Georgia, serif"

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="100%" viewBox="0 0 {width} {height}" role="img"
     aria-label="{first_name} {last_name} — {role_label}">
  <title>{first_name} {last_name} — {role_label}</title>
  <defs>
    <clipPath id="hero-clip">
      <rect x="0" y="0" width="{width}" height="{height}" rx="16"/>
    </clipPath>

    <radialGradient id="wash-tl" cx="0%" cy="0%" r="56%">
      <stop offset="0%" stop-color="#C8D6FA" stop-opacity="0.42"/>
      <stop offset="65%" stop-color="#DCE4FA" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="{PALETTE['cream']}" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="wash-br" cx="100%" cy="100%" r="48%">
      <stop offset="0%" stop-color="#C3D2FA" stop-opacity="0.45"/>
      <stop offset="65%" stop-color="#DCE4FA" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="{PALETTE['cream']}" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="halo-grad" cx="50%" cy="45%" r="52%">
      <stop offset="0%" stop-color="#ECE7DC"/>
      <stop offset="85%" stop-color="#E6E0D1" stop-opacity="0.82"/>
      <stop offset="100%" stop-color="#DFD8C8" stop-opacity="0.35"/>
    </radialGradient>

    <linearGradient id="ansari-shine" x1="-60%" y1="0%" x2="160%" y2="0%">
      <stop offset="0%" stop-color="{PALETTE['blue_primary']}"/>
      <stop offset="42%" stop-color="{PALETTE['blue_primary']}"/>
      <stop offset="50%" stop-color="#4B7CF9"/>
      <stop offset="58%" stop-color="{PALETTE['blue_primary']}"/>
      <stop offset="100%" stop-color="{PALETTE['blue_primary']}"/>
      <animate attributeName="x1" values="-80%;120%;-80%" dur="6s" repeatCount="indefinite"/>
      <animate attributeName="x2" values="20%;220%;20%" dur="6s" repeatCount="indefinite"/>
    </linearGradient>
  </defs>

  <style>
    .hero-name {{
      animation: heroRise 0.8s cubic-bezier(0.22, 1, 0.36, 1) both;
    }}
    .hero-portrait {{
      animation: portraitSettle 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
    }}
    .sparkle-a {{
      transform-box: fill-box;
      transform-origin: center;
      animation: twinkle 3.6s ease-in-out infinite;
    }}
    .sparkle-b {{
      transform-box: fill-box;
      transform-origin: center;
      animation: twinkle 3.6s ease-in-out 1.4s infinite;
    }}
    @keyframes heroRise {{
      0% {{ transform: translateY(6px); opacity: 0.92; }}
      100% {{ transform: translateY(0); opacity: 1; }}
    }}
    @keyframes portraitSettle {{
      0% {{ transform: translateY(8px) scale(0.99); opacity: 0.94; }}
      100% {{ transform: translateY(0) scale(1); opacity: 1; }}
    }}
    @keyframes twinkle {{
      0%, 100% {{ transform: scale(1) rotate(0deg); opacity: 0.9; }}
      50% {{ transform: scale(1.16) rotate(8deg); opacity: 1; }}
    }}
    {reduced_motion_css()}
  </style>

  <g clip-path="url(#hero-clip)">
    <!-- Editorial warm cream canvas -->
    <rect width="{width}" height="{height}" fill="{PALETTE['cream']}"/>
    <rect width="{width}" height="{height}" fill="url(#wash-tl)"/>
    <rect width="{width}" height="{height}" fill="url(#wash-br)"/>

    <!-- Subtle editorial arc & dot behind portrait -->
    <path d="M 520 {height} Q 735 168 {width} 102" fill="none"
          stroke="#7E9CF2" stroke-width="1.1" stroke-opacity="0.35"/>
    <circle cx="598" cy="204" r="3.6" fill="#6F92F5" fill-opacity="0.65"/>

    <!-- Portrait circular halo & halftone photograph -->
    <circle cx="{portrait_cx:.0f}" cy="150" r="129" fill="url(#halo-grad)"
            stroke="#DDD6C7" stroke-width="0.8" stroke-opacity="0.55"/>
    <g class="hero-portrait">
      <image x="{portrait_x:.2f}" y="{portrait_y:.2f}"
             width="{target_pw:.2f}" height="{target_ph:.2f}"
             preserveAspectRatio="xMidYMax meet"
             xlink:href="data:image/png;base64,{portrait_b64}"
             href="data:image/png;base64,{portrait_b64}"/>
    </g>

    <!-- Soft studio radial glaze over bottom-right corner matching reference -->
    <rect x="650" y="130" width="330" height="{height - 130}" fill="url(#wash-br)" opacity="0.45"/>

    <!-- Top-right editorial sparkles -->
    <path d="{sparkle_lg}" fill="{PALETTE['blue_primary']}" class="sparkle-a"/>
    <path d="{sparkle_sm}" fill="{PALETTE['blue_bright']}" class="sparkle-b"/>

    <!-- Top-left role label + hairline -->
    <rect x="28" y="21" width="8" height="8" rx="1" fill="{PALETTE['blue_primary']}"/>
    <text x="44" y="29" font-family="{FONTS['sans']}" font-size="10.5"
          font-weight="700" letter-spacing="2.1" fill="{PALETTE['ink']}">{role_label}</text>
    <line x1="294" y1="25" x2="622" y2="25" stroke="{PALETTE['divider']}" stroke-width="1"/>

    <!-- Large Serif Name -->
    <g class="hero-name">
      <text x="26" y="108" font-family="{serif_display}" font-size="94"
            font-weight="700" letter-spacing="-2.5" fill="{PALETTE['black']}">{first_name}</text>
      <text x="30" y="175" font-family="{serif_display}" font-size="91"
            font-weight="700" font-style="italic" letter-spacing="-2"
            fill="url(#ansari-shine)">{last_name}</text>
    </g>

    <!-- Thin horizontal divider -->
    <line x1="28" y1="191" x2="554" y2="191" stroke="{PALETTE['divider']}" stroke-width="1"/>

    <!-- Professional identity -->
    <text x="28" y="213" font-family="{FONTS['sans']}" font-size="11.5"
          font-weight="600" letter-spacing="2.2" fill="{PALETTE['ink']}">{identity}</text>

    <!-- Vertical accent + italic tagline -->
    <rect x="28" y="226" width="2.5" height="35" rx="1" fill="{PALETTE['blue_primary']}"/>
    <text x="41" y="240" font-family="{FONTS['serif']}" font-size="15.5"
          font-style="italic" fill="{PALETTE['ink']}">{tag_1}</text>
    <text x="41" y="259" font-family="{FONTS['serif']}" font-size="15.5"
          font-style="italic" fill="{PALETTE['ink']}">{tag_2}</text>

    <!-- Subtle framing border -->
    <rect x="0.5" y="0.5" width="{width - 1}" height="{height - 1}" rx="15.5"
          fill="none" stroke="#E5DEC9" stroke-width="1"/>
  </g>
</svg>"""
    return write_svg(output_path, svg)


if __name__ == "__main__":
    out = generate_hero()
    print(f"Generated {out}")
