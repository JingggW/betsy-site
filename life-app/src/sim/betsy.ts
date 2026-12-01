// Betsy's real life, from data/aston-tatum.json (race data: The Greyhound Recorder) plus a few
// facts her family supplied. No owner names here, ever.
import data from '../data/aston-tatum.json';
import * as O from './odds';
import { simulateLife } from './engine';
import { makeRng } from './rng';

export interface BetsyRace {
  date: string;
  track_code: string;
  track: string;
  finish: number;
  distance_m: number;
  grade: string;
  time_s: number;
  is_trial: boolean;
  winner_or_second: string;
}

export const BETSY = data as unknown as {
  racing_name: string;
  call_name: string;
  sire: string;
  dam: string;
  colour: string;
  whelped: string;
  trainer: string;
  summary: { starts: number; wins: number; seconds: number; thirds: number; prizemoney_aud: number; win_pct: number };
  source: string;
  races: BetsyRace[];
  breeding: { sire: { name: string; progeny_by_year: Record<string, number | string>[] }; dam: { name: string; progeny_by_year: Record<string, number | string>[] } };
  litter: { name: string; starts: number; wins: number; seconds: number; thirds: number; prizemoney_aud: number }[];
  progeny: { dogs: { name: string; starts: number; wins: number; other_parent: string; whelped: string }[] };
};

/** Facts not in the race data, supplied by Betsy's family. */
export const BETSY_FAMILY_FACTS = {
  rescueMonth: '2026-05',
  /** Her family: she was in rescue about 4 to 5 months before she was adopted. Exact date not given. */
  monthsInRescue: { min: 4, max: 5 },
  litters: 3,
};

export const betsyStarts = () => BETSY.races.filter((r) => !r.is_trial).sort((a, b) => a.date.localeCompare(b.date));

const monthsBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / (O.DAYS_PER_MONTH * 864e5);
export const betsyAgeAt = (date: string) => monthsBetween(BETSY.whelped, date);

export function quarterOf(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return `${y}Q${Math.floor((m - 1) / 3) + 1}`;
}

/** Chance a dog on her exact schedule survives every start, using each quarter's catastrophic rate. */
export function betsySurvival(): number {
  return betsyStarts().reduce((p, r) => p * (1 - (O.CATASTROPHIC_BY_QUARTER[quarterOf(r.date)]?.rate ?? O.CATASTROPHIC_PER_START)), 1);
}

export const betsyAnyInjury = () => 1 - (1 - O.INJURY_PER_START) ** betsyStarts().length;

/** Progeny totals for a parent, using the site's total row when present. */
export function progenyWinRate(rows: Record<string, number | string>[]): { starts: number; wins: number; rate: number } {
  const years = rows.filter((r) => typeof r.Years === 'number');
  const total = rows.find((r) => typeof r.Years !== 'number');
  const starts = total ? Number(total.Starts) : years.reduce((s, r) => s + Number(r.Starts), 0);
  const wins = total ? Number(total.Wins) : years.reduce((s, r) => s + Number(r.Wins), 0);
  return { starts, wins, rate: wins / starts };
}

export interface ModelStats {
  lives: number;
  racedShare: number;
  diedShareOfRacers: number;
  medianStarts: number;
  startsCounts: number[];
}

let cached: ModelStats | null = null;
/** The model's own population figures (seeded, so they're stable). Computed once. */
export function modelStats(lives = 20000, seed = 42): ModelStats {
  if (cached && cached.lives === lives) return cached;
  const rng = makeRng(seed);
  const startsCounts: number[] = [];
  let died = 0;
  for (let i = 0; i < lives; i++) {
    const l = simulateLife(rng);
    if (!l.career) continue;
    startsCounts.push(l.career.starts.length);
    if (l.outcome === 'died-at-track') died++;
  }
  const sorted = [...startsCounts].sort((a, b) => a - b);
  cached = {
    lives,
    racedShare: startsCounts.length / lives,
    diedShareOfRacers: died / startsCounts.length,
    medianStarts: sorted[sorted.length >> 1],
    startsCounts,
  };
  return cached;
}

/** Share of simulated racers with at least `n` starts. */
export function shareRacersWithStarts(n: number): number {
  const c = modelStats().startsCounts;
  return c.filter((x) => x >= n).length / c.length;
}

export interface Hurdle {
  id: string;
  title: string;
  chance: number;
  text: string;
}

export function betsyLuck(): Hurdle[] {
  const starts = betsyStarts();
  const surv = betsySurvival();
  const sire = progenyWinRate(BETSY.breeding.sire.progeny_by_year);
  const strike = BETSY.summary.wins / BETSY.summary.starts;
  // Short on purpose: the method behind each number is in the "Where the odds come from" panel.
  const unhurt = 1 - betsyAnyInjury();
  const lasting = shareRacersWithStarts(starts.length);
  return [
    {
      id: 'survive', title: `She came home from all ${starts.length} races`, chance: surv,
      text: `1 in ${Math.round(1 / (1 - surv))} dogs who ran her races would not have.`,
    },
    {
      id: 'injury', title: `Only ${Math.round(unhurt * 100)}% get through ${starts.length} races unhurt`, chance: unhurt,
      text: `Most injuries mean up to three weeks off. Not all. Betsy has a scar on her nose; it may be from racing.`,
    },
    {
      id: 'long', title: `She raced ${starts.length} times`, chance: lasting,
      text: `Only about 1 in ${Math.round(1 / lasting)} racers last that long.`,
    },
    {
      id: 'strike', title: `She won ${Math.round(strike * 100)}% of her races`, chance: sire.rate,
      text: `More than twice as often as her father’s other pups.`,
    },
  ];
}

/** Approximate age when she was adopted: mid-May 2026 plus the middle of her 4–5 months in rescue. */
export function betsyAdoptedAgeMonths(): number {
  const f = BETSY_FAMILY_FACTS;
  return betsyAgeAt(f.rescueMonth + '-15') + (f.monthsInRescue.min + f.monthsInRescue.max) / 2;
}
export const betsyRescueText = () => `about ${BETSY_FAMILY_FACTS.monthsInRescue.min} to ${BETSY_FAMILY_FACTS.monthsInRescue.max} months`;
