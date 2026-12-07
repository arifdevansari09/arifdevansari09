"""Build all SVG assets and assemble README.md from central configuration."""

from __future__ import annotations

from pathlib import Path

from scripts.config import ROOT_DIR, load_profile, load_projects
from scripts.generate_activity import generate_activity
from scripts.generate_cards import generate_cards
from scripts.generate_hero import generate_hero
from scripts.generate_projects import generate_projects
from scripts.generate_stats import generate_stats_and_skills
from scripts.process_portrait import process_portrait


def _wrap_link(img_html: str, url: str | None) -> str:
    """Wrap an <img> tag in an anchor only when a valid destination URL exists."""
    clean_url = (url or "").strip()
    if clean_url:
        return f'<a href="{clean_url}">{img_html}</a>'
    return img_html


def generate_readme(output_path: Path = ROOT_DIR / "README.md") -> Path:
    """Assemble the GitHub-compatible README.md using modular SVG assets."""
    profile = load_profile()
    projects = load_projects()["projects"]

    full_name = profile["name"]["full"]
    username = profile["github"]["username"]
    email = profile["contact"]["email"]

    feature_imgs = []
    for card in profile["feature_cards"]:
        alt_text = f'{card["label"]} {card["title_main"]} {card["title_accent"]}'.strip()
        img = f'<img src="assets/{card["filename"]}" width="33%" alt="{alt_text}">'
        feature_imgs.append(_wrap_link(img, card.get("url")))

    project_imgs = []
    for proj in projects:
        alt_text = f'{proj["name"]} — {proj["status"]}'
        img = f'<img src="assets/{proj["filename"]}" width="33%" alt="{alt_text}">'
        project_imgs.append(_wrap_link(img, proj.get("url")))

    skill_imgs = [
        f'<img src="assets/skills/{skill["id"]}.svg" height="32" alt="{skill["label"]}">'
        for skill in profile["skills"]
    ]

    readme = f"""<p align="center">
  <img src="assets/hero.svg" width="99%" alt="{full_name} — {profile['hero']['role_label']}">
</p>

<p align="center">
  {"".join(feature_imgs)}
</p>

<p align="center">
  <img src="assets/github-activity.svg" width="99%" alt="GitHub Contribution Activity for @{username}">
</p>

<p align="center">
  <img src="assets/section-projects.svg" width="99%" alt="Featured Projects"><br>
  {"".join(project_imgs)}
</p>

<p align="center">
  <img src="assets/section-skills.svg" height="32" alt="Skills">
  {" ".join(skill_imgs)}
</p>

<p align="center">
  <a href="mailto:{email}"><img src="assets/footer.svg" width="99%" alt="{profile['footer']['text']}"></a>
</p>
"""
    output_path.write_text(readme, encoding="utf-8")
    return output_path


def build_all() -> None:
    """Regenerate portrait, all SVGs, and README.md."""
    process_portrait()
    generate_hero()
    generate_cards()
    generate_activity()
    generate_projects()
    generate_stats_and_skills()
    generate_readme()


if __name__ == "__main__":
    build_all()
    print("Built all assets and README.md successfully.")
