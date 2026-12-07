"""Fetch real GitHub profile/contribution data and render assets/github-activity.svg."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from scripts.config import (
    ACTIVITY_CACHE_PATH,
    ASSETS_DIR,
    CANVAS_WIDTH,
    FONTS,
    PALETTE,
    esc,
    load_json,
    load_profile,
    reduced_motion_css,
    save_json,
    write_svg,
)

GITHUB_REST_API = "https://api.github.com"
GITHUB_GRAPHQL_API = "https://api.github.com/graphql"

LEVEL_MAP: dict[str, int] = {
    "NONE": 0,
    "FIRST_QUARTILE": 1,
    "SECOND_QUARTILE": 2,
    "THIRD_QUARTILE": 3,
    "FOURTH_QUARTILE": 4,
}

GRAPHQL_QUERY = """
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
""".strip()


def _http_json(
    url: str,
    *,
    method: str = "GET",
    payload: dict[str, Any] | None = None,
    token: str | None = None,
    timeout: int = 15,
) -> dict[str, Any] | list[Any]:
    """Perform a standard-library HTTP JSON request with clean headers."""
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "arifdevansari09-profile-generator",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    if data is not None:
        headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _count_to_level(count: int, max_count: int) -> int:
    """Map an integer activity count to a 0-4 quartile intensity level."""
    if count <= 0:
        return 0
    if max_count <= 1:
        return 2
    ratio = count / max_count
    if ratio <= 0.25:
        return 1
    if ratio <= 0.50:
        return 2
    if ratio <= 0.75:
        return 3
    return 4


def _build_empty_weeks(today: date | None = None, num_weeks: int = 53) -> list[dict[str, Any]]:
    """Construct a 53-week calendar grid ending on today with zero counts."""
    end = today or datetime.now(timezone.utc).date()
    # Align Sunday-based GitHub calendar columns
    days_since_sunday = (end.weekday() + 1) % 7
    current_sunday = end - timedelta(days=days_since_sunday)
    start_sunday = current_sunday - timedelta(weeks=num_weeks - 1)

    weeks: list[dict[str, Any]] = []
    for w in range(num_weeks):
        days = []
        for d in range(7):
            day_date = start_sunday + timedelta(days=w * 7 + d)
            if day_date > end:
                continue
            days.append(
                {
                    "date": day_date.isoformat(),
                    "contributionCount": 0,
                    "level": 0,
                }
            )
        weeks.append({"contributionDays": days})
    return weeks


def fetch_github_activity(
    username: str,
    token: str | None = None,
    cache_path: Path = ACTIVITY_CACHE_PATH,
) -> dict[str, Any]:
    """Fetch real contribution data via GraphQL (if token) or REST public fallback.

    Never invents contribution counts. Preserves previous valid cache on failure.
    """
    auth_token = token or os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")

    # 1. Try authenticated GraphQL contribution calendar when token is available
    if auth_token:
        try:
            gql = _http_json(
                GITHUB_GRAPHQL_API,
                method="POST",
                payload={"query": GRAPHQL_QUERY, "variables": {"login": username}},
                token=auth_token,
            )
            if isinstance(gql, dict) and not gql.get("errors"):
                cal = (
                    gql.get("data", {})
                    .get("user", {})
                    .get("contributionsCollection", {})
                    .get("contributionCalendar", {})
                )
                raw_weeks = cal.get("weeks", [])
                if raw_weeks:
                    weeks = []
                    for wk in raw_weeks[-53:]:
                        days = [
                            {
                                "date": day["date"],
                                "contributionCount": int(day["contributionCount"]),
                                "level": LEVEL_MAP.get(day.get("contributionLevel", "NONE"), 0),
                            }
                            for day in wk.get("contributionDays", [])
                        ]
                        weeks.append({"contributionDays": days})

                    data = {
                        "username": username,
                        "source": "graphql",
                        "status": "ok",
                        "fetched_at": datetime.now(timezone.utc).isoformat(),
                        "total_contributions": int(cal.get("totalContributions", 0)),
                        "weeks": weeks,
                    }
                    save_json(cache_path, data)
                    return data
        except (urllib.error.URLError, TimeoutError, KeyError, ValueError, json.JSONDecodeError):
            pass

    # 2. Try unauthenticated REST API (/users/{username} + /events/public)
    try:
        user_info = _http_json(f"{GITHUB_REST_API}/users/{username}", token=auth_token)
        events = _http_json(
            f"{GITHUB_REST_API}/users/{username}/events/public?per_page=100",
            token=auth_token,
        )
        if isinstance(user_info, dict):
            counts_by_day: dict[str, int] = {}
            if isinstance(events, list):
                for ev in events:
                    created = ev.get("created_at", "")
                    if len(created) >= 10:
                        day_key = created[:10]
                        counts_by_day[day_key] = counts_by_day.get(day_key, 0) + 1

            max_c = max(counts_by_day.values(), default=0)
            weeks = _build_empty_weeks()
            for wk in weeks:
                for day in wk["contributionDays"]:
                    c = counts_by_day.get(day["date"], 0)
                    day["contributionCount"] = c
                    day["level"] = _count_to_level(c, max_c)

            data = {
                "username": username,
                "source": "rest_public",
                "status": "partial_public",
                "fetched_at": datetime.now(timezone.utc).isoformat(),
                "public_repos": int(user_info.get("public_repos", 0)),
                "followers": int(user_info.get("followers", 0)),
                "recent_public_events": sum(counts_by_day.values()),
                "weeks": weeks,
            }
            save_json(cache_path, data)
            return data
    except (urllib.error.URLError, TimeoutError, KeyError, ValueError, json.JSONDecodeError):
        pass

    # 3. Preserve previous valid cached data if present
    if cache_path.exists():
        cached = load_json(cache_path)
        if cached.get("weeks"):
            cached["status"] = "cached_fallback"
            return cached

    # 4. Honest empty fallback when no network and no cache
    return {
        "username": username,
        "source": "fallback",
        "status": "unavailable",
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "weeks": _build_empty_weeks(),
    }


def _month_labels(weeks: list[dict[str, Any]]) -> list[tuple[int, str]]:
    """Return (week_index, month_abbr) pairs where a new month begins."""
    labels: list[tuple[int, str]] = []
    last_month = ""
    for idx, wk in enumerate(weeks):
        days = wk.get("contributionDays", [])
        if not days:
            continue
        first_day = days[0]["date"]
        try:
            dt = datetime.strptime(first_day, "%Y-%m-%d")
        except ValueError:
            continue
        abbr = dt.strftime("%b")
        if abbr != last_month:
            # Avoid overlapping month label too close to previous label
            if not labels or (idx - labels[-1][0]) >= 3:
                labels.append((idx, abbr))
                last_month = abbr
    return labels


def render_activity_svg(data: dict[str, Any]) -> str:
    """Render the GitHub contribution graph SVG from real or fallback data."""
    width = CANVAS_WIDTH
    height = 112
    weeks = data.get("weeks", [])[-53:]
    username = esc(data.get("username", "arifdevansari09"))
    source = data.get("source", "fallback")
    status = data.get("status", "unavailable")

    if source == "graphql":
        total = int(data.get("total_contributions", 0))
        right_label = f"{total} CONTRIBUTIONS (LAST 12M)"
    elif source == "rest_public":
        repos = int(data.get("public_repos", 0))
        events = int(data.get("recent_public_events", 0))
        right_label = f"@{username} • {repos} REPOS • {events} RECENT EVENTS"
    elif status == "cached_fallback":
        right_label = f"@{username} • CACHED SNAPSHOT"
    else:
        right_label = f"@{username} • DATA UNAVAILABLE"

    grid_x = 14
    grid_y = 38
    cell_w = 14.5
    cell_h = 7.2
    step_x = 18.0
    step_y = 9.4

    month_svg_parts = []
    for wk_idx, abbr in _month_labels(weeks):
        mx = grid_x + wk_idx * step_x
        month_svg_parts.append(
            f'<text x="{mx:.1f}" y="32" font-family="{FONTS["sans"]}" font-size="8.8" '
            f'fill="{PALETTE["grey"]}">{esc(abbr)}</text>'
        )

    levels = PALETTE["contrib_levels"]
    squares_parts = []
    for w_idx, wk in enumerate(weeks):
        x = grid_x + w_idx * step_x
        delay = min(w_idx * 0.015, 0.8)
        col_cells = []
        for d_idx, day in enumerate(wk.get("contributionDays", [])[:7]):
            y = grid_y + d_idx * step_y
            lvl = max(0, min(4, int(day.get("level", 0))))
            color = levels[lvl]
            count = int(day.get("contributionCount", 0))
            day_str = esc(day.get("date", ""))
            col_cells.append(
                f'<rect x="{x:.1f}" y="{y:.1f}" width="{cell_w}" height="{cell_h}" rx="1.8" '
                f'fill="{color}"><title>{day_str}: {count} contribution(s)</title></rect>'
            )
        squares_parts.append(
            f'<g class="col-wave" style="animation-delay: {delay:.3f}s">'
            + "".join(col_cells)
            + "</g>"
        )

    # Compact inline legend positioned neatly left of the right-hand label
    legend_x = 640
    legend_y = 19.5
    legend_cells = "".join(
        f'<rect x="{legend_x + 25 + i * 11.5}" y="{legend_y - 7}" width="8" height="8" rx="1.6" fill="{c}"/>'
        for i, c in enumerate(levels)
    )

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 {width} {height}"
     role="img" aria-label="GitHub Activity for @{username}">
  <title>GitHub Activity — @{username}</title>
  <style>
    .col-wave {{
      animation: cellReveal 0.65s ease-out both;
    }}
    @keyframes cellReveal {{
      0% {{ opacity: 0.72; }}
      100% {{ opacity: 1; }}
    }}
    {reduced_motion_css()}
  </style>

  <rect x="0.5" y="0.5" width="{width - 1}" height="{height - 1}" rx="12"
        fill="{PALETTE['cream']}" stroke="#E5DEC9" stroke-width="1"/>

  <!-- Header -->
  <rect x="14" y="10" width="3" height="12" rx="1" fill="{PALETTE['blue_primary']}"/>
  <text x="25" y="19.5" font-family="{FONTS['sans']}" font-size="10.5" font-weight="700"
        letter-spacing="2.1" fill="{PALETTE['ink']}">GITHUB ACTIVITY</text>

  <!-- Inline scale legend -->
  <text x="{legend_x}" y="{legend_y}" font-family="{FONTS['sans']}" font-size="8.2"
        fill="{PALETTE['grey']}">Less</text>
  {legend_cells}
  <text x="{legend_x + 85}" y="{legend_y}" font-family="{FONTS['sans']}" font-size="8.2"
        fill="{PALETTE['grey']}">More</text>

  <text x="{width - 16}" y="19.5" text-anchor="end" font-family="{FONTS['mono']}"
        font-size="8.8" font-weight="600" letter-spacing="0.6" fill="{PALETTE['ink_muted']}">{esc(right_label)}</text>

  <!-- Month labels -->
  {"".join(month_svg_parts)}

  <!-- Contribution squares -->
  {"".join(squares_parts)}
</svg>"""


def generate_activity(
    output_path: Path = ASSETS_DIR / "github-activity.svg",
    cache_path: Path = ACTIVITY_CACHE_PATH,
) -> Path:
    """Fetch GitHub activity and write assets/github-activity.svg."""
    profile = load_profile()
    username = profile["github"]["username"]
    data = fetch_github_activity(username=username, cache_path=cache_path)
    svg = render_activity_svg(data)
    return write_svg(output_path, svg)


if __name__ == "__main__":
    out = generate_activity()
    print(f"Generated {out}")
