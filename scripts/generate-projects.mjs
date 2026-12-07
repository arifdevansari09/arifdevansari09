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

function wrap(text, width = 50, maxLines = 2) {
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

// 30x30 monoline glyphs, drawn in brand blue on a soft cream chip.
const ICONS = {
  monitor: `
    <rect x="3.5" y="5" width="23" height="15.5" rx="2.5"/>
    <path d="M11 26 H19 M15 20.5 V26"/>
    <path d="M7.5 10.5 H14" stroke-opacity="0.55"/>`,
  shield: `
    <path d="M15 3.5 L25.5 8 V14.5 C25.5 20.8 21.2 24.8 15 27 C8.8 24.8 4.5 20.8 4.5 14.5 V8 Z"/>
    <path d="M11.5 11.5 L8.8 14.5 L11.5 17.5 M18.5 11.5 L21.2 14.5 L18.5 17.5"/>`,
  chart: `
    <path d="M6 24.5 V18.5 M12 24.5 V12.5 M18 24.5 V16 M24 24.5 V7.5" stroke-width="2.2"/>
    <path d="M6.5 14 L13.5 8.5 L18.5 11 L25 4.5"/>
    <path d="M20.5 4.5 H25 V9"/>`,
  gem: `
    <path d="M10.5 4 H19.5 L26 11 L15 26.5 L4 11 Z"/>
    <path d="M4 11 H26 M10.5 4 L12.7 11 L15 26.5 M19.5 4 L17.3 11 L15 26.5" stroke-opacity="0.6"/>`,
  code: `
    <path d="M11 8.5 L4.5 15 L11 21.5 M19 8.5 L25.5 15 L19 21.5 M17 6.5 L13 23.5"/>`,
};

const TAG_STYLE = {
  ACTIVE: ['#E7EEFF', '#1847DE'],
  'JAVA SPRING BOOT': ['#F6E2DD', '#A43A26'],
  TYPESCRIPT: ['#F4EBCC', '#7A5B10'],
  JAVA: ['#F6E2DD', '#A43A26'],
  PYTHON: ['#E1EAFB', '#1F4FD8'],
  JAVASCRIPT: ['#F7EFC9', '#6B5510'],
  HTML: ['#F8E4E0', '#A33B2E'],
  CSS: ['#EFE7F7', '#6A3C93'],
};

const titleMeasure = (s, fs) => [...s].reduce((w, ch) => {
  if (ch === ' ') return w + fs * 0.28;
  if (/[A-Z0-9]/.test(ch)) return w + fs * 0.78;
  if ('mw'.includes(ch)) return w + fs * 0.75;
  return w + fs * 0.62;
}, 0);

function fitHeader(title, tag) {
  const titleX = 90;
  const rightEdge = 452;
  const tagFont = 9.5;
  const pillW = Math.ceil(tag.length * 6.4) + 18;
  const pillX = rightEdge - pillW;
  let titleFont = 22;
  while (titleFont > 16 && titleX + titleMeasure(title, titleFont) > pillX - 12) titleFont -= 0.5;
  return { titleFont, tagFont, pillW, pillX };
}

function cardSvg({ title, tag, lines, icon, index, repo }) {
  const [pillBg, pillFg] = TAG_STYLE[tag] || ['#EFEBDD', '#6F6858'];
  const { titleFont, tagFont, pillW, pillX } = fitHeader(title, tag);
  const pillCx = (pillX + pillW / 2).toFixed(1);
  const delay = (index * 0.1).toFixed(2);
  const l1 = lines[0] || '';
  const l2 = lines[1] || '';
  const SANS = `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"`;
  const SERIF = `font-family="Georgia, 'Times New Roman', Times, serif"`;
  const MONO = `font-family="ui-monospace, SFMono-Regular, Menlo, monospace"`;
  const label = `${title} (${tag})`;
  const meta = `${String(index + 1).padStart(2, '0')} — ${repo.toUpperCase()}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 480 168"
     role="img" aria-label="${xmlEsc(label)}">
  <title>${xmlEsc(title)} — ${xmlEsc(tag)}</title>
  <style>
    .proj-card { animation: projIn 0.9s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s both; }
    @keyframes projIn {
      0% { transform: translateY(3px); opacity: 0.95; filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
      55% { transform: translateY(0); opacity: 1; filter: drop-shadow(0 0 14px rgba(24,71,222,0.45)); }
      100% { transform: translateY(0); opacity: 1; filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
    }
    .proj-pulse { animation: hoverPulse 6.5s ease-in-out ${(0.4 + index * 0.5).toFixed(2)}s infinite; }
    @keyframes hoverPulse {
      0%, 82%, 100% { transform: translateY(0); filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
      87% { transform: translateY(-4px); filter: drop-shadow(0 8px 16px rgba(24,71,222,0.45)); }
      94% { transform: translateY(0); filter: drop-shadow(0 0 0 rgba(24,71,222,0)); }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  </style>

  <g class="proj-card">
   <g class="proj-pulse">
    <rect x="4.5" y="0.5" width="471" height="167" rx="16"
          fill="#FBF7EC" stroke="#E5DEC9" stroke-width="1"/>

    <!-- Emblem chip -->
    <rect class="emblem" x="28" y="28" width="46" height="46" rx="12"
          fill="#F1EBDC" stroke="#E3DBC9"/>
    <g transform="translate(36, 36)" fill="none" stroke="#1847DE"
       stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      ${(ICONS[icon] || ICONS.code).trim()}
    </g>

    <!-- Title and status tag -->
    <text class="title" x="90" y="54" ${SERIF} font-size="${titleFont}"
          font-weight="700" fill="#18181F">${xmlEsc(title)}</text>
    <rect class="tag" x="${pillX}" y="30" width="${pillW}" height="21" rx="10.5" fill="${pillBg}"/>
    <text class="tagtext" x="${pillCx}" y="44.5" text-anchor="middle"
          ${MONO} font-size="${tagFont}" font-weight="700"
          letter-spacing="0.6" fill="${pillFg}">${xmlEsc(tag)}</text>

    <!-- Description -->
    <text x="90" y="86" ${SANS} font-size="13" font-weight="500" fill="#6B6455">${xmlEsc(l1)}</text>
    <text x="90" y="105" ${SANS} font-size="13" font-weight="500" fill="#6B6455">${xmlEsc(l2)}</text>

    <!-- Footer meta + arrow -->
    <line x1="28" y1="124" x2="452" y2="124" stroke="#E5DEC9" stroke-width="1"/>
    <text x="28" y="145" ${MONO} font-size="9.5" letter-spacing="0.5" fill="#A09A88">${xmlEsc(meta)}</text>
    <path d="M 435 147 L 449 133 M 437.5 133 H 449 V 144.5"
          fill="none" stroke="#1847DE" stroke-width="1.7"
          stroke-linecap="round" stroke-linejoin="round"/>
   </g>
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
    fs.writeFileSync(file, cardSvg({ title, tag, lines, icon, index: i, repo: name }));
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
      `<a href="https://github.com/${OWNER}/${c.name}"><img src="${c.file}?v=5" width="49.5%" alt="${xmlEsc(`${c.title} — ${c.tag}`)}"></a>`,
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
