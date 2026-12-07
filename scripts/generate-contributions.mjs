#!/usr/bin/env node
// Generates assets/contributions.svg from the public GitHub contribution calendar.
// Run daily by .github/workflows/update-projects.yml so it always shows fresh data.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const OWNER = process.env.PROFILE_OWNER || 'arifdevansari09';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fmt = (n) => n.toLocaleString('en-US');

const now = new Date();
const y = now.getUTCFullYear();
const m = now.getUTCMonth();
const start = new Date(Date.UTC(y, m - 11, 1));
const endOfMonth = new Date(Date.UTC(y, m + 1, 0));
const todayISO = iso(now);

const url = `https://github.com/users/${OWNER}/contributions?from=${iso(start)}&to=${iso(endOfMonth)}`;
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

const months = [];
for (let i = 0; i < 12; i++) {
  const md = new Date(Date.UTC(y, m - 11 + i, 1));
  months.push({ label: MONTHS[md.getUTCMonth()], month: md.getUTCMonth(), year: md.getUTCFullYear(), total: 0 });
}
for (const day of days) {
  const [yy, mm] = day.date.split('-').map(Number);
  const bucket = months.find((x) => x.year === yy && x.month === mm - 1);
  if (bucket) bucket.total += day.count;
}

const total = days.reduce((s, d) => s + d.count, 0);
const activeDays = days.filter((d) => d.count > 0).length;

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

const peakMonth = months.reduce((best, mo) => (mo.total > best.total ? mo : best), months[0]);
const maxMonth = peakMonth.total;

// ---------- render ----------
const W = 980, H = 340;
const plotX0 = 32, plotX1 = 648, baseY = 278, maxH = 116;
const slot = (plotX1 - plotX0) / 12;
const barW = 30;
const font = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
const serif = `font-family="Georgia, 'Times New Roman', Times, serif"`;

const bars = months.map((mo, idx) => {
  const cx = plotX0 + slot * idx + slot / 2;
  const x = cx - barW / 2;
  const h = mo.total === 0 ? 3 : Math.max(6, Math.round((mo.total / maxMonth) * maxH));
  const yTop = baseY - h;
  const isPeak = mo === peakMonth && mo.total > 0;
  const fill = mo.total === 0 ? '#E3DCCB' : isPeak ? '#1847DE' : '#191921';
  const radius = Math.min(4, h);
  const path = h <= 4
    ? `<rect x="${x}" y="${yTop}" width="${barW}" height="${h}" fill="${fill}"/>`
    : `<path d="M ${x} ${yTop + radius} Q ${x} ${yTop} ${x + radius} ${yTop} H ${x + barW - radius} Q ${x + barW} ${yTop} ${x + barW} ${yTop + radius} V ${baseY} H ${x} Z" fill="${fill}"/>`;
  const peakLabel = isPeak
    ? `<text x="${cx}" y="${yTop - 10}" text-anchor="middle" ${font} font-size="10.5" font-weight="700" letter-spacing="0.4" fill="#1847DE">${fmt(mo.total)}</text>`
    : '';
  const monthLabel = `<text x="${cx}" y="297" text-anchor="middle" ${font} font-size="10.5" fill="#7A776E">${mo.label}</text>`;
  const anim = `<g class="bar-in" style="animation-delay:${(idx * 0.05).toFixed(2)}s">${path}${peakLabel}</g>`;
  return `${anim}\n    ${monthLabel}`;
}).join('\n    ');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${W} ${H}"
     role="img" aria-label="GitHub contributions — last 12 months">
  <title>GitHub Contributions — last 12 months (${fmt(total)})</title>
  <style>
    .bar-in {
      animation: barRise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
      transform-box: fill-box;
      transform-origin: center bottom;
    }
    @keyframes barRise {
      0% { transform: scaleY(0.72); opacity: 0.75; }
      100% { transform: scaleY(1); opacity: 1; }
    }
    .panel-ring { animation: panelRing 8s ease-in-out 1s infinite; }
    @keyframes panelRing {
      0%, 84%, 100% { stroke-opacity: 0; }
      89% { stroke-opacity: 0.7; }
      96% { stroke-opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
  </style>

  <rect x="0.5" y="0.5" width="979" height="339" rx="16"
        fill="#F7F3E9" stroke="#E5DEC9" stroke-width="1"/>
  <rect class="panel-ring" x="0.5" y="0.5" width="979" height="339" rx="16"
        fill="none" stroke="#1847DE" stroke-width="1.5"/>

  <!-- Kicker -->
  <rect x="28" y="24" width="8" height="8" rx="1" fill="#1847DE"/>
  <text x="44" y="32" ${font} font-size="10.5" font-weight="700"
        letter-spacing="2.1" fill="#18181F">THE LAST 12 MONTHS ON GITHUB</text>
  <text x="952" y="32" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        font-size="10" font-weight="600" letter-spacing="0.6" fill="#77777C">@${OWNER.toUpperCase()}</text>

  <!-- Headline -->
  <text x="28" y="100" ${serif} font-size="44" font-weight="700" letter-spacing="-1" fill="#0E0E14">${fmt(total)}<tspan font-style="italic"> contributions</tspan></text>

  <!-- Bars -->
  <g>
    ${bars}
  </g>
  <line x1="${plotX0}" y1="${baseY}" x2="${plotX1}" y2="${baseY}" stroke="#D8D1C1" stroke-width="1"/>

  <!-- Stats -->
  <text x="700" y="118" ${serif} font-size="30" font-weight="700" fill="#0E0E14">${current}<tspan font-style="italic"> ${current === 1 ? 'day' : 'days'}</tspan></text>
  <text x="700" y="138" ${font} font-size="11" fill="#6B6B72">current streak · longest ${longest} ${longest === 1 ? 'day' : 'days'}</text>
  <line x1="700" y1="156" x2="952" y2="156" stroke="#DDD6C7" stroke-width="1"/>

  <text x="700" y="192" ${serif} font-size="26" font-weight="700" fill="#0E0E14">${fmt(activeDays)} / ${fmt(days.length)}</text>
  <text x="700" y="212" ${font} font-size="11" fill="#6B6B72">days with a contribution</text>
  <line x1="700" y1="230" x2="952" y2="230" stroke="#DDD6C7" stroke-width="1"/>

  <text x="700" y="266" ${serif} font-size="26" font-weight="700" fill="#0E0E14">${fmt(busiest.count)}</text>
  <text x="700" y="286" ${font} font-size="11" fill="#6B6B72">busiest day · ${busiestLabel}</text>

  <text x="952" y="324" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        font-size="9" letter-spacing="0.5" fill="#9A948A">UPDATED ${MONTHS[now.getUTCMonth()].toUpperCase()} ${now.getUTCDate()}, ${now.getUTCFullYear()}</text>
</svg>
`;

const out = path.join(ROOT, 'assets', 'contributions.svg');
fs.writeFileSync(out, svg);
console.log(`contributions.svg: ${fmt(total)} total, ${activeDays}/${days.length} days, streak ${current} (longest ${longest}), busiest ${fmt(busiest.count)} on ${busiestLabel}`);
