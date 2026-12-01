import type { ReactNode } from 'react';
import type { Sex } from '../sim/engine';

export function pron(sex: Sex) {
  return sex === 'F'
    ? { she: 'she', her: 'her', hers: 'her', She: 'She', Her: 'Her', kind: 'bitch', mum: 'mum' }
    : { she: 'he', her: 'his', hers: 'him', She: 'He', Her: 'His', kind: 'dog', mum: 'dad' };
}

export const COAT_FILL: Record<string, string> = {
  black: '#1d1d1f',
  brindle: '#6b4a2b',
  fawn: '#c99a62',
  blue: '#6f7b86',
  'white and black': '#e9e4da',
  'red fawn': '#b0673a',
  'blue brindle': '#55606a',
  'white and brindle': '#e3d9c7',
};

/** A small curled-up pup. */
export function PupIcon({ fill = '#c99a62', size = 44, sleeping = true }: { fill?: string; size?: number; sleeping?: boolean }) {
  const light = fill === '#e9e4da' || fill === '#e3d9c7';
  return (
    <svg width={size} height={size * 0.72} viewBox="0 0 50 36" aria-hidden="true" className="pup">
      <ellipse cx="22" cy="23" rx="18" ry="11" fill={fill} />
      <circle cx="37" cy="17" r="8.5" fill={fill} />
      <ellipse cx="33" cy="10.5" rx="4" ry="2.4" transform="rotate(-25 33 10.5)" fill={fill} stroke={light ? '#3a302a' : 'none'} strokeWidth=".6" />
      <ellipse cx="44" cy="20" rx="4" ry="3" fill={fill} />
      {sleeping ? (
        <path d="M36 17.5q2 1.6 4 0" stroke={light ? '#3a302a' : '#f1e6cf'} strokeWidth="1" fill="none" strokeLinecap="round" />
      ) : (
        <circle cx="38" cy="16.5" r="1.3" fill={light ? '#3a302a' : '#f1e6cf'} />
      )}
      <path d="M5 26q-4 3 1 6" stroke={fill} strokeWidth="3" fill="none" strokeLinecap="round" />
      {light && <ellipse cx="20" cy="22" rx="7" ry="5" fill="#2a2420" opacity=".55" />}
    </svg>
  );
}

export function Screen({ children, tone, label }: { children: ReactNode; tone?: 'quiet' | 'home'; label: string }) {
  return (
    <main className={`screen${tone ? ` screen--${tone}` : ''}`} aria-label={label}>
      <div className="screen__inner">{children}</div>
    </main>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="kicker">{children}</p>;
}

export function Badge({ kind }: { kind: 'estimate' | 'unverified' }) {
  return <span className={`badge badge--${kind}`}>{kind === 'estimate' ? 'estimate' : 'unverified'}</span>;
}

export const pct = (p: number, dp = 0) => `${(p * 100).toFixed(dp)}%`;

/** "1 win", "4 wins". */
export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
