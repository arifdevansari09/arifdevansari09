#!/usr/bin/env node
// Renders assets/skills.svg: a 4-column grid of large skill tiles (logo + label).
// Logos are reused from assets/skills/*.svg; the tile list lives in skills.json.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills.json'), 'utf8'));

const COLS = 4;
const TW = 230, TH = 84, MX = 14;
const GX = (980 - MX * 2 - COLS * TW) / (COLS - 1);
const rows = Math.ceil(data.tiles.length / COLS);
const W = 980;
const H = rows * TH + (rows - 1) * 12;

const font = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
const xmlEsc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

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
  return `  <g transform="translate(${x}, ${y})">
    <rect x="0.5" y="0.5" width="${TW - 1}" height="${TH - 1}" rx="24"
          fill="#FAF6EC" stroke="#DDD6C7" stroke-width="1"/>
    <g transform="translate(1.4, -2) scale(2.2)">
      <g transform="translate(2, 3)">
      ${iconFor(tile.icon)}
      </g>
    </g>
    <text x="78" y="48" ${font} font-size="17" font-weight="600" fill="#18181F">${xmlEsc(tile.label)}</text>
  </g>`;
}).join('\n');

const labels = data.tiles.map((t) => t.label).join(', ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 ${W} ${H}"
     role="img" aria-label="Skills — ${xmlEsc(labels)}">
  <title>Skills — ${xmlEsc(labels)}</title>

${tiles}
</svg>
`;

fs.writeFileSync(path.join(ROOT, 'assets', 'skills.svg'), svg);
console.log(`skills.svg: ${data.tiles.length} tiles (${W}x${H})`);
