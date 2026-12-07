# GitHub Profile Setup & Maintenance Guide

This repository powers the animated editorial GitHub Profile README for **Arif Ansari** (`@arifdevansari09`). All visual sections are generated as lightweight, GitHub-compatible SVGs from central JSON configuration files and refreshed daily by GitHub Actions.

---

## Project Structure

```text
arifdevansari09/
├── README.md                      # Generated GitHub Profile README
├── README_SETUP.md                # Setup, customization & deployment guide
├── requirements.txt               # Python dependencies
├── data/
│   ├── profile.json               # Hero text, feature cards, skills & footer
│   ├── projects.json              # Featured projects & optional repo URLs
│   └── activity_cache.json        # Preserved last valid GitHub activity snapshot
├── reference/
│   ├── target-design.webp         # Visual design reference
│   └── profile-photo.webp         # Original supplied portrait
├── assets/
│   ├── profile-photo.png          # Processed monochrome halftone portrait
│   ├── hero.svg                   # Animated editorial hero banner
│   ├── build-card.svg             # Blue feature card
│   ├── explore-card.svg           # Red feature card
│   ├── learn-card.svg             # Yellow feature card
│   ├── github-activity.svg        # 53-week GitHub contribution calendar
│   ├── section-projects.svg       # Featured Projects section header
│   ├── project-patchguard.svg     # Project 1 card
│   ├── project-stock-ai.svg       # Project 2 card
│   ├── project-experiments.svg    # Project 3 card
│   ├── section-skills.svg         # Skills section label
│   ├── footer.svg                 # Centered editorial footer
│   └── skills/*.svg               # Individual rounded skill pill badges
├── scripts/
│   ├── config.py                  # Shared design palette, fonts, and helpers
│   ├── process_portrait.py        # Halftone portrait generator
│   ├── generate_hero.py           # Hero SVG generator
│   ├── generate_cards.py          # Feature card SVG generator
│   ├── generate_activity.py       # GitHub GraphQL/REST activity generator
│   ├── generate_projects.py       # Featured project card generator
│   ├── generate_stats.py          # Skill badges & footer generator
│   ├── build_all.py               # Full build orchestrator & README assembler
│   └── validate_assets.py         # XML/SVG, JSON & README integrity checker
├── tests/
│   ├── test_assets.py             # SVG, portrait, and README checks
│   └── test_data.py               # Config schema & API fallback tests
└── .github/workflows/
    └── update-profile.yml         # Daily automated refresh workflow
```

---

## Local Development

1. **Install dependencies** (Python 3.11+ recommended):
   ```bash
   python -m pip install -r requirements.txt
   ```
2. **Build all SVGs and `README.md`**:
   ```bash
   python -m scripts.build_all
   ```
3. **Validate assets and run unit tests**:
   ```bash
   python -m scripts.validate_assets
   python -m unittest discover -s tests -v
   ```

---

## Customizing Content

- **Hero, Feature Cards, Skills & Footer**: Edit `data/profile.json`.
  - Add a valid URL to a card's `"url"` field to make it clickable in `README.md`.
  - Add, remove, or reorder entries in `"skills"` and re-run `python -m scripts.build_all`.
- **Featured Projects**: Edit `data/projects.json`.
  - Leave `"url": ""` when a project does not yet have a public repository; `build_all.py` only wraps cards in `<a>` links when a non-empty URL is configured.

---

## GitHub Actions & `GH_TOKEN` Secret

The workflow [update-profile.yml](.github/workflows/update-profile.yml) runs daily at `02:15 UTC` and supports manual runs via **workflow_dispatch**.

To enable full 12-month contribution graph updates via the GitHub GraphQL API:

1. Generate a fine-grained or classic Personal Access Token with **`read:user`** (public profile/contribution read access).
2. In your GitHub repository (`arifdevansari09/arifdevansari09`), open **Settings → Secrets and variables → Actions**.
3. Click **New repository secret**:
   - **Name**: `GH_TOKEN`
   - **Secret**: paste your token (never commit tokens into code or JSON files).
4. Open the **Actions** tab → **Update GitHub Profile Assets** → **Run workflow** to verify.

If `GH_TOKEN` is absent or the API is temporarily unreachable, `scripts/generate_activity.py` falls back to public REST endpoints or preserves the last valid snapshot in `data/activity_cache.json`, never fabricating contribution counts.

---

## Deploying to GitHub (Manual Approval Step)

Nothing is pushed automatically. When you are ready to publish:

```bash
git status
git add .
git commit -m "feat: add editorial animated GitHub profile README"
git branch -M main
git remote add origin https://github.com/arifdevansari09/arifdevansari09.git
git push -u origin main
```
