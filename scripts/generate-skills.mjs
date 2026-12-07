#!/usr/bin/env node
// Renders assets/skills.svg (4x2 logo tiles) and assets/tech-stack.svg
// (six resume category cards with skill chips). Data lives in skills.json.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));

const SANS = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
const MONO = `font-family="ui-monospace, SFMono-Regular, Menlo, monospace"`;
const xmlEsc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// ---------- skills.svg : big logo tiles ----------
const COLS = 5;
const TW = 176, TH = 66, MX = 14;
const GX = (980 - MX * 2 - COLS * TW) / (COLS - 1);
const rows = Math.ceil(data.tiles.length / COLS);
const W = 980;
const H = rows * TH + (rows - 1) * 12;

function iconFor(name) {
  const file = path.join(ROOT, 'assets', 'skills', `${name}.svg`);
  const badge = fs.readFileSync(file, 'utf8');
  const m = /<g transform="translate\(2, 3\)">\s*([\s\S]*?)<\/g>/.exec(badge);
  if (!m) throw new Error(`icon group not found in ${file}`);
  return m[1].trim();
}

const tiles = data.tiles.map((tile, i) => {
  const x = +(MX + (i % COLS) * (TW + GX)).toFixed(2);
  const y = Math.floor(i / COLS) * (TH + 12);
  const delay = (i * 0.06).toFixed(2);
  const pulse = (0.3 + i * 0.35).toFixed(2);
  return `  <g transform="translate(${x}, ${y})">
    <g class="tile-pulse" style="animation-delay: ${pulse}s">
    <g class="tile-in" style="animation-delay: ${delay}s">
    <rect x="0.5" y="0.5" width="${TW - 1}" height="${TH - 1}" rx="20"
          fill="#FAF6EC" stroke="#DDD6C7" stroke-width="1"/>
    <g transform="translate(-6.3, -5) scale(1.9)">
      <g transform="translate(2, 3)">
      ${iconFor(tile.icon)}
      </g>
    </g>
    <text x="56" y="38" ${SANS} font-size="15" font-weight="600" fill="#18181F">${xmlEsc(tile.label)}</text>
    </g>
    </g>
  </g>`;
}).join('\n');

const labels = data.tiles.map((t) => t.label).join(', ');
fs.writeFileSync(path.join(ROOT, 'assets', 'skills.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${W} ${H}"
     role="img" aria-label="Skills — ${xmlEsc(labels)}">
  <title>Skills — ${xmlEsc(labels)}</title>
  <style>
    .tile-in { animation: tileIn 0.85s cubic-bezier(0.22, 1, 0.36, 1) both; }
    @keyframes tileIn {
      0% { opacity: 0; transform: translateY(5px); filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
      55% { opacity: 1; transform: translateY(0); filter: drop-shadow(0 0 9px rgba(24,71,222,0.55)); }
      100% { opacity: 1; transform: translateY(0); filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
    }
    .tile-pulse { animation: hoverPulse 6s ease-in-out infinite; }
    @keyframes hoverPulse {
      0%, 82%, 100% { transform: translateY(0); filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
      87% { transform: translateY(-3px); filter: drop-shadow(0 6px 12px rgba(24,71,222,0.5)); }
      94% { transform: translateY(0); filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  </style>

${tiles}
</svg>
`);

// ---------- tech-stack.svg : resume category cards ----------
// Approximate 11px 500-widths; the audit harness confirms real getBBox fits.
const charW = (ch) => {
  if (ch === ' ') return 3.3;
  if ('MW@#%&'.includes(ch)) return 9.6;
  if ('mw'.includes(ch)) return 9.8;
  if (ch === '/' || ch === '(' || ch === ')') return 4.6;
  if (/[A-Z0-9]/.test(ch)) return 7.6;
  return 6.25;
};
const textW = (s) => [...s].reduce((w, ch) => w + charW(ch), 0);

const C3 = 3, CW = 308, CMX = 14, CGX = 14, CH = 152, CGY = 14, CY0 = 48;
const PAD = 16, CHIP_H = 21, CHIP_GAP = 6, ROW_STEP = 28, CHIP_Y0 = 36;

function wrapChips(items, innerW) {
  const rows = [];
  let row = [], used = 0;
  for (const item of items) {
    const w = Math.ceil(textW(item)) + 22;
    const add = row.length ? CHIP_GAP + w : w;
    if (row.length && used + add > innerW) {
      rows.push(row); row = []; used = 0;
    }
    row.push({ label: item, w });
    used += row.length > 1 ? CHIP_GAP + w : w;
  }
  if (row.length) rows.push(row);
  return rows;
}

const totalSkills = data.categories.reduce((n, c) => n + c.items.length, 0);
const cards = data.categories.map((cat, i) => {
  const x = CMX + (i % C3) * (CW + CGX);
  const y = CY0 + Math.floor(i / C3) * (CH + CGY);
  const idx = String(i + 1).padStart(2, '0');
  const rows = wrapChips(cat.items, CW - PAD * 2);

  const chips = rows.map((row, r) => {
    let cx = PAD;
    const cy = CHIP_Y0 + r * ROW_STEP;
    return row.map((chip) => {
      const g = `    <g class="chip" transform="translate(${cx}, ${cy})">
      <rect x="0.5" y="0.5" width="${chip.w - 1}" height="${CHIP_H - 1}" rx="10.5" fill="#FFFFFF" stroke="#E7E0D0"/>
      <text x="11" y="14.5" ${SANS} font-size="11" font-weight="500" fill="#2E2E38">${xmlEsc(chip.label)}</text>
    </g>`;
      cx += chip.w + CHIP_GAP;
      return g;
    }).join('\n');
  }).join('\n');

  return `  <g transform="translate(${x}, ${y})">
    <rect x="0.5" y="0.5" width="${CW - 1}" height="${CH - 1}" rx="14" fill="#FBF7EC" stroke="#E5DEC9"/>
    <text x="${PAD}" y="22" ${MONO} font-size="10" fill="#1847DE" fill-opacity="0.75">${idx}</text>
    <text x="${PAD + 18}" y="22" ${SANS} font-size="12.5" font-weight="700" letter-spacing="1.2" fill="#1847DE">${xmlEsc(cat.name.toUpperCase())}</text>
    <text x="${CW - PAD}" y="22" text-anchor="end" ${MONO} font-size="10" fill="#8E8676">${cat.items.length}</text>
${chips}
  </g>`;
}).join('\n');

const stackH = CY0 + Math.ceil(data.categories.length / C3) * CH + (Math.ceil(data.categories.length / C3) - 1) * CGY + 2;
fs.writeFileSync(path.join(ROOT, 'assets', 'tech-stack.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${W} ${stackH}"
     role="img" aria-label="Tech Stack — ${xmlEsc(data.categories.map((c) => c.name).join(', '))}">
  <title>Tech Stack — ${xmlEsc(data.categories.map((c) => c.name).join(', '))}</title>

  <rect x="14" y="12" width="9" height="9" rx="1" fill="#1847DE"/>
  <text x="30" y="21" ${SANS} font-size="15" font-weight="700" letter-spacing="1.2" fill="#18181F">TECH STACK</text>
  <text x="966" y="21" text-anchor="end" ${MONO} font-size="10.5" fill="#6F6858">RESUME · ${data.categories.length} DOMAINS · ${totalSkills} SKILLS</text>
  <line x1="14" y1="36" x2="966" y2="36" stroke="#E5DEC9" stroke-width="1"/>

${cards}
</svg>
`);

console.log(`skills.svg: ${data.tiles.length} tiles (${W}x${H})`);
console.log(`tech-stack.svg: ${data.categories.length} cards, ${totalSkills} chips (${W}x${stackH})`);
