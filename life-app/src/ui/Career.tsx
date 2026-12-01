import { useEffect, useMemo, useRef, useState } from 'react';
import { ageText, ordinal, type Birth, type Career as CareerT, type Start } from '../sim/engine';
import { CATASTROPHIC_PER_START, INJURY_PER_START, MASTERS_AGE_M, MAX_RACE_AGE_M, MINOR_INJURY_LAYOFF_DAYS } from '../sim/odds';
import { RiskGrid } from './Dice';
import { Kicker, Screen, plural, pron } from './common';
import { prefersReducedMotion, useFrame } from './motion';

export const RUGS = ['#d7262e', '#141414', '#f4f4f4', '#1f5fbf', '#f2c230', '#1d8a4a', 'stripes', '#f07aa8'];
const RUG_TEXT = ['#fff', '#fff', '#111', '#fff', '#111', '#fff', '#111', '#111'];

function rugFill(g: CanvasRenderingContext2D, box: number, x: number, y: number, r: number) {
  const c = RUGS[box - 1];
  if (c === 'stripes') {
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.clip();
    for (let i = -3; i < 4; i++) {
      g.fillStyle = i % 2 === 0 ? '#141414' : '#f2c230';
      g.fillRect(x - r, y + i * (r / 2.5) - r / 5, r * 2, r / 2.5);
    }
    g.restore();
  } else {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** A straight-track race with eight rugged runners. Tap during the first half for a burst. */
export function MiniRace({ yourBox, onDecide, onFinish }: { yourBox: number; onDecide: (burst: number) => Start; onFinish: (s: Start) => void }) {
  const reduced = prefersReducedMotion();
  const T = reduced ? 1800 : 4600;
  const DECIDE = 0.55;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [running, setRunning] = useState(true);
  const [taps, setTaps] = useState(0);
  const [window_, setWindow] = useState(true);
  const st = useRef({
    v: Array.from({ length: 8 }, () => 1 + (Math.random() - 0.5) * 0.08),
    x: new Array(8).fill(0) as number[],
    at: new Array(8).fill(0) as number[],
    arrive: new Array(8).fill(T) as number[],
    decided: null as Start | null,
    taps: 0,
    finishedAt: 0,
  });

  const tap = () => {
    if (!window_) return;
    st.current.taps++;
    setTaps(st.current.taps);
  };

  useFrame(running, (t) => {
    const s = st.current;
    const you = yourBox - 1;
    if (!s.decided && t >= T * DECIDE) {
      const burst = Math.min(1, s.taps / 12);
      const start = onDecide(burst);
      s.decided = start;
      setWindow(false);
      // Finishing order: your place from the engine, the rest shuffled around it.
      const others = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== you).sort(() => Math.random() - 0.5);
      const order: number[] = [];
      const yourPlace = start.finish ?? 8;
      for (let k = 1; k <= 8; k++) order.push(k === yourPlace ? you : others.shift()!);
      order.forEach((dog, k) => {
        s.at[dog] = s.x[dog];
        s.arrive[dog] = T * (1 + 0.035 * k);
      });
    }
    for (let i = 0; i < 8; i++) {
      if (!s.decided) {
        const boost = i === you ? Math.min(0.05, s.taps * 0.004) : 0;
        s.x[i] = Math.min(DECIDE, (t / T) * s.v[i]) + boost;
      } else if (i === you && s.decided.injury === 'catastrophic') {
        const k = Math.min(1, (t - T * DECIDE) / 900);
        s.x[i] = s.at[i] + 0.06 * (1 - (1 - k) ** 2);
      } else {
        const td = T * DECIDE;
        const k = (t - td) / (s.arrive[i] - td);
        s.x[i] = k <= 1 ? s.at[i] + (1 - s.at[i]) * k : 1 + (k - 1) * 0.08;
      }
    }
    draw(t);
    const lastArrive = Math.max(...s.arrive);
    if (s.decided && t > lastArrive + (s.decided.injury === 'catastrophic' ? 1600 : 500)) {
      setRunning(false);
      onFinish(s.decided);
    }
  });

  const draw = (t: number) => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== Math.round(w * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = st.current;
    g.fillStyle = '#c9a56d';
    g.fillRect(0, 0, w, h);
    const pad = 16;
    const lane = (h - pad * 2) / 8;
    const x0 = 22;
    const x1 = w - 26;
    // finish line
    g.fillStyle = '#f7f1e1';
    g.fillRect(x1, pad - 4, 3, h - pad * 2 + 8);
    g.font = '700 10px "Courier Prime", monospace';
    g.fillStyle = 'rgba(40,25,10,.55)';
    g.fillText('FINISH', x1 - 30, pad - 5);
    for (let i = 0; i < 8; i++) {
      const y = pad + lane * (i + 0.5);
      g.strokeStyle = 'rgba(90,60,30,.18)';
      g.beginPath();
      g.moveTo(0, pad + lane * (i + 1));
      g.lineTo(w, pad + lane * (i + 1));
      g.stroke();
      const x = x0 + (x1 - x0) * Math.min(1.04, s.x[i]);
      const mine = i === yourBox - 1;
      const fallen = mine && s.decided?.injury === 'catastrophic';
      g.globalAlpha = fallen ? Math.max(0.25, 1 - (t - T * DECIDE) / 2000) : 1;
      const r = Math.min(10, lane * 0.38);
      if (mine) {
        g.strokeStyle = '#b03f69';
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(x, y, r + 4, 0, Math.PI * 2);
        g.stroke();
      }
      rugFill(g, i + 1, x, y, r);
      g.fillStyle = RUG_TEXT[i];
      g.font = `700 ${Math.round(r * 1.1)}px "Courier Prime", monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(i + 1), x, y + 1);
      g.textAlign = 'start';
      g.textBaseline = 'alphabetic';
      g.globalAlpha = 1;
    }
  };

  useEffect(() => {
    draw(0);
  });

  return (
    <div className="race">
      <canvas
        ref={canvas}
        className="race__canvas"
        onPointerDown={tap}
        aria-label={`Race in progress. You are box ${yourBox}. Tap to urge your dog on.`}
      />
      <button className="btn btn--tap" onClick={tap} disabled={!window_} aria-label="Burst">
        {window_ ? `Tap to urge on ×${taps}` : 'Down the straight…'}
      </button>
    </div>
  );
}

/** Finish position over age, one dot per start. */
export function CareerStrip({ starts, debut, label }: { starts: Start[]; debut: number; label?: string }) {
  const W = 320;
  const H = 140;
  const L = 20;
  const R = 8;
  const top = 10;
  const bot = 22;
  const last = starts.length ? starts[starts.length - 1].ageMonths : debut;
  const max = Math.max(debut + 10, last + 1);
  const x = (m: number) => L + ((m - debut) / (max - debut)) * (W - L - R);
  const y = (f: number | null) => top + (((f ?? 8) - 1) / 7) * (H - top - bot);
  const ticks: number[] = [];
  for (let m = Math.ceil(debut / 6) * 6; m <= max; m += 6) ticks.push(m);
  const hasInj = starts.some((s) => s.injury === 'minor' || s.injury === 'major');
  const hasMasters = MASTERS_AGE_M > debut && MASTERS_AGE_M < max;
  return (
    <figure className="stripfig">
      <svg className="strip" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label ?? `Career strip: ${starts.length} starts`}>
        {[1, 4, 8].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(f)} y2={y(f)} className="strip__grid" />
            <text x={L - 6} y={y(f) + 3} className="strip__axis" textAnchor="end">{f}</text>
          </g>
        ))}
        {ticks.map((m) => (
          <text key={m} x={x(m)} y={H - 6} className="strip__axis" textAnchor="middle">{m % 12 === 0 ? `${m / 12}y` : `${m}m`}</text>
        ))}
        {MASTERS_AGE_M > debut && MASTERS_AGE_M < max && (
          <g>
            <line x1={x(MASTERS_AGE_M)} x2={x(MASTERS_AGE_M)} y1={top - 4} y2={H - bot + 2} className="strip__masters" />
            <text x={x(MASTERS_AGE_M) + 3} y={top + 2} className="strip__axis">Masters</text>
          </g>
        )}
        {starts.map((s) => (
          <circle
            key={s.n}
            cx={x(s.ageMonths)}
            cy={y(s.finish)}
            r={s.injury !== 'none' ? 3.6 : 2.4}
            className={`strip__dot${s.finish === 1 ? ' is-win' : ''}${s.injury === 'minor' || s.injury === 'major' ? ' is-inj' : ''}${s.injury === 'catastrophic' ? ' is-cat' : ''}`}
          />
        ))}
      </svg>
      <figcaption className="strip__legend">
        <span><i className="sl sl--win" /> win</span>
        <span><i className="sl" /> other finish (1st at top, 8th at bottom)</span>
        {hasInj && <span><i className="sl sl--inj" /> injured in this start</span>}
        {hasMasters && <span><i className="sl sl--masters" /> old enough for Masters (45 months)</span>}
      </figcaption>
    </figure>
  );
}

function Tally({ starts }: { starts: Start[] }) {
  const wins = starts.filter((s) => s.finish === 1).length;
  const places = starts.filter((s) => s.finish === 2 || s.finish === 3).length;
  const inj = starts.filter((s) => s.injury === 'minor' || s.injury === 'major').length;
  return (
    <dl className="tally">
      <div><dt>Starts</dt><dd>{starts.length}</dd></div>
      <div><dt>Wins</dt><dd>{wins}</dd></div>
      <div><dt>2nd/3rd</dt><dd>{places}</dd></div>
      <div><dt>Injuries</dt><dd>{inj}</dd></div>
      <div><dt>Win %</dt><dd>{starts.length ? Math.round((wins / starts.length) * 100) : 0}</dd></div>
    </dl>
  );
}

function resultLine(s: Start, she: string): string {
  if (s.injury === 'major') return `Pulled up lame. A vet says the injury ends ${she === 'she' ? 'her' : 'his'} career.`;
  if (s.injury === 'minor') return `Finished ${ordinal(s.finish!)}, then came off sore: ${MINOR_INJURY_LAYOFF_DAYS} days off.`;
  if (s.finish === 1) return s.burst ? 'Won. That late burst got there.' : 'Won.';
  return `${ordinal(s.finish!)}${s.burst ? ', one place better for the burst' : ''}.`;
}

type Phase = 'card' | 'race' | 'result' | 'ff';

export function Career({ birth, career, onEnd }: { birth: Birth; career: CareerT; onEnd: () => void }) {
  const p = pron(birth.sex);
  const [phase, setPhase] = useState<Phase>('card');
  const [, force] = useState(0);
  const [last, setLast] = useState<Start | null>(null);
  const [landed, setLanded] = useState(false);
  const pending = useMemo(() => (phase === 'card' ? career.advance() : career.pending), [phase, career, career.starts.length]);
  const yourBox = pending ? (hash(birth.name + pending.n) % 8) + 1 : 1;
  // Heading, ticker, strip and tally all read the same list, so they can never disagree.
  const latest = career.starts[career.starts.length - 1];

  // Aged out before the next start.
  useEffect(() => {
    if (phase === 'card' && !pending && career.done) onEnd();
  }, [phase, pending, career, onEnd]);

  const ff = phase === 'ff';
  useEffect(() => {
    if (!ff) return;
    if (prefersReducedMotion()) {
      while (!career.done) career.next(0);
      force((x) => x + 1);
      return;
    }
    const id = setInterval(() => {
      if (career.done) {
        clearInterval(id);
        return;
      }
      career.next(0);
      force((x) => x + 1);
    }, 110);
    return () => clearInterval(id);
  }, [ff, career]);

  const finishFF = () => {
    while (!career.done) career.next(0);
    force((x) => x + 1);
  };

  const endText = () => {
    const n = career.starts.length;
    const age = ageText(career.ageMonths);
    switch (career.end) {
      case 'retired': return `${birth.name} retires at ${age}, after ${plural(n, 'start')}.`;
      case 'aged-out': return `${birth.name} turns 6 and has to stop (the proposed national limit is ${MAX_RACE_AGE_M / 12} years). ${plural(n, 'start')}.`;
      case 'injured': return `A career-ending injury on ${p.her} ${ordinal(n)} start, at ${age}.`;
      default: return '';
    }
  };

  const died = career.end === 'died';

  // A death goes straight to the quiet screen. No dice, no result card.
  useEffect(() => {
    if (!died) return;
    if (phase === 'result') onEnd();
    if (ff) {
      const t = setTimeout(onEnd, 900);
      return () => clearTimeout(t);
    }
  }, [died, phase, ff, onEnd]);

  return (
    <Screen label="Racing career">
      <Kicker>
        {phase === 'ff' || !pending
          ? `${plural(career.starts.length, 'start')}${latest ? ` · ${ageText(latest.ageMonths)} old` : ''}`
          : `Start ${pending.n} · ${ageText(pending.ageMonths)} old${pending.masters ? ' · Masters' : ''}`}
      </Kicker>

      {phase === 'card' && pending && (
        <>
          <h1 className="title">{pending.track}</h1>
          <p className="lede">
            {pending.distance}m · Box {yourBox} ·{' '}
            {pending.n === 1 ? `${p.Her} first race. Most NSW greyhounds debut at 16 to 24 months.` : `Start number ${pending.n}.`}
          </p>
          <RiskGrid u={null} past={career.starts.map((x) => x.riskU)} />
          <p className="note">
            Every start, the same odds: about {Math.round(INJURY_PER_START * 1000)} in 1,000 starts end with a reported injury,
            and {CATASTROPHIC_PER_START * 1000} to 1.1 in 1,000 in a death (NSW, 2020–21). Tapping can’t change these.
          </p>
          <button className="btn" onClick={() => setPhase('race')}>Into the boxes</button>
        </>
      )}

      {phase === 'race' && pending && (
        <MiniRace
          key={pending.n}
          yourBox={yourBox}
          onDecide={(burst) => career.run(burst)}
          onFinish={(s) => {
            setLast(s);
            setLanded(false);
            setPhase('result');
          }}
        />
      )}

      {phase === 'result' && last && !died && (
        <>
          <h1 className="title">{last.finish === 1 ? 'Winner' : last.injury === 'major' ? 'Pulled up' : ordinal(last.finish!)}</h1>
          {/* Result and buttons sit above the grid so they're on screen without scrolling. */}
          <div className="resultbox">
            {landed ? (
              <div className="reveal">
                <p className="big">{resultLine(last, p.she)}</p>
                {career.done ? (
                  <>
                    <p>{endText()}</p>
                    <button className="btn" onClick={onEnd}>Leave the track</button>
                  </>
                ) : (
                  <div className="row">
                    <button className="btn" onClick={() => setPhase('card')}>Next start</button>
                    {career.starts.length >= 2 && (
                      <button className="btn btn--ghost" onClick={() => setPhase('ff')}>Fast-forward the career</button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="muted">Rolling this start’s risk die…</p>
            )}
          </div>
          <RiskGrid u={last.riskU} past={career.starts.slice(0, -1).map((x) => x.riskU)} onLanded={() => setLanded(true)} />
          {career.starts.length >= 2 && <CareerStrip starts={career.starts} debut={career.debutMonths} />}
        </>
      )}

      {ff && (
        <>
          <h1 className="title">{career.done ? (died ? '' : 'The career') : 'Racing on'}</h1>
          <CareerStrip starts={career.starts} debut={career.debutMonths} />
          <Tally starts={career.starts} />
          <RiskGrid u={null} past={career.starts.map((x) => x.riskU)} />
          {!career.done && latest && (
            <p className="ticker mono" aria-live="off">
              #{latest.n} {latest.track} {latest.distance}m · {latest.finish ? ordinal(latest.finish) : '—'}
              {latest.injury === 'minor' ? ' · injured, rested' : ''}
              {latest.masters ? ' · Masters' : ''}
            </p>
          )}
          {!career.done && <button className="btn btn--ghost" onClick={finishFF}>Skip to the end</button>}
          {career.done && !died && (
            <div className="reveal">
              <p className="big">{endText()}</p>
              <button className="btn" onClick={onEnd}>Leave the track</button>
            </div>
          )}
        </>
      )}
    </Screen>
  );
}
