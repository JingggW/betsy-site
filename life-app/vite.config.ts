/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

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

// Built into ../life so the static site serves the game at /life/ (no build step on Cloudflare).
export default defineConfig({
  base: '/life/',
  plugins: [react(), siteAssets],
  build: { outDir: '../life', emptyOutDir: true },
  test: { environment: 'node' },
});
