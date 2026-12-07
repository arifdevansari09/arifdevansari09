#!/usr/bin/env node
// Regenerates the Featured Projects section from GitHub repos.
// Data source: projects.json (curated overrides) + public repo list (auto-includes new repos).

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const OWNER = process.env.PROFILE_OWNER || 'arifdevansari09';
const TOKEN = process.env.GITHUB_TOKEN || '';
const API = 'https://api.github.com';

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects.json'), 'utf8'));
const overrides = new Map((config.projects || []).map((p) => [p.repo, p]));
const exclude = new Set([...(config.exclude || []), OWNER]);

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'profile-projects-generator' };
if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

const xmlEsc = (s) => String(s)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&apos;');

function wrap(text, width = 38, maxLines = 2) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length <= width) line = (line + ' ' + w).trim();
    else if (lines.length < maxLines - 1) { lines.push(line); line = w; }
    else { line = (line + ' ' + w).trim(); }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) lines.length = maxLines;
  const last = lines.length - 1;
  if (lines[last].length > width) lines[last] = lines[last].slice(0, width - 1).trimEnd() + '…';
  return lines;
}

const ICONS = {
  monitor: `
    <rect x="26.5" y="33" width="21" height="14" rx="2" fill="#232B42"
          stroke="#9BB5FF" stroke-width="1.3"/>
    <path d="M 24 49.5 L 50 49.5" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="30" y="36.5" width="14" height="7" rx="1" fill="#3B6CF0" fill-opacity="0.45"/>`,
  shield: `
    <path d="M 37 29 L 47 33 L 47 41.5 C 47 48 42.5 52.5 37 54.5 C 31.5 52.5 27 48 27 41.5 L 27 33 Z"
          fill="#1D5DF2" fill-opacity="0.72" stroke="#7EB0FF" stroke-width="1.3"/>
    <text x="37" y="44.5" text-anchor="middle" font-family="ui-monospace, monospace"
          font-size="8.2" font-weight="700" fill="#FFFFFF">&lt;/&gt;</text>`,
  chart: `
    <rect x="26" y="45" width="4" height="8" rx="1" fill="#4B7CF9"/>
    <rect x="32.5" y="41" width="4" height="12" rx="1" fill="#6F9BFF"/>
    <rect x="39" y="36" width="4" height="17" rx="1" fill="#9EC0FF"/>
    <path d="M 26 42 L 33 36 L 38 38 L 46 30" fill="none" stroke="#FFFFFF"
          stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M 42.5 30 L 46 30 L 46 33.5" fill="none" stroke="#FFFFFF"
          stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`,
  gem: `
    <path d="M 37 27 L 47 34 L 44 49 L 37 55 L 30 49 L 27 34 Z"
          fill="#0FA968" fill-opacity="0.85" stroke="#6EE7B7" stroke-width="1.2"/>
    <path d="M 37 27 L 37 55 M 27 34 L 47 34 M 30 49 L 44 49" stroke="#053B26"
          stroke-width="0.9" stroke-opacity="0.55"/>`,
  code: `
    <path d="M 30 36 L 23 46 L 30 56" fill="none" stroke="#9EC0FF" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M 44 36 L 51 46 L 44 56" fill="none" stroke="#9EC0FF" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="41" y1="33" x2="35" y2="59" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>`,
};

const TAG_STYLE = {
  ACTIVE: ['#DCE4FA', '#1847DE'],
  'JAVA SPRING BOOT': ['#FCE4E4', '#B91C1C'],
  TYPESCRIPT: ['#FEF0C7', '#A16207'],
  JAVA: ['#FCE4E4', '#B91C1C'],
  PYTHON: ['#DBEAFE', '#1D4ED8'],
  JAVASCRIPT: ['#FEF9C3', '#854D0E'],
  HTML: ['#FFE4E6', '#BE123C'],
  CSS: ['#F3E8FF', '#7E22CE'],
};

function fitHeader(title, tag) {
  const RIGHT = 314;
  let titleFont = 14.6;
  let titleW = title.length * 7.8;
  let tagFont = 8.8;
  let pillW = Math.round(tag.length * 5.5 + 16);
  if (tag.length > 12) { tagFont = 8.0; pillW = Math.round(tag.length * 4.7 + 12); }
  let pillX = Math.round(76 + titleW + 6);
  if (pillX + pillW > RIGHT) {
    titleFont = 13.4;
    titleW = title.length * 7.15;
    pillX = Math.round(76 + titleW + 6);
  }
  if (pillX + pillW > RIGHT) pillX = RIGHT - pillW;
  if (pillX < 76 + titleW + 3) {
    titleFont = 12.8;
    titleW = title.length * 6.9;
    pillX = Math.round(76 + titleW + 6);
    if (pillX + pillW > RIGHT) pillX = RIGHT - pillW;
  }
  return { titleFont, tagFont, pillW, pillX };
}

function cardSvg({ title, tag, lines, icon, index }) {
  const [pillBg, pillFg] = TAG_STYLE[tag] || ['#EEEDE8', '#55555C'];
  const { titleFont, tagFont, pillW, pillX } = fitHeader(title, tag);
  const pillCx = (pillX + pillW / 2).toFixed(1);
  const delay = (index * 0.12).toFixed(2);
  const l1 = lines[0] || '';
  const l2 = lines[1] || '';
  const font = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
  const label = `${title} (${tag})`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 326 108"
     role="img" aria-label="${xmlEsc(label)}">
  <title>${xmlEsc(title)} — ${xmlEsc(tag)}</title>
  <style>
    .proj-card {
      animation: projIn 0.55s ease-out ${delay}s both;
    }
    .proj-arrow {
      animation: arrowNudge 3.2s ease-in-out ${delay}s infinite;
    }
    @keyframes projIn {
      0% { transform: translateY(3px); opacity: 0.94; }
      100% { transform: translateY(0); opacity: 1; }
    }
    @keyframes arrowNudge {
      0%, 100% { transform: translateX(0); }
      50% { transform: translateX(2.5px); }
    }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
  </style>

  <g transform="translate(4, 0)" class="proj-card">
    <rect x="0.5" y="0.5" width="317" height="107" rx="10"
          fill="#FAF6EC" stroke="#DDD6C7" stroke-width="1"/>

    <!-- Dark emblem box -->
    <rect x="14" y="22" width="54" height="54" rx="11" fill="#131826"/>
    <g transform="translate(4, 3)">${ICONS[icon] || ICONS.code}
    </g>

    <!-- Title and status pill -->
    <text x="76" y="40" ${font} font-size="${titleFont}"
          font-weight="700" fill="#18181F">${xmlEsc(title)}</text>
    <rect x="${pillX}" y="26" width="${pillW}" height="17" rx="8.5" fill="${pillBg}"/>
    <text x="${pillCx}" y="38.2" text-anchor="middle"
          ${font} font-size="${tagFont}" font-weight="700"
          letter-spacing="0.5" fill="${pillFg}">${xmlEsc(tag)}</text>

    <!-- Description -->
    <text x="76" y="58" ${font} font-size="11.8" fill="#55555C">${xmlEsc(l1)}</text>
    <text x="76" y="73" ${font} font-size="11.8" fill="#55555C">${xmlEsc(l2)}</text>

    <!-- Subtle trailing arrow -->
    <path d="M 297 52 L 304 52 M 301 49 L 304.5 52 L 301 55"
          fill="none" stroke="#55555C" stroke-width="1.4"
          stroke-linecap="round" stroke-linejoin="round" class="proj-arrow"/>
  </g>
</svg>
`;
}

function prettify(name) {
  return name.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

async function main() {
  const res = await fetch(`${API}/users/${OWNER}/repos?per_page=100&sort=pushed&direction=desc`, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const repos = await res.json();

  const byName = new Map(repos.map((r) => [r.name, r]));
  const keep = repos
    .filter((r) => !r.fork && !r.archived && !exclude.has(r.name))
    .map((r) => r.name);

  const ordered = [
    ...(config.projects || []).map((p) => p.repo).filter((n) => byName.has(n)),
    ...keep.filter((n) => !overrides.has(n)),
  ];

  const outDir = path.join(ROOT, 'assets', 'projects');
  fs.mkdirSync(outDir, { recursive: true });

  const cards = ordered.map((name, i) => {
    const repo = byName.get(name);
    const o = overrides.get(name) || {};
    const title = o.title || prettify(name);
    const tag = (o.tag || (repo.language ? repo.language.toUpperCase() : 'PROJECT')).toUpperCase();
    const lines = o.desc && o.desc.length
      ? o.desc.slice(0, 2)
      : wrap(repo.description || `${title} — open-source project on GitHub`);
    const icon = o.icon || 'code';

    const file = path.join(outDir, `${name}.svg`);
    fs.writeFileSync(file, cardSvg({ title, tag, lines, icon, index: i }));
    return { name, title, tag, file: `assets/projects/${name}.svg` };
  });

  for (const f of fs.readdirSync(outDir)) {
    if (f.endsWith('.svg') && !cards.some((c) => path.basename(c.file) === f)) {
      fs.unlinkSync(path.join(outDir, f));
    }
  }

  const rows = [];
  for (let i = 0; i < cards.length; i += 2) {
    const pair = cards.slice(i, i + 2);
    const imgs = pair.map((c) =>
      `<a href="https://github.com/${OWNER}/${c.name}"><img src="${c.file}" width="49.5%" alt="${xmlEsc(`${c.title} — ${c.tag}`)}"></a>`,
    ).join('');
    rows.push(`<p align="center">\n  ${imgs}\n</p>`);
  }

  const block = [
    '<!-- PROJECTS:START -->',
    '<!-- Generated by scripts/generate-projects.mjs from projects.json + GitHub repos. Do not edit by hand. -->',
    ...rows,
    '<!-- PROJECTS:END -->',
  ].join('\n');

  const readmePath = path.join(ROOT, 'README.md');
  const readme = fs.readFileSync(readmePath, 'utf8');
  const re = /<!-- PROJECTS:START -->[\s\S]*?<!-- PROJECTS:END -->/;
  if (!re.test(readme)) throw new Error('README.md markers not found');
  fs.writeFileSync(readmePath, readme.replace(re, block));

  console.log(`generated ${cards.length} project cards: ${cards.map((c) => c.title).join(', ')}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
