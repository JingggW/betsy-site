// Every link is built from Vite's base ('/life/' in vite.config.ts), so the game keeps working
// if it moves to another route or domain.
const BASE = import.meta.env.BASE_URL;

/** Betsy's site home: the folder above the game. */
export const SITE_HOME_URL = new URL('../', new URL(BASE, 'https://x.invalid')).pathname;
/** Assets of the parent site, e.g. Betsy's photos. */
export const siteAsset = (path: string) => `${SITE_HOME_URL}assets/${path}`;
