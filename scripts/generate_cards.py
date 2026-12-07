"""Generate the three animated editorial feature card SVGs."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from scripts.config import ASSETS_DIR, FONTS, esc, load_profile, reduced_motion_css, write_svg

CARD_THEMES: dict[str, dict[str, str]] = {
    "blue": {
        "grad_start": "#0C3CB5",
        "grad_end": "#042376",
        "glow": "#4C85FF",
        "label_color": "#DCE7FF",
        "title_color": "#FFFFFF",
        "desc_color": "#DCE7FF",
        "orbit_color": "#FFFFFF",
        "orbit_opacity": "0.18",
        "sheen_color": "#FFFFFF",
    },
    "red": {
        "grad_start": "#BA2523",
        "grad_end": "#8A1514",
        "glow": "#FF6B6B",
        "label_color": "#FAD4D4",
        "title_color": "#FFFFFF",
        "desc_color": "#FAD4D4",
        "orbit_color": "#FFFFFF",
        "orbit_opacity": "0.18",
        "sheen_color": "#FFFFFF",
    },
    "yellow": {
        "grad_start": "#FFC224",
        "grad_end": "#C68A04",
        "glow": "#FFE98A",
        "label_color": "#2B1F02",
        "title_color": "#111111",
        "desc_color": "#241A02",
        "orbit_color": "#785000",
        "orbit_opacity": "0.18",
        "sheen_color": "#FFFBEB",
    },
}


def _shield_icon() -> str:
    """Return glowing shield + code brackets illustration for the Build card."""
    return """
    <g class="icon-float">
      <path d="M 258 24 L 281 33 L 281 52 C 281 67 270 77 258 82 C 246 77 235 67 235 52 L 235 33 Z"
            fill="#1D5DF2" fill-opacity="0.72" stroke="#93C5FD" stroke-width="1.6"/>
      <path d="M 258 29 L 276 36.5 L 276 52 C 276 64 267 72.5 258 76.5 C 249 72.5 240 64 240 52 L 240 36.5 Z"
            fill="#0A2E8C" fill-opacity="0.45" stroke="#BFDBFE" stroke-width="0.9" stroke-opacity="0.7"/>
      <text x="258" y="57" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace"
            font-size="14" font-weight="700" fill="#FFFFFF">&lt;/&gt;</text>
    </g>"""


def _brain_icon() -> str:
    """Return neural brain illustration for the Explore card."""
    return """
    <g class="icon-float" fill="none" stroke="#FFE4E4" stroke-linecap="round" stroke-linejoin="round">
      <!-- Left hemisphere -->
      <path d="M 256 30 C 246 28 238 35 239 44 C 234 48 234 57 240 61 C 239 69 246 76 256 75 Z"
            fill="#DC2626" fill-opacity="0.22" stroke-width="1.5"/>
      <!-- Right hemisphere -->
      <path d="M 260 30 C 270 28 278 35 277 44 C 282 48 282 57 276 61 C 277 69 270 76 260 75 Z"
            fill="#DC2626" fill-opacity="0.22" stroke-width="1.5"/>
      <!-- Convolutions -->
      <path d="M 256 39 C 249 39 246 44 249 49 M 243 53 C 249 52 253 56 250 62 M 247 68 C 251 67 254 64 256 61"
            stroke-width="1.2" stroke-opacity="0.88"/>
      <path d="M 260 39 C 267 39 270 44 267 49 M 273 53 C 267 52 263 56 266 62 M 269 68 C 265 67 262 64 260 61"
            stroke-width="1.2" stroke-opacity="0.88"/>
      <!-- Subtle glowing synaptic nodes -->
      <circle cx="247" cy="43" r="1.9" fill="#FFFFFF" stroke="none" class="node-pulse"/>
      <circle cx="269" cy="43" r="1.9" fill="#FFFFFF" stroke="none" class="node-pulse"/>
      <circle cx="245" cy="59" r="1.9" fill="#FFFFFF" stroke="none" class="node-pulse"/>
      <circle cx="271" cy="59" r="1.9" fill="#FFFFFF" stroke="none" class="node-pulse"/>
    </g>"""


def _book_icon() -> str:
    """Return sunlit open book illustration for the Learn card."""
    return """
    <g class="icon-float" transform="translate(6, 0)">
      <!-- Back cover -->
      <path d="M 234 38 L 258 43 L 282 38 L 282 72 L 258 77 L 234 72 Z"
            fill="#9A6702" fill-opacity="0.48" stroke="#FFF3C4" stroke-width="1.1"/>
      <!-- Left page -->
      <path d="M 237 35 C 245 33 253 35 258 40 L 258 73 C 252 69 245 68 237 70 Z"
            fill="#FFF7D6" stroke="#FDE68A" stroke-width="1.1"/>
      <!-- Right page -->
      <path d="M 279 35 C 271 33 263 35 258 40 L 258 73 C 264 69 271 68 279 70 Z"
            fill="#FDE68A" stroke="#FFFBEB" stroke-width="1.1"/>
      <!-- Spine crease & subtle page lines -->
      <line x1="258" y1="40" x2="258" y2="73" stroke="#B45309" stroke-width="1.1" stroke-opacity="0.5"/>
      <path d="M 241 44 Q 248 43 254 46 M 241 52 Q 248 51 254 54 M 241 60 Q 248 59 254 62"
            fill="none" stroke="#B45309" stroke-width="1" stroke-opacity="0.35"/>
      <path d="M 262 46 Q 268 43 275 44 M 262 54 Q 268 51 275 52 M 262 62 Q 268 59 275 60"
            fill="none" stroke="#92400E" stroke-width="1" stroke-opacity="0.35"/>
    </g>"""


def _render_card(card: dict[str, Any], index: int) -> str:
    """Render one feature card SVG using shared structure and theme tokens."""
    theme_name = card["theme"]
    t = CARD_THEMES[theme_name]
    gutter = 4
    card_w, height = 318, 134
    total_w = card_w + gutter * 2

    label = esc(card["label"])
    title_main = esc(card["title_main"])
    title_accent = esc(card.get("title_accent", ""))
    desc_lines = [esc(line) for line in card["description_lines"]]

    if theme_name == "blue":
        title_svg = (
            f'<text x="18" y="66" font-family="{FONTS["serif"]}" font-size="26" '
            f'font-weight="700" fill="{t["title_color"]}">{title_main} '
            f'<tspan font-style="italic">{title_accent}</tspan></text>'
        )
        icon_svg = _shield_icon()
    elif theme_name == "red":
        title_svg = (
            f'<text x="18" y="66" font-family="{FONTS["serif"]}" font-size="26" '
            f'font-weight="700" font-style="italic" fill="{t["title_color"]}">{title_main}</text>'
        )
        icon_svg = _brain_icon()
    else:
        title_svg = (
            f'<text x="18" y="65" font-family="{FONTS["serif"]}" font-size="24" '
            f'font-weight="700" font-style="italic" letter-spacing="-0.4" fill="{t["title_color"]}">{title_main}</text>'
        )
        icon_svg = _book_icon()

    desc_start_y = 88 if len(desc_lines) > 1 else 92
    desc_svg = "\n    ".join(
        f'<text x="18" y="{desc_start_y + i * 15}" font-family="{FONTS["sans"]}" '
        f'font-size="11.5" font-weight="500" fill="{t["desc_color"]}">{line}</text>'
        for i, line in enumerate(desc_lines)
    )

    delay = f"{index * 0.14:.2f}s"

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 {total_w} {height}"
     role="img" aria-label="{label} {title_main} {title_accent}">
  <title>{label} {title_main} {title_accent}</title>
  <defs>
    <clipPath id="card-clip-{theme_name}">
      <rect width="{card_w}" height="{height}" rx="10"/>
    </clipPath>
    <linearGradient id="bg-{theme_name}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{t['grad_start']}"/>
      <stop offset="100%" stop-color="{t['grad_end']}"/>
    </linearGradient>
    <radialGradient id="glow-{theme_name}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="{t['glow']}" stop-opacity="0.48"/>
      <stop offset="100%" stop-color="{t['glow']}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sheen-{theme_name}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{t['sheen_color']}" stop-opacity="0"/>
      <stop offset="50%" stop-color="{t['sheen_color']}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="{t['sheen_color']}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <style>
    .card-wrap {{
      animation: cardEnter 0.6s cubic-bezier(0.22, 1, 0.36, 1) {delay} both;
    }}
    .icon-float {{
      transform-box: fill-box;
      transform-origin: center;
      animation: iconFloat 4.2s ease-in-out {delay} infinite;
    }}
    .node-pulse {{
      animation: nodePulse 2.4s ease-in-out infinite;
    }}
    .card-sheen {{
      animation: sheenSweep 7s ease-in-out {delay} infinite;
    }}
    @keyframes cardEnter {{
      0% {{ transform: translateY(4px); opacity: 0.94; }}
      100% {{ transform: translateY(0); opacity: 1; }}
    }}
    @keyframes iconFloat {{
      0%, 100% {{ transform: translateY(0px); }}
      50% {{ transform: translateY(-2.5px); }}
    }}
    @keyframes nodePulse {{
      0%, 100% {{ opacity: 0.65; }}
      50% {{ opacity: 1; }}
    }}
    @keyframes sheenSweep {{
      0%, 70% {{ transform: translateX(-340px); }}
      100% {{ transform: translateX(360px); }}
    }}
    {reduced_motion_css()}
  </style>

  <g transform="translate({gutter}, 0)" clip-path="url(#card-clip-{theme_name})" class="card-wrap">
    <rect width="{card_w}" height="{height}" fill="url(#bg-{theme_name})"/>

    <!-- Icon ambient glow & orbital rings -->
    <circle cx="258" cy="67" r="58" fill="url(#glow-{theme_name})"/>
    <circle cx="258" cy="67" r="34" fill="none" stroke="{t['orbit_color']}"
            stroke-width="0.9" stroke-opacity="{t['orbit_opacity']}"/>
    <circle cx="258" cy="67" r="46" fill="none" stroke="{t['orbit_color']}"
            stroke-width="0.8" stroke-opacity="{t['orbit_opacity']}"/>
    <ellipse cx="258" cy="67" rx="48" ry="18" transform="rotate(-18 258 67)"
             fill="none" stroke="{t['orbit_color']}" stroke-width="0.9" stroke-opacity="{t['orbit_opacity']}"/>

    <!-- Illustration -->
    <g transform="translate(0, 15)">
    {icon_svg}
    </g>

    <!-- Text content -->
    <text x="18" y="29" font-family="{FONTS['sans']}" font-size="11.5"
          font-weight="700" letter-spacing="1.6" fill="{t['label_color']}">{label}</text>
    {title_svg}
    {desc_svg}

    <!-- Subtle periodic sheen -->
    <rect x="-80" y="0" width="90" height="{height}" transform="skewX(-18)"
          fill="url(#sheen-{theme_name})" class="card-sheen"/>
  </g>
</svg>"""


def generate_cards(output_dir: Path = ASSETS_DIR) -> list[Path]:
    """Generate all three feature cards from data/profile.json."""
    profile = load_profile()
    outputs: list[Path] = []
    for idx, card in enumerate(profile["feature_cards"]):
        out = write_svg(output_dir / card["filename"], _render_card(card, idx))
        outputs.append(out)
    return outputs


if __name__ == "__main__":
    paths = generate_cards()
    for p in paths:
        print(f"Generated {p}")
