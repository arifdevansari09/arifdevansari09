#!/usr/bin/env node
// Generates assets/contributions.svg — a large GitHub-style contribution
// heatmap (two stacked half-year blocks) in the profile's cream/blue palette,
// with a little snake that crawls through the grid on a loop.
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
// The year is split into two ~half-year blocks stacked vertically so each
// square can be about twice as large at the same 980px canvas width.
const W = 980;
const WEEK_COLS = 53;
const BLOCK_A_COLS = 27;
const BLOCK_B_COLS = WEEK_COLS - BLOCK_A_COLS;

const X0 = 24;
const CELL = 30.5, COL_PITCH = 35, ROW_PITCH = 32.5;
const Y0A = 66, Y0B = 318;
const LABEL_YA = 58, LABEL_YB = 310;
const BLOCK_H = 6 * ROW_PITCH + CELL; // 225.5
const H = Math.round(Y0B + BLOCK_H + 18); // 562
const LEVELS = ['#EAE4D7', '#C7D7FB', '#86AAFA', '#3A6AF0', '#133CC7'];
const font = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
const mono = `font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"`;

const level = (count) => (count === 0 ? 0 : Math.max(1, Math.ceil((count / maxCount) * 4)));
const weekBlock = (col) => (col < BLOCK_A_COLS ? { x: col, y0: Y0A } : { x: col - BLOCK_A_COLS, y0: Y0B });
const cellX = (col) => {
  const { x } = weekBlock(col);
  return X0 + x * COL_PITCH + CELL / 2;
};
const cellY = (row, y0) => y0 + row * ROW_PITCH + CELL / 2;

// Group cells into week columns; each column fades in as a wave.
const cols = [];
for (let idx = 0; idx < days.length; idx++) {
  const col = Math.floor(idx / 7);
  const row = idx % 7;
  const day = days[idx];
  const { x, y0 } = weekBlock(col);
  const px = (X0 + x * COL_PITCH).toFixed(1);
  const py = (y0 + row * ROW_PITCH).toFixed(1);
  (cols[col] ||= []).push(
    `<rect x="${px}" y="${py}" width="${CELL}" height="${CELL}" rx="5.5" fill="${LEVELS[level(day.count)]}"/>`,
  );
}
const cells = cols.map((rects, col) =>
  `<g class="col-wave" style="animation-delay: ${(0.03 + col * 0.015).toFixed(3)}s">${rects.join('')}</g>`,
).join('\n    ');

// Month labels sit at the week column where each month starts.
const labelFor = (x, y, text) =>
  `<text x="${x.toFixed(1)}" y="${y}" ${font} font-size="11" fill="#777777">${text}</text>`;
const labels = [];
const prevX = { A: -Infinity, B: -Infinity };
for (let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); iso(cur) <= todayISO; cur.setUTCMonth(cur.getUTCMonth() + 1)) {
  const firstOfMonth = new Date(Math.max(cur.getTime(), start.getTime()));
  const offsetDays = Math.round((firstOfMonth - start) / 86400000);
  const col = Math.floor(offsetDays / 7);
  const block = col < BLOCK_A_COLS ? 'A' : 'B';
  const x = X0 + (block === 'A' ? col : col - BLOCK_A_COLS) * COL_PITCH;
  if (x < prevX[block] + 52) continue;
  prevX[block] = x;
  labels.push(labelFor(x, block === 'A' ? LABEL_YA : LABEL_YB, MONTHS[cur.getUTCMonth()]));
}

// Snake path: serpentine through block A, drop into block B, serpentine again.
const lastA = BLOCK_A_COLS - 1;
const lastB = BLOCK_B_COLS - 1;
let snakePath = `M ${cellX(0)} ${cellY(0, Y0A)}`;
for (let row = 0; row < 7; row++) {
  const endCol = row % 2 === 0 ? lastA : 0;
  snakePath += ` L ${cellX(endCol)} ${cellY(row, Y0A)}`;
  if (row < 6) snakePath += ` L ${cellX(endCol)} ${cellY(row + 1, Y0A)}`;
}
snakePath += ` L ${cellX(BLOCK_A_COLS + lastB)} ${cellY(0, Y0B)}`;
for (let row = 0; row < 7; row++) {
  const endCol = row % 2 === 0 ? BLOCK_A_COLS : BLOCK_A_COLS + lastB;
  snakePath += ` L ${cellX(endCol)} ${cellY(row, Y0B)}`;
  if (row < 6) snakePath += ` L ${cellX(endCol)} ${cellY(row + 1, Y0B)}`;
}

const SNAKE_DUR = '45s';
const snakeSegs = [0.12, 0.24, 0.36, 0.48, 0.6]
  .map((t, n) => `<g class="snake-seg">
      <animateMotion dur="${SNAKE_DUR}" begin="-${t}s" repeatCount="indefinite" path="${snakePath}"/>
      <rect x="-8" y="-8" width="16" height="16" rx="4.5" fill="#1847DE" opacity="${(0.62 - n * 0.11).toFixed(2)}"/>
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
  </style>

  <rect x="0.5" y="0.5" width="979" height="${H - 1}" rx="16"
        fill="#F7F3E9" stroke="#E5DEC9" stroke-width="1"/>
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
      <rect x="-13" y="-13" width="26" height="26" rx="7" fill="#1847DE" opacity="0.16"/>
      <rect x="-9.5" y="-9.5" width="19" height="19" rx="5" fill="#1847DE" stroke="#F7F3E9" stroke-width="2"/>
    </g>
    ${snakeSegs}
  </g>
</svg>
`;

const out = path.join(ROOT, 'assets', 'activity-heatmap.svg');
fs.writeFileSync(out, svg);
console.log(`activity-heatmap.svg: ${fmt(total)} total, ${activeDays}/${days.length} days, streak ${current} (longest ${longest}), busiest ${fmt(busiest.count)} on ${busiestLabel}, ${cols.length} weeks, ${W}x${H}`);
