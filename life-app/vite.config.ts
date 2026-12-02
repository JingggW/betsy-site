/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { ODDS, ODDS_GROUPS, type Odd } from './src/sim/odds';

// In dev, serve the parent site's /assets so Betsy's photos load like they do in production.
const siteAssets = {
  name: 'site-assets',
  configureServer(server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith('/assets/')) return next();
      const file = normalize(join(__dirname, '..', decodeURIComponent(req.url.split('?')[0])));
      if (!file.startsWith(normalize(join(__dirname, '..', 'assets')))) return next();
      try {
        const types: Record<string, string> = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css' };
        res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
        res.end(await readFile(file));
      } catch {
        next();
      }
    });
  },
};


// Writes a crawlable layer into index.html at build time: intro, every figure the game uses with
// its source (straight from ODDS, so it can't drift from the game), and JSON-LD.
const SITE = 'https://betsy-site.pages.dev';
const DESCRIPTION =
  'Be born a greyhound pup and live one racing life on odds from published NSW industry data. Then meet Betsy, a real ex-racer who was one of the lucky ones.';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const SUMMARY =
  'One Greyhound Life is a short browser game. You are born as a greyhound pup in New South Wales and live one life: whether you race, how your races go, whether you are injured, and where you end up when racing is over.';

function oddsTable(group: Odd['group']): string {
  const rows = ODDS.filter((o) => o.group === group)
    .map((o) => {
      const src = o.sources
        .map((s) => (s.url ? `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>` : esc(s.name)))
        .join('; ');
      const est = o.isEstimate ? ' <span class="est">estimate</span>' : '';
      return `<tr><td>${esc(o.label)}${est}</td><td>${esc(o.display)}${o.note ? `<small>${esc(o.note)}</small>` : ''}</td><td>${src}</td></tr>`;
    })
    .join('\n');
  return `<h3>${esc(ODDS_GROUPS[group])}</h3>
<table><thead><tr><th>What</th><th>Figure</th><th>Source</th></tr></thead><tbody>
${rows}
</tbody></table>`;
}

const crawlable = {
  name: 'crawlable-layer',
  transformIndexHtml(html: string) {
    const groups = Object.keys(ODDS_GROUPS) as Odd['group'][];
    const about = `<noscript><p style="padding:0 16px;max-width:592px;margin:24px auto">The game needs JavaScript to play. ${esc(SUMMARY)} Every figure behind it is listed below.</p></noscript>
<main class="about" id="about">
<h1>One Greyhound Life</h1>
<p>${esc(SUMMARY)}</p>
<p>The chances come from published figures, mostly reports by the NSW Greyhound Welfare &amp; Integrity Commission (GWIC) and Greyhound Racing NSW from 2020–21, the years Betsy raced. Where nothing is published, the game uses its own estimate and says so.</p>
<p>It is based on Betsy, a black greyhound who raced in New South Wales and is now a senior couch dog in Melbourne. After a random life you can play through hers, race by race, from her real racing record.</p>
<p><a href="/">Meet Betsy, the greyhound behind the game</a> · <a href="/travel">Where you can take a dog from Melbourne</a></p>
<h2>The numbers behind the game</h2>
<p>Every figure the game uses or shows, with its source. All are for New South Wales unless the source says otherwise. Figures marked “estimate” are our own model, not published numbers.</p>
${groups.map(oddsTable).join('\n')}
</main>`;
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: 'One Greyhound Life',
      url: `${SITE}/life/`,
      description: DESCRIPTION,
      image: `${SITE}/assets/img/og-life.jpg`,
      inLanguage: 'en-AU',
      genre: 'Simulation',
      gamePlatform: 'Web browser',
      applicationCategory: 'Game',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      author: { '@type': 'Organization', name: 'Betsy', url: `${SITE}/` },
    };
    const ldTag = `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
    return html
      .replace(/<noscript>[\s\S]*?<\/noscript>/, about)
      .replace('</head>', `${ldTag}\n</head>`);
  },
};

// Built into ../life so the static site serves the game at /life/ (no build step on Cloudflare).
export default defineConfig({
  base: '/life/',
  plugins: [react(), siteAssets, crawlable],
  build: { outDir: '../life', emptyOutDir: true },
  test: { environment: 'node' },
});
