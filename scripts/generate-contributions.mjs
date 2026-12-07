#!/usr/bin/env node
// Generates assets/contributions.svg — a GitHub-style contribution heatmap
// (53 weeks x 7 days) in the profile's cream/blue palette.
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
const W = 980, H = 112;
const X0 = 14, Y0 = 38;
const CELL_W = 14.5, CELL_H = 7.2, COL_PITCH = 18, ROW_PITCH = 9.4;
const LEVELS = ['#EAE4D7', '#C7D7FB', '#86AAFA', '#3A6AF0', '#133CC7'];
const font = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
const mono = `font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"`;

const level = (count) => (count === 0 ? 0 : Math.max(1, Math.ceil((count / maxCount) * 4)));

// Group cells into week columns; each column fades in as a wave.
const cols = [];
for (let idx = 0; idx < days.length; idx++) {
  const col = Math.floor(idx / 7);
  const row = idx % 7;
  const day = days[idx];
  const x = (X0 + col * COL_PITCH).toFixed(1);
  const y = (Y0 + row * ROW_PITCH).toFixed(1);
  (cols[col] ||= []).push(
    `<rect x="${x}" y="${y}" width="${CELL_W}" height="${CELL_H}" rx="1.8" fill="${LEVELS[level(day.count)]}"/>`,
  );
}
const cells = cols.map((rects, col) =>
  `<g class="col-wave" style="animation-delay: ${(0.03 + col * 0.015).toFixed(3)}s">${rects.join('')}</g>`,
).join('\n    ');

// Month labels sit at the column where each month starts.
const labels = [];
let prevX = -Infinity;
for (let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); iso(cur) <= todayISO; cur.setUTCMonth(cur.getUTCMonth() + 1)) {
  const firstOfMonth = new Date(Math.max(cur.getTime(), start.getTime()));
  const offsetDays = Math.round((firstOfMonth - start) / 86400000);
  const col = Math.floor(offsetDays / 7);
  const x = X0 + col * COL_PITCH;
  if (x < prevX + 34) continue;
  prevX = x;
  labels.push(`<text x="${x.toFixed(1)}" y="32" ${font} font-size="8.8" fill="#777777">${MONTHS[cur.getUTCMonth()]}</text>`);
}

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
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
  </style>

  <rect x="0.5" y="0.5" width="979" height="111" rx="12"
        fill="#F7F3E9" stroke="#E5DEC9" stroke-width="1"/>
  <rect class="panel-ring" x="0.5" y="0.5" width="979" height="111" rx="12"
        fill="none" stroke="#1847DE" stroke-width="1.5"/>

  <!-- Header -->
  <rect x="14" y="10" width="3" height="12" rx="1" fill="#1847DE"/>
  <text x="25" y="19.5" ${font} font-size="10.5" font-weight="700"
        letter-spacing="2.1" fill="#18181F">GITHUB ACTIVITY</text>

  <!-- Inline scale legend -->
  <text x="640" y="19.5" ${font} font-size="8.2" fill="#777777">Less</text>
  ${LEVELS.map((fill, n) => `<rect x="${665 + n * 11.5}" y="12.5" width="8" height="8" rx="1.6" fill="${fill}"/>`).join('')}
  <text x="725" y="19.5" ${font} font-size="8.2" fill="#777777">More</text>

  <text x="964" y="19.5" text-anchor="end" ${mono} font-size="8.8" font-weight="600"
        letter-spacing="0.6" fill="#55555C">${fmt(total)} CONTRIBUTIONS (LAST 12M)</text>

  <!-- Month labels -->
  ${labels.join('\n  ')}

  <!-- Contribution cells -->
  <g>
    ${cells}
  </g>
</svg>
`;

const out = path.join(ROOT, 'assets', 'contributions.svg');
fs.writeFileSync(out, svg);
console.log(`contributions.svg: ${fmt(total)} total, ${activeDays}/${days.length} days, streak ${current} (longest ${longest}), busiest ${fmt(busiest.count)} on ${busiestLabel}, ${cols.length} weeks`);
