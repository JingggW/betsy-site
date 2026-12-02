import { describe, expect, it } from 'vitest';
import { simulateLife } from '../sim/engine';
import { makeRng } from '../sim/rng';
import { resultLine } from './Ending';

describe('resultLine', () => {
  it('writes one plain sentence for every kind of ending', () => {
    const seen = new Map<string, string>();
    for (let seed = 1; seed < 3000 && seen.size < 4; seed++) {
      const life = simulateLife(makeRng(seed));
      if (!seen.has(life.outcome)) seen.set(life.outcome, resultLine(life));
    }
    expect([...seen.keys()].sort()).toEqual(['adopted', 'died-at-track', 'kept', 'private']);
    for (const line of seen.values()) {
      expect(line).toMatch(/^My greyhound pup .+\.$/);
      expect(line).not.toMatch(/undefined|NaN/);
    }
    console.log([...seen.values()].join('\n'));
  });
});
