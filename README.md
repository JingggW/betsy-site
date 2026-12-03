# Betsy — static site

Plain HTML/CSS/JS. No build step, no dependencies.

    index.html      front page (watercolor portrait painted in)
    naps.html       nap menu: pick a nap, add-ons, printed receipt
    wardrobe.html   coat lookbook with "how it ends" (← / → keys or swipe)
    404.html        "gone napping" not-found page
    travel.html     "Can Betsy come?" dog-travel map; data in data/destinations.js
    life/           "One Greyhound Life" game (BUILT output, don't edit; source in life-app/)
    life-app/       game source: Vite + React + TypeScript
    verse/          "Betsy Verse": her documented record + pups; renders data/verse.json (verse.js)
    _headers        Cloudflare Pages caching + security headers
    robots.txt, sitemap.xml   for search engines (update sitemap when adding a page)
    assets/style.css
    assets/img/     all photos (webp)

## Deploy (Cloudflare Pages)
Connected to this GitHub repo — every push to `main` deploys automatically.

Build settings: framework preset **None**, build command **`node scripts/prerender.mjs`**, output directory **/** (repo root).

`scripts/prerender.mjs` copies the places from `data/destinations.js` into `travel.html` as plain HTML (between the `prerender` comments) so crawlers that don't run JavaScript see them, and bumps the travel `<lastmod>` in `sitemap.xml`. The repo keeps that block empty; it is filled in on every deploy. Run the script locally only to preview it (then don't commit the result).

Social preview tags (assets/img/og.jpg) and canonical URLs point at `https://betsy-site.pages.dev`. If the site moves to a
custom domain, update the `og:url` / `og:image` tags in the three HTML pages.

## Preview locally
    python3 -m http.server 8000   # then open http://localhost:8000

## The life game (`/life/`)
Source lives in `life-app/`; the built files are committed in `life/` so Cloudflare still needs no build step.

    cd life-app
    npm install
    npm test          # engine + calibration over 20,000 seeded lives
    npm run dev       # http://localhost:5173/life/
    npm run build     # writes ../life — commit it

Every odds figure is in `life-app/src/sim/odds.ts` (source + estimate/verified flags); the in-game
"Where the odds come from" panel is generated from it. `?seed=N` replays a particular life.

Links are built from Vite's base (`life-app/src/paths.ts`), so changing `base` in `vite.config.ts` moves everything together.
