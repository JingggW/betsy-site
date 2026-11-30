import { useEffect, useRef, useState } from 'react';

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(prefersReducedMotion);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setR(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return r;
}

/** Calls fn every animation frame with elapsed ms while `running`. */
export function useFrame(running: boolean, fn: (elapsed: number, dt: number) => void) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let start = 0;
    let last = 0;
    const tick = (t: number) => {
      if (!start) start = last = t;
      fnRef.current(t - start, Math.min(50, t - last));
      last = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
