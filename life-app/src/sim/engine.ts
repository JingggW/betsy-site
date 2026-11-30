// The life simulation. The UI calls the same stage functions, in the same order,
// as simulateLife() does, so what the player sees is what the calibration tests check.
import * as O from './odds';
import { callName, COATS, kennelPrefix } from './names';
import { normal, pick, type Rng } from './rng';

export type Sex = 'F' | 'M';

/** One draw against a probability, kept so the UI can show where the die landed. */
export interface Roll {
  p: number;
  u: number;
  hit: boolean;
}
export const roll = (rng: Rng, p: number): Roll => {
  const u = rng();
  return { p, u, hit: u < p };
};

// ---------- Birth ----------
export interface Pup {
  name: string;
  sex: Sex;
}
export interface Birth {
  kennel: string;
  litter: Pup[];
  youIndex: number;
  sex: Sex;
  name: string;
  coat: string;
}

export function litterSize(rng: Rng): number {
  return Math.max(2, Math.min(12, Math.round(O.LITTER_MEAN + normal(rng) * O.LITTER_SD)));
}

export function rollBirth(rng: Rng): Birth {
  const kennel = kennelPrefix(rng);
  const n = litterSize(rng);
  const taken = new Set<string>();
  const litter: Pup[] = [];
  for (let i = 0; i < n; i++) {
    const sex: Sex = rng() < 0.5 ? 'F' : 'M';
    litter.push({ sex, name: `${kennel} ${callName(rng, sex, taken)}` });
  }
  const youIndex = Math.floor(rng() * n);
  return { kennel, litter, youIndex, sex: litter[youIndex].sex, name: litter[youIndex].name, coat: pick(rng, COATS) };
}

// ---------- Rearing ----------
/** Lure score 0–1 (0.5 is neutral) moves the chance of racing by at most LURE_NUDGE_MAX. */
export function raceChance(lureScore = 0.5): number {
  const s = Math.max(0, Math.min(1, lureScore));
  return O.P_RACE + (s - 0.5) * 2 * O.LURE_NUDGE_MAX;
}
export function rollRearing(rng: Rng, lureScore = 0.5): Roll {
  return roll(rng, raceChance(lureScore));
}
export function nonRacerLeavesAge(rng: Rng): number {
  return O.NON_RACER_LEAVES_AGE_MIN_M + rng() * O.NON_RACER_LEAVES_AGE_SPAN_M;
}

// ---------- Racing ----------
export type CareerEnd = 'retired' | 'aged-out' | 'injured' | 'died';
export type Injury = 'none' | 'minor' | 'major' | 'catastrophic';

export interface Start {
  n: number;
  ageMonths: number;
  /** 1–8, or null when the dog did not finish. */
  finish: number | null;
  injury: Injury;
  /** The single draw that decided injury: below cat → catastrophic, below cat+inj → injury. */
  riskU: number;
  layoffDays: number;
  masters: boolean;
  track: string;
  distance: number;
  burst?: boolean;
}

export const TRACKS = [
  { name: 'The Gardens', distances: [400, 515, 600] },
  { name: 'Maitland', distances: [400, 450] },
  { name: 'Richmond', distances: [320, 401, 535] },
  { name: 'Wentworth Park', distances: [520, 720] },
  { name: 'Dapto', distances: [297, 520, 600] },
  { name: 'Bulli', distances: [342, 472] },
  { name: 'Gosford', distances: [400, 515] },
  { name: 'Taree', distances: [358, 498] },
  { name: 'Grafton', distances: [407, 520] },
  { name: 'Casino', distances: [411, 484] },
  { name: 'Goulburn', distances: [340, 440] },
  { name: 'Wagga', distances: [400, 550] },
] as const;

export const winChance = (skill: number) => O.WIN_BASE + O.WIN_SKILL * skill ** 1.5;

export function retireHazard(ageMonths: number): number {
  const h = O.RETIRE_HAZARD;
  return h.base + (ageMonths > 30 ? h.after30m : 0) + (ageMonths > 40 ? h.after40m : 0) + (ageMonths > 54 ? h.after54m : 0);
}

export class Career {
  readonly skill: number;
  readonly debutMonths: number;
  ageDays: number;
  starts: Start[] = [];
  end: CareerEnd | null = null;
  private homeTrack: number;

  constructor(private rng: Rng) {
    this.debutMonths = O.DEBUT_AGE_MIN_M + rng() * O.DEBUT_AGE_SPAN_M;
    this.ageDays = this.debutMonths * O.DAYS_PER_MONTH;
    this.skill = rng();
    this.homeTrack = Math.floor(rng() * TRACKS.length);
  }

  get ageMonths() {
    return this.ageDays / O.DAYS_PER_MONTH;
  }
  get wins() {
    return this.starts.filter((s) => s.finish === 1).length;
  }
  get injuries() {
    return this.starts.filter((s) => s.injury !== 'none').length;
  }
  get done() {
    return this.end !== null;
  }

  /** The start that advance() has set up and run() will race. */
  pending: Start | null = null;

  /**
   * Move to the next start: days pass, a track is drawn. Returns null (and ends the career)
   * if she would be too old to race.
   */
  advance(): Start | null {
    if (this.end) return null;
    if (this.pending) return this.pending;
    const r = this.rng;
    const nextAge = this.ageDays + O.DAYS_BETWEEN_STARTS_MIN + r() * O.DAYS_BETWEEN_STARTS_SPAN;
    if (nextAge / O.DAYS_PER_MONTH >= O.MAX_RACE_AGE_M) {
      this.end = 'aged-out';
      return null;
    }
    this.ageDays = nextAge;
    const m = this.ageMonths;
    const t = r() < 0.6 ? TRACKS[this.homeTrack] : pick(r, TRACKS);
    this.pending = {
      n: this.starts.length + 1, ageMonths: m, finish: null, injury: 'none', riskU: 0, layoffDays: 0,
      masters: m >= O.MASTERS_AGE_M, track: t.name, distance: pick(r, t.distances),
    };
    return this.pending;
  }

  /** advance() then run(). Returns null if she aged out. */
  next(burst = 0): Start | null {
    return this.advance() ? this.run(burst) : null;
  }

  /**
   * Race the pending start. `burst` (0–1) is how well the player tapped; it can lift the finish
   * by one place, never change the risk.
   */
  run(burst = 0): Start {
    const start = this.pending;
    if (!start) throw new Error('advance() first');
    this.pending = null;
    const r = this.rng;
    const m = start.ageMonths;
    const u = r();
    start.riskU = u;
    if (u < O.CATASTROPHIC_PER_START) {
      start.injury = 'catastrophic';
      this.end = 'died';
    } else if (u < O.CATASTROPHIC_PER_START + O.INJURY_PER_START) {
      if (r() < O.CAREER_ENDING_INJURY_SHARE) {
        start.injury = 'major';
        this.end = 'injured';
      } else {
        start.injury = 'minor';
        start.layoffDays = O.MINOR_INJURY_LAYOFF_DAYS;
        this.ageDays += O.MINOR_INJURY_LAYOFF_DAYS;
      }
      start.finish = 5 + Math.floor(r() * 4);
    } else {
      start.finish = r() < winChance(this.skill) ? 1 : 2 + Math.floor(7 * r() ** (0.5 + 2 * this.skill));
      if (burst > 0 && start.finish > 1 && r() < O.BURST_PLACE_CHANCE * Math.min(1, burst)) {
        start.finish -= 1;
        start.burst = true;
      }
    }
    this.starts.push(start);
    if (!this.end && r() < retireHazard(m)) this.end = 'retired';
    return start;
  }
}

// ---------- After racing ----------
export type Destination = 'kept' | 'private' | 'gap' | 'rescue';
export const DESTINATIONS: { id: Destination; p: number; label: string }[] = [
  { id: 'kept', p: O.DEST_KEPT, label: 'Kept by an owner or trainer' },
  { id: 'private', p: O.DEST_PRIVATE, label: 'Rehomed privately' },
  { id: 'gap', p: O.DEST_GAP, label: 'Greyhound Adoption Program (GAP)' },
  { id: 'rescue', p: O.DEST_RESCUE, label: 'Another rescue group' },
];

export function rollDestination(rng: Rng): { u: number; dest: Destination } {
  const u = rng();
  let acc = 0;
  for (const d of DESTINATIONS) {
    acc += d.p;
    if (u < acc) return { u, dest: d.id };
  }
  return { u, dest: 'rescue' };
}

export interface Litter {
  ageMonths: number;
  pups: Pup[];
}
export interface Breeding {
  roll: Roll;
  litters: Litter[];
  /** Where she goes when breeding ends. */
  then: 'gap' | 'rescue';
  leavesAgeMonths: number;
}

export function rollBreeding(rng: Rng, fromAgeMonths: number, kennel: string): Breeding {
  const b = roll(rng, O.BREED_IF_KEPT_FEMALE);
  if (!b.hit) return { roll: b, litters: [], then: 'gap', leavesAgeMonths: fromAgeMonths };
  const n = 1 + Math.floor(rng() * O.MAX_LITTERS);
  const then = rng() < 0.5 ? 'gap' : 'rescue';
  const leavesAgeMonths = fromAgeMonths + n * O.MONTHS_BETWEEN_LITTERS + 6 + rng() * 12;
  const litters: Litter[] = [];
  for (let i = 0; i < n; i++) {
    const size = litterSize(rng);
    const taken = new Set<string>();
    const pups: Pup[] = [];
    for (let j = 0; j < size; j++) {
      const sex: Sex = rng() < 0.5 ? 'F' : 'M';
      pups.push({ sex, name: `${kennel} ${callName(rng, sex, taken)}` });
    }
    litters.push({ ageMonths: fromAgeMonths + 4 + i * O.MONTHS_BETWEEN_LITTERS, pups });
  }
  return { roll: b, litters, then, leavesAgeMonths };
}

/** Weeks in care before adoption. GAP averages about 6; non-profit rescues usually take longer. */
export function careWeeks(rng: Rng, via: 'gap' | 'rescue' = 'gap'): number {
  const z = (rng() + rng() + rng() - 1.5) / 0.5; // roughly standard normal
  if (via === 'gap') return Math.max(1, Math.round(O.GAP_STAY_WEEKS + z * 2.5));
  const w = O.RESCUE_MEDIAN_WEEKS * Math.exp(O.RESCUE_SPREAD * z);
  return Math.round(Math.min(O.RESCUE_MAX_WEEKS, Math.max(O.RESCUE_MIN_WEEKS, w)));
}

// ---------- A whole life ----------
export type Outcome =
  | 'died-at-track'
  | 'kept'
  | 'private'
  | 'adopted';

export interface Life {
  birth: Birth;
  rearing: Roll;
  raced: boolean;
  career: { skill: number; debutMonths: number; starts: Start[]; end: CareerEnd; retireMonths: number } | null;
  leftRacingMonths: number;
  destination: Destination | null;
  breeding: Breeding | null;
  care: { via: 'gap' | 'rescue'; weeks: number; fromMonths: number } | null;
  outcome: Outcome;
  /** Age at the end of the story: death, or the day she went home. */
  endMonths: number;
}

export interface LifeInputs {
  lureScore?: number;
  /** Per-start burst for the starts the player runs by hand. */
  burst?: (n: number) => number;
}

/** Everything after the career, shared by simulateLife() and the UI. */
export function afterRacing(rng: Rng, birth: Birth, leftMonths: number) {
  const d = rollDestination(rng);
  let breeding: Breeding | null = null;
  let careVia: 'gap' | 'rescue' | null = d.dest === 'gap' || d.dest === 'rescue' ? d.dest : null;
  let careFrom = leftMonths;
  if (d.dest === 'kept' && birth.sex === 'F') {
    breeding = rollBreeding(rng, leftMonths, birth.kennel);
    if (breeding.roll.hit) {
      careVia = breeding.then;
      careFrom = breeding.leavesAgeMonths;
    }
  }
  const care = careVia ? { via: careVia, weeks: careWeeks(rng, careVia), fromMonths: careFrom } : null;
  const outcome: Outcome = care ? 'adopted' : d.dest === 'kept' ? 'kept' : 'private';
  const endMonths = care ? care.fromMonths + care.weeks / 4.35 : leftMonths;
  return { destRoll: d, breeding, care, outcome, endMonths };
}

export function simulateLife(rng: Rng, inputs: LifeInputs = {}): Life {
  const birth = rollBirth(rng);
  const rearing = rollRearing(rng, inputs.lureScore);
  let career: Life['career'] = null;
  let left: number;
  if (rearing.hit) {
    const c = new Career(rng);
    while (!c.done) c.next(inputs.burst?.(c.starts.length + 1) ?? 0);
    career = { skill: c.skill, debutMonths: c.debutMonths, starts: c.starts, end: c.end!, retireMonths: c.ageMonths };
    left = c.ageMonths;
    if (c.end === 'died') {
      return {
        birth, rearing, raced: true, career, leftRacingMonths: left, destination: null, breeding: null, care: null,
        outcome: 'died-at-track', endMonths: left,
      };
    }
  } else {
    left = nonRacerLeavesAge(rng);
  }
  const a = afterRacing(rng, birth, left);
  return {
    birth, rearing, raced: rearing.hit, career, leftRacingMonths: left, destination: a.destRoll.dest,
    breeding: a.breeding, care: a.care, outcome: a.outcome, endMonths: a.endMonths,
  };
}

// ---------- Helpers for display ----------
export function ageText(months: number): string {
  const y = Math.floor(months / 12);
  const m = Math.floor(months % 12);
  if (y === 0) return `${m} month${m === 1 ? '' : 's'}`;
  if (m === 0) return `${y} year${y === 1 ? '' : 's'}`;
  return `${y} year${y === 1 ? '' : 's'} ${m} month${m === 1 ? '' : 's'}`;
}

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
