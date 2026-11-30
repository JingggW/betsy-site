import type { Life } from './sim/engine';

// Past lives, kept only in this browser.
const KEY = 'betsy-life:history:v1';

export interface PastLife {
  at: number;
  name: string;
  sex: 'F' | 'M';
  raced: boolean;
  starts: number;
  wins: number;
  outcome: Life['outcome'];
  careerEnd: string | null;
  destination: string | null;
  litters: number;
}

export function loadHistory(): PastLife[] {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function saveLife(l: Life): PastLife[] {
  const entry: PastLife = {
    at: Date.now(),
    name: l.birth.name,
    sex: l.birth.sex,
    raced: l.raced,
    starts: l.career?.starts.length ?? 0,
    wins: l.career?.starts.filter((s) => s.finish === 1).length ?? 0,
    outcome: l.outcome,
    careerEnd: l.career?.end ?? null,
    destination: l.destination,
    litters: l.breeding?.litters.length ?? 0,
  };
  const all = [...loadHistory(), entry].slice(-500);
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode: history just won't persist */
  }
  return all;
}

export function clearHistory() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function summarise(h: PastLife[]) {
  return {
    lives: h.length,
    raced: h.filter((x) => x.raced).length,
    died: h.filter((x) => x.outcome === 'died-at-track').length,
    injured: h.filter((x) => x.careerEnd === 'injured').length,
    mums: h.filter((x) => x.litters > 0).length,
    adopted: h.filter((x) => x.outcome === 'adopted').length,
    kept: h.filter((x) => x.outcome === 'kept').length,
    private: h.filter((x) => x.outcome === 'private').length,
  };
}
