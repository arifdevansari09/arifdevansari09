#!/usr/bin/env node
// Generates assets/contribution-grid.svg — a single-row GitHub-style
// contribution heatmap (53 weeks x 7 days) in the profile's cream/blue
// palette, with a snake that wanders a random path across the grid.
// Run daily by .github/workflows/update-profile.yml so it always shows fresh data.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const OWNER = process.env.PROFILE_OWNER || 'arifdevansari09';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fmt = (n) => n.toLocaleString('en-US');

const now = new Date();
const todayISO = iso(now);

// GitHub-style window: 53 whole weeks ending with the current week,
// starting on the Sunday on/before (today - 364 days).
const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
start.setUTCDate(start.getUTCDate() - 364);
start.setUTCDate(start.getUTCDate() - start.getUTCDay());

const url = `https://github.com/users/${OWNER}/contributions?from=${iso(start)}&to=${todayISO}`;
const res = await fetch(url, {
  headers: { 'User-Agent': 'Mozilla/5.0 (profile-readme-contributions)', Accept: 'text/html' },
});
if (!res.ok) throw new Error(`Contributions fetch failed: ${res.status}`);
const html = await res.text();

const idToDate = new Map();
for (const tag of html.match(/<td\b[^>]*>/g) || []) {
  const d = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(tag);
  const id = /id="(contribution-day-component-[^"]+)"/.exec(tag);
  if (d && id) idToDate.set(id[1], d[1]);
}

const countByDate = new Map();
for (const mt of html.matchAll(/<tool-tip\b[^>]*\bfor="(contribution-day-component-[^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
  const date = idToDate.get(mt[1]);
  if (!date) continue;
  const hit = /^([\d,]+) contributions? on /.exec(mt[2].trim());
  countByDate.set(date, hit ? Number(hit[1].replaceAll(',', '')) : 0);
}

const days = [];
for (let d = new Date(start); iso(d) <= todayISO; d.setUTCDate(d.getUTCDate() + 1)) {
  const key = iso(d);
  days.push({ date: key, count: countByDate.get(key) || 0 });
}
if (!days.length) throw new Error('No contribution data parsed');

const total = days.reduce((s, d) => s + d.count, 0);
const activeDays = days.filter((d) => d.count > 0).length;
const maxCount = days.reduce((mx, d) => Math.max(mx, d.count), 0) || 1;

let longest = 0;
let run = 0;
for (const d of days) {
  run = d.count > 0 ? run + 1 : 0;
  longest = Math.max(longest, run);
}

let current = 0;
let i = days.length - 1;
if (days[i] && days[i].count === 0) i -= 1; // today may not be over yet
while (i >= 0 && days[i].count > 0) { current += 1; i -= 1; }

let busiest = { date: '', count: 0 };
for (const d of days) if (d.count > busiest.count) busiest = d;
const b = busiest.date ? new Date(`${busiest.date}T00:00:00Z`) : null;
const busiestLabel = b ? `${MONTHS[b.getUTCMonth()]} ${b.getUTCDate()}` : '—';

// ---------- render ----------
const W = 980, H = 206;
const X0 = 24, Y0 = 64;
const CELL = 15.4, PITCH = 17.8;
const ROWS = 7;
const LEVELS = ['#E7DFCC', '#C7D7FB', '#86AAFA', '#3A6AF0', '#133CC7'];
const font = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
const mono = `font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"`;
const serif = `font-family="Georgia, 'Times New Roman', Times, serif"`;

const level = (count) => (count === 0 ? 0 : Math.max(1, Math.ceil((count / maxCount) * 4)));
const cx = (col) => (X0 + col * PITCH + CELL / 2).toFixed(1);
const cy = (row) => (Y0 + row * PITCH + CELL / 2).toFixed(1);

// Group cells into week columns; each column fades in as a wave.
const cols = [];
for (let idx = 0; idx < days.length; idx++) {
  const col = Math.floor(idx / 7);
  const row = idx % 7;
  const day = days[idx];
  const x = (X0 + col * PITCH).toFixed(1);
  const y = (Y0 + row * PITCH).toFixed(1);
  (cols[col] ||= []).push(
    `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="3.6" fill="${LEVELS[level(day.count)]}"/>`,
  );
}
const cells = cols.map((rects, col) =>
  `<g class="col-wave" style="animation-delay: ${(0.03 + col * 0.015).toFixed(3)}s">${rects.join('')}</g>`,
).join('\n    ');

// Month labels sit at the week column where each month starts.
const labels = [];
let prevX = -Infinity;
for (let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); iso(cur) <= todayISO; cur.setUTCMonth(cur.getUTCMonth() + 1)) {
  const firstOfMonth = new Date(Math.max(cur.getTime(), start.getTime()));
  const offsetDays = Math.round((firstOfMonth - start) / 86400000);
  const col = Math.floor(offsetDays / 7);
  const x = X0 + col * PITCH;
  if (x < prevX + 34) continue;
  prevX = x;
  labels.push(`<text x="${x.toFixed(1)}" y="56" ${font} font-size="10.5" fill="#777777">${MONTHS[cur.getUTCMonth()]}</text>`);
}

// Snake path: a random walk of straight runs across the grid.
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const pickDir = () => DIRS[Math.floor(Math.random() * DIRS.length)];
let sc = Math.floor(Math.random() * cols.length);
let sr = Math.floor(Math.random() * ROWS);
let dir = pickDir();
const pts = [[sc, sr]];
for (let s = 0; s < 60; s++) {
  const len = 3 + Math.floor(Math.random() * 9);
  const nc = Math.max(0, Math.min(cols.length - 1, sc + dir[0] * len));
  const nr = Math.max(0, Math.min(ROWS - 1, sr + dir[1] * len));
  if (nc === sc && nr === sr) {
    dir = pickDir();
    continue;
  }
  sc = nc;
  sr = nr;
  pts.push([sc, sr]);
  if (Math.random() < 0.55) dir = pickDir();
}
const snakePath = pts.map(([c, r], n) => `${n === 0 ? 'M' : 'L'} ${cx(c)} ${cy(r)}`).join(' ');

const SNAKE_DUR = '40s';
const BODY_SEGS = 7;
const GROW_EVERY = 3.5, GROW_CYCLE = 30;
const snakeCss = Array.from({ length: BODY_SEGS }, (_, k) => {
  const p = (((k + 1) * GROW_EVERY) / GROW_CYCLE) * 100;
  return `.seg${k} { animation: grow${k} ${GROW_CYCLE}s linear infinite; }
    @keyframes grow${k} {
      0%, ${(p - 0.01).toFixed(2)}% { opacity: 0; }
      ${p.toFixed(2)}%, 100% { opacity: 1; }
    }`;
}).join('\n    ');
const snakeSegs = Array.from({ length: BODY_SEGS }, (_, n) => `<g class="seg${n}">
      <animateMotion dur="${SNAKE_DUR}" begin="-${(0.12 * (n + 1)).toFixed(2)}s" repeatCount="indefinite" path="${snakePath}"/>
      <rect x="-4" y="-4" width="8" height="8" rx="2.2" fill="#133CC7"/>
    </g>`)
  .join('\n    ');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${W} ${H}"
     role="img" aria-label="GitHub contributions — last 12 months">
  <title>GitHub Contributions — last 12 months (${fmt(total)})</title>
  <style>
    .col-wave { animation: cellReveal 0.65s ease-out both; }
    @keyframes cellReveal {
      0% { opacity: 0.6; }
      100% { opacity: 1; }
    }
    .panel-ring { animation: panelRing 8s ease-in-out 1.2s infinite; }
    @keyframes panelRing {
      0%, 84%, 100% { stroke-opacity: 0; }
      89% { stroke-opacity: 0.7; }
      96% { stroke-opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
    ${snakeCss}
  </style>

  <rect x="0.5" y="0.5" width="979" height="${H - 1}" rx="16"
        fill="#F7F3E9" stroke="#1847DE" stroke-width="1"/>
  <rect class="panel-ring" x="0.5" y="0.5" width="979" height="${H - 1}" rx="16"
        fill="none" stroke="#1847DE" stroke-width="1.5"/>

  <!-- Header -->
  <rect x="24" y="20" width="4" height="14" rx="1" fill="#1847DE"/>
  <text x="38" y="31" ${font} font-size="13" font-weight="700"
        letter-spacing="2.4" fill="#18181F">GITHUB ACTIVITY</text>

  <!-- Inline scale legend -->
  <text x="606" y="29" ${font} font-size="9.5" fill="#777777">Less</text>
  ${LEVELS.map((fill, n) => `<rect x="${632 + n * 13}" y="20.5" width="9.5" height="9.5" rx="1.9" fill="${fill}"/>`).join('')}
  <text x="703" y="29" ${font} font-size="9.5" fill="#777777">More</text>

  <text x="956" y="29" text-anchor="end" ${mono} font-size="10" font-weight="600"
        letter-spacing="0.6" fill="#55555C">${fmt(total)} CONTRIBUTIONS (LAST 12M)</text>

  <!-- Month labels -->
  ${labels.join('\n  ')}

  <!-- Contribution cells -->
  <g>
    ${cells}
  </g>

  <!-- Snake -->
  <g>
    <g class="snake-head">
      <animateMotion dur="${SNAKE_DUR}" repeatCount="indefinite" path="${snakePath}"/>
      <rect x="-5.6" y="-5.6" width="11.2" height="11.2" rx="3" fill="#133CC7" stroke="#F7F3E9" stroke-width="1.6"/>
    </g>
    ${snakeSegs}
  </g>
</svg>
`;

const out = path.join(ROOT, 'assets', 'contribution-map.svg');
fs.writeFileSync(out, svg);
console.log(`contribution-map.svg: ${fmt(total)} total, ${activeDays}/${days.length} days, streak ${current} (longest ${longest}), busiest ${fmt(busiest.count)} on ${busiestLabel}, ${cols.length} weeks, snake ${pts.length} legs`);

// ---------- activity-card.svg : monthly bars + stats (restored from old design) ----------
const months = [];
for (let m = 11; m >= 0; m--) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1));
  months.push({ key: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`, label: MONTHS[d.getUTCMonth()], count: 0 });
}
const byMonth = new Map(months.map((m) => [m.key, m]));
for (const d of days) {
  const b = byMonth.get(d.date.slice(0, 7));
  if (b) b.count += d.count;
}
const maxMonth = months.reduce((mx, m) => Math.max(mx, m.count), 0) || 1;

const AW = 980, AH = 214;
const BX0 = 24, BX1 = 585;
const BASE_Y = 196, BAR_TOP = 122, BAR_W = 27;
const SLOT = (BX1 - BX0) / months.length;
const bars = months.map((m, n) => {
  const active = m.count > 0;
  const h = active ? Math.max(8, (m.count / maxMonth) * (BASE_Y - BAR_TOP)) : 2.5;
  const x = (BX0 + n * SLOT + (SLOT - BAR_W) / 2).toFixed(1);
  const y = (BASE_Y - h).toFixed(1);
  const fill = active ? (n === months.length - 1 ? '#133CC7' : '#1847DE') : '#E7DFCC';
  const delay = (0.9 + n * 0.06).toFixed(2);
  return `<rect class="bar" x="${x}" y="${y}" width="${BAR_W}" height="${h.toFixed(1)}" rx="3" fill="${fill}" style="animation-delay: ${delay}s"/>
  <text x="${(BX0 + n * SLOT + SLOT / 2).toFixed(1)}" y="208" text-anchor="middle" ${font} font-size="10" fill="#777777">${m.label}</text>`;
}).join('\n  ');

const statRow = (value, label, y, delay) => `<text class="fade" x="612" y="${y}" ${serif} font-size="24" font-weight="700" fill="#18181F" style="animation-delay: ${delay}s">${value}</text>
  <text class="fade" x="612" y="${y + 16}" ${font} font-size="10.5" fill="#777777" style="animation-delay: ${delay + 0.05}s">${label}</text>`;

const activitySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${AW} ${AH}"
     role="img" aria-label="GitHub activity — the last 12 months">
  <title>GitHub Activity — last 12 months (${fmt(total)} contributions)</title>
  <style>
    .bar { transform: scaleY(0); transform-box: fill-box; transform-origin: bottom;
           animation: barGrow 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    @keyframes barGrow { to { transform: scaleY(1); } }
    .fade { opacity: 0; animation: fadeIn 0.5s ease-out forwards; }
    @keyframes fadeIn { to { opacity: 1; } }
    .panel-ring { animation: panelRing 8s ease-in-out 1.2s infinite; }
    @keyframes panelRing {
      0%, 84%, 100% { stroke-opacity: 0; }
      89% { stroke-opacity: 0.7; }
      96% { stroke-opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transform: none !important; transition: none !important; } .fade { opacity: 1; } }
  </style>

  <rect x="0.5" y="0.5" width="${AW - 1}" height="${AH - 1}" rx="16"
        fill="#F7F3E9" stroke="#1847DE" stroke-width="1"/>
  <rect class="panel-ring" x="0.5" y="0.5" width="${AW - 1}" height="${AH - 1}" rx="16"
        fill="none" stroke="#1847DE" stroke-width="1.5"/>

  <!-- Header -->
  <rect x="24" y="20" width="4" height="14" rx="1" fill="#1847DE"/>
  <text x="38" y="31" ${font} font-size="13" font-weight="700"
        letter-spacing="2.4" fill="#18181F">THE LAST 12 MONTHS ON GITHUB</text>
  <text x="956" y="29" text-anchor="end" ${mono} font-size="10" font-weight="600"
        letter-spacing="0.6" fill="#55555C">GITHUB STATS</text>

  <!-- Headline total -->
  <text class="fade" x="24" y="112" ${serif} font-size="46" font-weight="700" fill="#18181F">${fmt(total)}<tspan font-size="17" fill="#777777"> contributions</tspan></text>

  <!-- Monthly bars -->
  <line x1="${BX0}" y1="${BASE_Y}" x2="${BX1}" y2="${BASE_Y}" stroke="#E5DEC9" stroke-width="1"/>
  ${bars}

  <!-- Stats column -->
  <line x1="592" y1="64" x2="592" y2="${BASE_Y}" stroke="#E5DEC9" stroke-width="1"/>
  ${statRow(fmt(current), 'current streak (days)', 86, 0.7)}
  <line x1="612" y1="108" x2="956" y2="108" stroke="#E5DEC9" stroke-width="1"/>
  ${statRow(`${fmt(activeDays)} / ${days.length}`, 'days with a commit', 134, 0.8)}
  <line x1="612" y1="154" x2="956" y2="154" stroke="#E5DEC9" stroke-width="1"/>
  ${statRow(fmt(busiest.count), `busiest day · ${busiestLabel}`, 182, 0.9)}
</svg>
`;

fs.writeFileSync(path.join(ROOT, 'assets', 'activity-card.svg'), activitySvg);
console.log(`activity-card.svg: bars for ${months.map((m) => `${m.label} ${m.count}`).join(', ')}`);
