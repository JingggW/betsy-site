import { describe, expect, it } from 'vitest';
import { Career, rollBirth, simulateLife, type Life } from './engine';
import { betsyAnyInjury, betsyLuck, betsyStarts, betsySurvival, progenyWinRate, BETSY } from './betsy';
import { makeRng } from './rng';
import { ODDS } from './odds';

const N = 20000;
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1];
};

describe('calibration over 20,000 seeded lives', () => {
  const rng = makeRng(20180401);
  const lives: Life[] = Array.from({ length: N }, () => simulateLife(rng));
  const racers = lives.filter((l) => l.career);
  const females = lives.filter((l) => l.birth.sex === 'F');

  it('about 75% race', () => {
    expect(racers.length / N).toBeGreaterThan(0.735);
    expect(racers.length / N).toBeLessThan(0.765);
  });
  it('median starts about 33', () => {
    const m = median(racers.map((l) => l.career!.starts.length));
    expect(m).toBeGreaterThanOrEqual(29);
    expect(m).toBeLessThanOrEqual(37);
  });
  it('median retirement age about 34 months', () => {
    const m = median(racers.map((l) => l.career!.retireMonths));
    expect(m).toBeGreaterThan(32);
    expect(m).toBeLessThan(36);
  });
  it('about 2% of racers die at the track', () => {
    const d = racers.filter((l) => l.outcome === 'died-at-track').length / racers.length;
    expect(d).toBeGreaterThan(0.014);
    expect(d).toBeLessThan(0.028);
  });
  it('about 13% of females breed', () => {
    const b = females.filter((l) => l.breeding?.roll.hit).length / females.length;
    expect(b).toBeGreaterThan(0.11);
    expect(b).toBeLessThan(0.15);
  });
  it('GAP stays average about 6 weeks; rescues typically ~8 weeks, 2 weeks to 6 months', () => {
    const gap = lives.filter((l) => l.care?.via === 'gap').map((l) => l.care!.weeks);
    const res = lives.filter((l) => l.care?.via === 'rescue').map((l) => l.care!.weeks);
    const mean = gap.reduce((a, b) => a + b, 0) / gap.length;
    expect(mean).toBeGreaterThan(5.5);
    expect(mean).toBeLessThan(6.5);
    expect(median(res)).toBeGreaterThanOrEqual(7);
    expect(median(res)).toBeLessThanOrEqual(9);
    expect(Math.min(...res)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...res)).toBeLessThanOrEqual(26);
    // A long tail: a few dogs wait 4 months or more, as Betsy did.
    const long = res.filter((w) => w >= 17).length / res.length;
    expect(long).toBeGreaterThan(0.02);
    expect(long).toBeLessThan(0.12);
  });
  it('every life ends somewhere sensible', () => {
    for (const l of lives) {
      expect(l.endMonths).toBeGreaterThan(0);
      if (l.career) expect(l.career.debutMonths).toBeGreaterThanOrEqual(16);
      if (l.career) expect(l.career.retireMonths).toBeLessThan(72);
      if (l.breeding?.roll.hit) expect(l.breeding.litters.length).toBeLessThanOrEqual(5);
    }
  });
});

describe('engine', () => {
  it('is deterministic for a seed', () => {
    expect(simulateLife(makeRng(7))).toEqual(simulateLife(makeRng(7)));
  });
  it('names the whole litter with one kennel prefix and no repeats', () => {
    const b = rollBirth(makeRng(3));
    expect(new Set(b.litter.map((p) => p.name)).size).toBe(b.litter.length);
    expect(b.litter.every((p) => p.name.startsWith(b.kennel + ' '))).toBe(true);
  });
  it('bursts improve finishes a little but never change risk', () => {
    const run = (burst: number) => {
      const rng = makeRng(11);
      let places = 0;
      let injuries = 0;
      for (let i = 0; i < 3000; i++) {
        const c = new Career(rng);
        const s = c.next(burst);
        if (s?.finish) places += s.finish;
        if (s && s.injury !== 'none') injuries++;
      }
      return { places, injuries };
    };
    const a = run(0);
    const b = run(1);
    expect(b.places).toBeLessThan(a.places);
    expect(Math.abs(a.injuries - b.injuries)).toBeLessThan(25);
  });
});

describe('Betsy', () => {
  it('has 53 starts', () => expect(betsyStarts().length).toBe(53));
  it('survival over her schedule is about 96.9%', () => {
    expect(betsySurvival()).toBeGreaterThan(0.965);
    expect(betsySurvival()).toBeLessThan(0.973);
  });
  it('at least one injury is about 78% likely', () => expect(betsyAnyInjury()).toBeCloseTo(0.78, 1));
  it("her sire's progeny win about 17.1%", () => {
    const s = progenyWinRate(BETSY.breeding.sire.progeny_by_year);
    expect(s.starts).toBe(64668);
    expect(s.rate).toBeCloseTo(0.171, 2);
  });
  it('about 24% of racers reach 53 starts', () => {
    const h = betsyLuck().find((x) => x.id === 'long')!;
    expect(h.chance).toBeGreaterThan(0.19);
    expect(h.chance).toBeLessThan(0.29);
  });
});

describe('odds table', () => {
  it('every entry has a source', () => {
    for (const o of ODDS) expect(o.sources.length).toBeGreaterThan(0);
  });
});
