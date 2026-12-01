import { useEffect, useRef, useState } from 'react';
import { CATASTROPHIC_PER_START, INJURY_PER_START } from '../sim/odds';
import { prefersReducedMotion } from './motion';

export interface Segment {
  p: number;
  label: string;
  tone: 'good' | 'warn' | 'bad' | 'plain' | 'alt' | 'home';
}

/**
 * A bar split by probability, with a needle that swings and settles where the die landed.
 * `u` null = not rolled yet.
 */
export function RiskBar({ segments, u, onLanded, caption }: { segments: Segment[]; u: number | null; onLanded?: () => void; caption?: string }) {
  const [x, setX] = useState<number | null>(null);
  const landed = useRef(onLanded);
  landed.current = onLanded;

  useEffect(() => {
    if (u === null) {
      setX(null);
      return;
    }
    if (prefersReducedMotion()) {
      setX(u);
      const t = setTimeout(() => landed.current?.(), 300);
      return () => clearTimeout(t);
    }
    // Sweep the whole bar right, back left, then ease to a stop on the result:
    // a ping-pong path of length 2 + u, slowing down (ease-out) all the way.
    const D = 2800;
    const total = 2 + u;
    let raf = 0;
    let t0 = 0;
    const tick = (t: number) => {
      if (!t0) t0 = t;
      const k = Math.min(1, (t - t0) / D);
      const s = total * (1 - (1 - k) ** 3);
      const m = s % 2;
      setX(k >= 1 ? u : m <= 1 ? m : 2 - m);
      if (k < 1) raf = requestAnimationFrame(tick);
      else landed.current?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [u]);

  // Whole numbers unless they wouldn't add up to 100 (e.g. 23.3/18.4/20.1/38.2 -> 99); then one decimal.
  const dp = Math.round(segments.reduce((t, s) => t + Math.round(s.p * 100), 0)) === 100 ? 0 : 1;
  let acc = 0;
  return (
    <figure className="riskbar">
      <div className="riskbar__track" role="img" aria-label={segments.map((s) => `${s.label} ${(s.p * 100).toFixed(1)}%`).join(', ')}>
        {segments.map((s) => {
          const left = acc;
          acc += s.p;
          return (
            <div key={s.label} className={`riskbar__seg tone-${s.tone}`} style={{ left: `${left * 100}%`, width: `${s.p * 100}%` }}>
              <span>{(s.p * 100).toFixed(dp)}%</span>
            </div>
          );
        })}
        {x !== null && <div className="riskbar__needle" style={{ left: `${x * 100}%` }} aria-hidden="true" />}
      </div>
      <figcaption className="riskbar__legend">
        {segments.map((s) => (
          <span key={s.label}>
            <i className={`dot tone-${s.tone}`} /> {s.label}
          </span>
        ))}
        {caption && <span className="riskbar__caption">{caption}</span>}
      </figcaption>
    </figure>
  );
}

const COLS = 40;
const ROWS = 25;
/** Tile 0 is the death tile (about 0.6 in 1,000); tiles 1..28 are the 28 injuries in 1,000; the rest are safe. */
const injuryCells = Math.round(INJURY_PER_START * 1000);
const SAFE_FROM = 1 + injuryCells;

/** Map a draw onto the tile in the zone it actually fell in, so dots always agree with the outcome. */
function tileFor(u: number): number {
  const cat = CATASTROPHIC_PER_START;
  const inj = INJURY_PER_START;
  if (u < cat) return 0;
  if (u < cat + inj) return 1 + Math.min(injuryCells - 1, Math.floor(((u - cat) / inj) * injuryCells));
  return SAFE_FROM + Math.min(999 - SAFE_FROM, Math.floor(((u - cat - inj) / (1 - cat - inj)) * (1000 - SAFE_FROM)));
}

/**
 * The per-start risk die: 1,000 tiles, one per start. Amber tiles are a reported injury,
 * the red tile is a death. Every start the dog has run leaves a dot where its die landed,
 * so the grid fills in over a career. `u` is this start's draw (animated); `past` the earlier ones.
 */
export function RiskGrid({ u, past = [], onLanded }: { u: number | null; past?: number[]; onLanded?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const landed = useRef(onLanded);
  landed.current = onLanded;
  const [lit, setLit] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    setSettled(false);
    if (u === null) {
      setLit(null);
      return;
    }
    const target = tileFor(u);
    if (prefersReducedMotion()) {
      setLit(target);
      setSettled(true);
      const t = setTimeout(() => landed.current?.(), 250);
      return () => clearTimeout(t);
    }
    const timers: number[] = [];
    let t = 0;
    for (let i = 0; i < 12; i++) {
      t += 40 + i * i * 2.4;
      timers.push(window.setTimeout(() => setLit(Math.floor(Math.random() * 1000)), t));
    }
    timers.push(window.setTimeout(() => { setLit(target); setSettled(true); }, t + 160));
    timers.push(window.setTimeout(() => landed.current?.(), t + 650));
    return () => timers.forEach(clearTimeout);
  }, [u]);

  const pastKey = past.length + ':' + (past[past.length - 1] ?? '');
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const cell = w / COLS;
    const h = cell * ROWS;
    if (c.width !== Math.round(w * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.height = `${h}px`;
    }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const css = getComputedStyle(c);
    const col = (v: string) => css.getPropertyValue(v).trim();
    const at = (i: number) => [(i % COLS) * cell, Math.floor(i / COLS) * cell] as const;
    for (let i = 0; i < 1000; i++) {
      const [x, y] = at(i);
      g.fillStyle = i === 0 ? col('--bad') : i < SAFE_FROM ? col('--warn') : col('--tile');
      g.fillRect(x + 0.6, y + 0.6, cell - 1.2, cell - 1.2);
    }
    const dot = (i: number, fill: string, r: number) => {
      const [x, y] = at(i);
      g.fillStyle = fill;
      g.beginPath();
      g.arc(x + cell / 2, y + cell / 2, r, 0, Math.PI * 2);
      g.fill();
    };
    // Her earlier starts: one dot each, staying put.
    for (const p of past) dot(tileFor(p), col('--ink'), cell * 0.34);
    if (lit !== null) {
      const [x, y] = at(lit);
      if (settled) {
        dot(lit, col('--flood'), cell * 0.48);
      } else {
        g.fillStyle = col('--flood');
        g.globalAlpha = 0.8;
        g.fillRect(x + 0.6, y + 0.6, cell - 1.2, cell - 1.2);
        g.globalAlpha = 1;
      }
    }
  }, [lit, settled, pastKey]);

  const n = past.length + (settled ? 1 : 0);
  return (
    <figure className="riskgrid">
      <canvas
        ref={ref}
        role="img"
        aria-label={`1,000 starts: ${injuryCells} end in a reported injury, about ${CATASTROPHIC_PER_START * 1000} in a death. ${n} of her starts marked.`}
      />
      <figcaption>
        <span><i className="dot tone-warn" /> {Math.round(INJURY_PER_START * 1000)} in 1,000 starts: reported injury</span>
        <span><i className="dot tone-bad" /> about {CATASTROPHIC_PER_START * 1000} in 1,000: death</span>
        <span><i className="dot dot--ink" /> {n ? `her ${n} start${n === 1 ? '' : 's'} so far, one dot each` : 'each start she runs leaves a dot'}</span>
      </figcaption>
    </figure>
  );
}
