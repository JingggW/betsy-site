// "Live Betsy's life": the same journey as a random life, but every step is her real record.
// Rolls land where her life actually went; races finish where she actually finished.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BETSY, BETSY_FAMILY_FACTS, betsyAgeAt, betsyLuck, betsyRescueText, betsyStarts, progenyWinRate, quarterOf, type BetsyRace,
} from '../sim/betsy';
import {
  BREED_IF_KEPT_FEMALE, CATASTROPHIC_BY_QUARTER, CATASTROPHIC_PER_START, GAP_STAY_WEEKS, INJURY_BY_QUARTER, INJURY_PER_START, P_RACE,
} from '../sim/odds';
import { ageText, DESTINATIONS, ordinal, type Start } from '../sim/engine';
import { makeRng } from '../sim/rng';
import { siteAsset } from '../paths';
import { RiskBar } from './Dice';
import { CareerStrip, MiniRace } from './Career';
import { Badge, COAT_FILL, Kicker, PupIcon, Screen, pct } from './common';
import { prefersReducedMotion } from './motion';

const fmt = (n: number) => n.toLocaleString('en-AU');
const DAY = 864e5;
const TRACK_NAMES: Record<string, string> = { GAR: 'The Gardens', MAT: 'Maitland', WAU: 'Wauchope', CAS: 'Casino', TAR: 'Taree', GOS: 'Gosford' };
const trackName = (r: BetsyRace) => TRACK_NAMES[r.track_code] ?? r.track.split(' (')[0];
const dateText = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthText = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const OTHER_COATS = ['#6b4a2b', '#c99a62', '#1d1d1f', '#6f7b86', '#b0673a', '#55606a'];
const MANUAL_RACES = 3;

/** Real moments in her record worth stopping for during fast-forward. */
function noteFor(r: BetsyRace, i: number, all: BetsyRace[]): string | null {
  if (i === 0) return `First race, at ${ageText(betsyAgeAt(r.date))} old. She won.`;
  if (r.date === '2020-04-27') return `Raced her sister ${r.winner_or_second}. Her sister won; Betsy came ${ordinal(r.finish)}.`;
  if (r.date === '2020-10-05') return `Her best 400m ever: ${r.time_s}s at Maitland.`;
  if (r.date === '2020-11-20') return 'Won her heat at Casino. Next week: a Group 3 final.';
  if (r.date === '2020-11-27') return `The Group 3 final at Casino. She ran ${ordinal(r.finish)}.`;
  const prev = all[i - 1];
  if (prev && Date.parse(r.date) - Date.parse(prev.date) > 60 * DAY) {
    return `Back after ${Math.round((Date.parse(r.date) - Date.parse(prev.date)) / (30.44 * DAY))} months off. Her record doesn’t say why.`;
  }
  if (i === all.length - 1) return 'Her last race.';
  return null;
}

function toStart(r: BetsyRace, i: number): Start {
  return {
    n: i + 1, ageMonths: betsyAgeAt(r.date), finish: r.finish, injury: 'none', riskU: 0.5, layoffDays: 0,
    masters: false, track: trackName(r), distance: r.distance_m,
  };
}

/** Chance a dog on her schedule survives the first n starts, at each quarter's catastrophic rate. */
function survivalAfter(races: BetsyRace[], n: number): number {
  return races.slice(0, n).reduce((p, r) => p * (1 - (CATASTROPHIC_BY_QUARTER[quarterOf(r.date)]?.rate ?? CATASTROPHIC_PER_START)), 1);
}

function Bars({ rows, max, unit = '' }: { rows: { name: string; v: number; me?: boolean }[]; max: number; unit?: string }) {
  return (
    <div className="bars">
      {rows.map((r) => (
        <div key={r.name} className={`bars__row${r.me ? ' is-me' : ''}`}>
          <span>{r.name}</span>
          <div className="bars__bar"><i style={{ width: `${(r.v / max) * 100}%` }} /></div>
          <b className="mono">{r.v}{unit}</b>
        </div>
      ))}
    </div>
  );
}

/** Her whole litter's racing record, as The Greyhound Recorder lists it, with a totals row. */
function LitterTable() {
  const rows = BETSY.litter;
  const sum = (k: 'starts' | 'wins' | 'seconds' | 'thirds' | 'prizemoney_aud') => rows.reduce((s, r) => s + r[k], 0);
  const winPct = (w: number, s: number) => (s ? `${((w / s) * 100).toFixed(1)}%` : '–');
  const money = (n: number) => (n ? `$${fmt(n)}` : '–');
  return (
    <div className="tablewrap">
      <table className="littertable">
        <caption className="sr-only">Racing record of Betsy's litter of {rows.length}</caption>
        <thead>
          <tr>
            <th scope="col">Name</th><th scope="col">Starts</th><th scope="col">Wins</th><th scope="col">2nd</th>
            <th scope="col">3rd</th><th scope="col">Prize money</th><th scope="col">Win %</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className={r.name === BETSY.racing_name ? 'is-me' : undefined}>
              <th scope="row">{r.name}{r.name === BETSY.racing_name ? ' (Betsy)' : ''}</th>
              <td>{r.starts}</td><td>{r.wins}</td><td>{r.seconds}</td><td>{r.thirds}</td>
              <td>{money(r.prizemoney_aud)}</td><td>{winPct(r.wins, r.starts)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Totals</th>
            <td>{sum('starts')}</td><td>{sum('wins')}</td><td>{sum('seconds')}</td><td>{sum('thirds')}</td>
            <td>{money(sum('prizemoney_aud'))}</td><td>{winPct(sum('wins'), sum('starts'))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Stat({ n, unit, label }: { n: ReactNode; unit?: string; label: string }) {
  return (
    <div className="stat">
      <div className="stat__n">{n}{unit && <small> {unit}</small>}</div>
      <span>{label}</span>
    </div>
  );
}

function Clock() {
  const born = Date.parse(BETSY.whelped + 'T00:00:00+10:00');
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.floor((now - born) / 1000);
  return (
    <div className="clock">
      <div className="clock__n mono">{fmt(s)}</div>
      <span>seconds you have been alive, Betsy</span>
      <div className="clock__n clock__n--sm mono">{fmt(Math.floor(s / 86400))}</div>
      <span>days, and counting</span>
    </div>
  );
}

/** 1,000 imaginary Betsys run her exact schedule at each quarter's real rates. */
function ThousandBetsys({ races }: { races: BetsyRace[] }) {
  const [seed, setSeed] = useState(20180401);
  const pCat = races.map((r) => CATASTROPHIC_BY_QUARTER[quarterOf(r.date)]?.rate ?? CATASTROPHIC_PER_START);
  const pInj = races.map((r) => INJURY_BY_QUARTER[quarterOf(r.date)]?.rate ?? INJURY_PER_START);
  const run = useMemo(() => {
    const rng = makeRng(seed);
    const out: ('ok' | 'hurt' | 'lost')[] = [];
    for (let i = 0; i < 1000; i++) {
      let st: 'ok' | 'hurt' | 'lost' = 'ok';
      for (let k = 0; k < races.length; k++) {
        const u = rng();
        if (u < pCat[k]) {
          st = 'lost';
          break;
        }
        if (u < pCat[k] + pInj[k]) st = 'hurt';
      }
      out.push(st);
    }
    return out;
  }, [seed, races.length]);
  const lost = run.filter((s) => s === 'lost').length;
  const hurt = run.filter((s) => s === 'hurt').length;
  const pNoInj = pInj.reduce((a, p) => a * (1 - p), 1);
  return (
    <>
      <div className="legend">
        <span><i className="d d--ok" /> raced all {races.length}, unhurt</span>
        <span><i className="d d--hurt" /> injured at least once, survived</span>
        <span><i className="d d--lost" /> did not survive</span>
      </div>
      <div className="thousand" role="img" aria-label={`1,000 simulated careers: ${1000 - lost} came home, ${lost} did not`}>
        {run.map((s, i) => <i key={i} className={`d d--${s}`} />)}
      </div>
      <div className="row row--mid">
        <button className="btn btn--ghost" onClick={() => setSeed((s) => (s * 16807) % 2147483647)}>Run 1,000 Betsys again</button>
        <span className="muted">This run: {1000 - lost} came home, {hurt} of them after an injury. {lost} did not.</span>
      </div>
      <p className="note">
        At least one reported injury over {races.length} starts was about {Math.round((1 - pNoInj) * 100)}% likely. Betsy has a scar on her nose. It
        may be from racing; nobody knows.
      </p>
    </>
  );
}

type Phase = 'birth' | 'trial' | 'race' | 'career' | 'retired' | 'after' | 'litters' | 'rescue' | 'home';

export function BetsyStory({ onRandom, onBack }: { onRandom: () => void; onBack: () => void }) {
  const races = useMemo(betsyStarts, []);
  const trial = BETSY.races.find((r) => r.is_trial)!;
  const [phase, setPhase] = useState<Phase>('birth');
  const go = (p: Phase) => {
    setPhase(p);
    window.scrollTo({ top: 0 });
  };
  const props = { races, go };
  return (
    <>
      {phase === 'birth' && <BirthStep go={go} />}
      {phase === 'trial' && <TrialStep trial={trial} go={go} />}
      {phase === 'race' && <RaceStep {...props} />}
      {phase === 'career' && <CareerStep {...props} />}
      {phase === 'retired' && <RetiredStep {...props} />}
      {phase === 'after' && <AfterStep go={go} />}
      {phase === 'litters' && <LittersStep go={go} />}
      {phase === 'rescue' && <RescueStep go={go} />}
      {phase === 'home' && <HomeStep races={races} onRandom={onRandom} onBack={onBack} />}
    </>
  );
}

function BirthStep({ go }: { go: (p: Phase) => void }) {
  const litter = BETSY.litter;
  const you = litter.findIndex((x) => x.name === BETSY.racing_name);
  const n = litter.length;
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(reduced ? n : 0);
  const [spot, setSpot] = useState<number | null>(reduced ? you : null);
  const [revealed, setRevealed] = useState(reduced);
  useEffect(() => {
    if (reduced) return;
    const timers: number[] = [];
    for (let i = 1; i <= n; i++) timers.push(window.setTimeout(() => setShown(i), 260 * i));
    let t = 260 * n + 400;
    const hops = n + you + 1;
    for (let h = 0; h < hops; h++) {
      t += 60 + (h / hops) ** 3 * 340;
      const at = h % n;
      timers.push(window.setTimeout(() => setSpot(at), t));
    }
    timers.push(window.setTimeout(() => setRevealed(true), t + 700));
    return () => timers.forEach(clearTimeout);
  }, [n, you, reduced]);
  const skip = () => {
    setShown(n);
    setSpot(you);
    setRevealed(true);
  };
  return (
    <Screen label="Betsy's birth">
      <Kicker>Whelped {dateText(BETSY.whelped)} · NSW</Kicker>
      <h1 className="title">A litter of {n}</h1>
      <p className="lede">{revealed ? 'This one is Betsy.' : `${BETSY.sire} x ${BETSY.dam}. Which one is her?`}</p>
      <div className="litter">
        {litter.map((pup, i) => (
          <div key={pup.name} className={`litter__pup${i < shown ? ' is-in' : ''}${spot === i ? ' is-spot' : ''}${revealed && i === you ? ' is-you' : ''}`}>
            <PupIcon fill={i === you ? COAT_FILL.black : OTHER_COATS[i % OTHER_COATS.length]} size={54} />
            {revealed && i === you && <span className="litter__you">Betsy</span>}
          </div>
        ))}
      </div>
      {revealed ? (
        <section className="formcard" aria-label="Betsy's form card">
          <div className="formcard__head"><span>Racing name</span><span>Bitch</span></div>
          <h2 className="formcard__name">{BETSY.racing_name}</h2>
          <dl className="formcard__rows">
            <div><dt>Call name</dt><dd>{BETSY.call_name}</dd></div>
            <div><dt>Colour</dt><dd>{BETSY.colour}</dd></div>
            <div><dt>Sire</dt><dd>{BETSY.sire}</dd></div>
            <div><dt>Dam</dt><dd>{BETSY.dam}</dd></div>
            <div><dt>Litter</dt><dd>{n} pups</dd></div>
          </dl>
          <details className="formcard__litter">
            <summary>Her littermates</summary>
            <ul>{litter.filter((_, i) => i !== you).map((x) => <li key={x.name}>{x.name}</li>)}</ul>
          </details>
          <button className="btn" onClick={() => go('trial')}>Grow up</button>
        </section>
      ) : (
        <button className="btn btn--ghost skip" onClick={skip}>Skip</button>
      )}
    </Screen>
  );
}

function TrialStep({ trial, go }: { trial: (typeof BETSY.races)[number]; go: (p: Phase) => void }) {
  const [rolled, setRolled] = useState(false);
  const [landed, setLanded] = useState(false);
  const t = trial as typeof trial & { margin_lengths?: number };
  return (
    <Screen label="Betsy's trial">
      <Kicker>Education · {ageText(betsyAgeAt(trial.date))} old</Kicker>
      <h1 className="title">Trial day</h1>
      <p className="lede">About {pct(P_RACE)} of NSW pups go on to race. Betsy’s roll lands where her life really went.</p>
      <RiskBar
        segments={[{ p: P_RACE, label: 'Goes on to race', tone: 'good' }, { p: 1 - P_RACE, label: 'Never races', tone: 'alt' }]}
        u={rolled ? 0.31 : null}
        onLanded={() => setLanded(true)}
      />
      {!rolled && <button className="btn" onClick={() => setRolled(true)}>Roll</button>}
      {landed && (
        <div className="reveal">
          <p className="big">
            {dateText(trial.date)}, {trial.track.split(' (')[0]}: she wins her trial{t.margin_lengths ? ` by ${t.margin_lengths} lengths` : ''} in{' '}
            {trial.time_s}s.
          </p>
          <p>A week later she runs her first race.</p>
          <button className="btn" onClick={() => go('race')}>To the track</button>
        </div>
      )}
    </Screen>
  );
}

function RaceStep({ races, go }: { races: BetsyRace[]; go: (p: Phase) => void }) {
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<'card' | 'race' | 'result'>('card');
  const r = races[i];
  const box = ((i * 5 + 3) % 8) + 1;
  const surv = survivalAfter(races, i + 1);
  return (
    <Screen label={`Race ${i + 1}`}>
      <Kicker>Race {i + 1} of {races.length} · {dateText(r.date)} · {ageText(betsyAgeAt(r.date))} old</Kicker>
      {mode === 'card' && (
        <>
          <h1 className="title">{trackName(r)}</h1>
          <p className="lede">{r.distance_m}m · grade {r.grade}{i === 0 ? ' · her first race' : ''}</p>
          <p className="note">
            This is her real race: she finishes where she really finished. Tap to cheer her on anyway. Every start carried the same risks: about{' '}
            {Math.round(INJURY_PER_START * 1000)} in 1,000 starts ended in an injury, and 0.5 to 1.1 in 1,000 in a death.
          </p>
          <button className="btn" onClick={() => setMode('race')}>Into the boxes</button>
        </>
      )}
      {mode === 'race' && <MiniRace key={i} yourBox={box} onDecide={() => toStart(r, i)} onFinish={() => setMode('result')} />}
      {mode === 'result' && (
        <div className="reveal">
          <h1 className="title">{r.finish === 1 ? 'Winner' : ordinal(r.finish)}</h1>
          <p className="big">
            {r.finish === 1 ? `Won in ${r.time_s}s. Second: ${r.winner_or_second}.` : `${ordinal(r.finish)} in ${r.time_s}s. Won by ${r.winner_or_second}.`}
          </p>
          <p className="muted">Home safe from start {i + 1}. The chance of a dog on her schedule getting this far: {(surv * 100).toFixed(2)}%.</p>
          <div className="row">
            {i + 1 < MANUAL_RACES ? (
              <>
                <button className="btn" onClick={() => { setI(i + 1); setMode('card'); }}>Next race</button>
                <button className="btn btn--ghost" onClick={() => go('career')}>Fast-forward</button>
              </>
            ) : (
              <button className="btn" onClick={() => go('career')}>Fast-forward her career</button>
            )}
          </div>
        </div>
      )}
    </Screen>
  );
}

function CareerStep({ races, go }: { races: BetsyRace[]; go: (p: Phase) => void }) {
  const reduced = prefersReducedMotion();
  const [n, setN] = useState(reduced ? races.length : MANUAL_RACES);
  const done = n >= races.length;
  const note = n > 0 ? noteFor(races[n - 1], n - 1, races) : null;
  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setN((x) => x + 1), note ? 1700 : 160);
    return () => clearTimeout(t);
  }, [n, done, note]);
  const shown = races.slice(0, n);
  const starts = shown.map(toStart);
  const wins = shown.filter((r) => r.finish === 1).length;
  const places = shown.filter((r) => r.finish === 2 || r.finish === 3).length;
  const last = shown[shown.length - 1];
  return (
    <Screen label="Betsy's career">
      <Kicker>{last ? `${dateText(last.date)} · ${ageText(betsyAgeAt(last.date))} old` : 'Racing'}</Kicker>
      <h1 className="title">{done ? 'Her career' : 'Racing on'}</h1>
      <CareerStrip starts={starts} debut={betsyAgeAt(races[0].date)} label={`Betsy's ${n} races`} />
      <dl className="tally">
        <div><dt>Races</dt><dd>{n}</dd></div>
        <div><dt>Wins</dt><dd>{wins}</dd></div>
        <div><dt>2nd/3rd</dt><dd>{places}</dd></div>
        <div><dt>Win %</dt><dd>{n ? Math.round((wins / n) * 100) : 0}</dd></div>
        <div><dt>Home safe</dt><dd>{n}</dd></div>
      </dl>
      {last && <p className="ticker mono">#{n} {trackName(last)} {last.distance_m}m · {ordinal(last.finish)}</p>}
      <p className={`callout${note ? '' : ' callout--empty'}`} aria-live="polite">{note ?? ' '}</p>
      {!done && <button className="btn btn--ghost skip" onClick={() => setN(races.length)}>Skip to the end</button>}
      {done && (
        <div className="reveal">
          <p className="big">
            {races.length} races, {wins} wins, ${fmt(BETSY.summary.prizemoney_aud)} in prize money. Last race {dateText(last.date)}, at{' '}
            {ageText(betsyAgeAt(last.date))}.
          </p>
          <button className="btn" onClick={() => go('retired')}>Retire</button>
        </div>
      )}
    </Screen>
  );
}

function RetiredStep({ races, go }: { races: BetsyRace[]; go: (p: Phase) => void }) {
  const wins = races.filter((r) => r.finish === 1).length;
  const litter = [...BETSY.litter].sort((a, b) => b.wins - a.wins);
  const litterStarts = litter.reduce((s, x) => s + x.starts, 0);
  const litterWins = litter.reduce((s, x) => s + x.wins, 0);
  const sire = progenyWinRate(BETSY.breeding.sire.progeny_by_year);
  const dam = progenyWinRate(BETSY.breeding.dam.progeny_by_year);
  const strike = wins / races.length;
  const metres = races.reduce((s, r) => s + r.distance_m, 0);
  const secs = races.reduce((s, r) => s + r.time_s, 0);
  const best400 = Math.min(...races.filter((r) => r.distance_m === 400).map((r) => r.time_s));
  const tracks = Object.entries(races.reduce<Record<string, number>>((m, r) => ((m[trackName(r)] = (m[trackName(r)] ?? 0) + 1), m), {})).sort(
    (a, b) => b[1] - a[1],
  );
  const surv = survivalAfter(races, races.length);
  return (
    <Screen label="Betsy's career in numbers">
      <Kicker>Retired · {ageText(betsyAgeAt(races[races.length - 1].date))}</Kicker>
      <h1 className="title">She came home</h1>
      <p className="lede">
        From all {races.length} races. With each quarter’s catastrophic-injury rate, about 1 in {Math.round(1 / (1 - surv))} dogs on her exact schedule
        would not have.
      </p>
      <ThousandBetsys races={races} />

      <h2 className="title title--sm">The winner of her litter</h2>
      <p>Her litter raced {litterStarts} times. She won {wins} of them, more than any of her brothers and sisters.</p>
      <Bars rows={litter.map((x) => ({ name: x.name, v: x.wins, me: x.name === BETSY.racing_name }))} max={litter[0].wins} unit=" wins" />
      <LitterTable />

      <h2 className="title title--sm">Better than most</h2>
      <p>
        She won {Math.round(strike * 100)}% of her races, about {(strike / sire.rate).toFixed(1)} times her father’s progeny average over{' '}
        {fmt(sire.starts)} starts.
      </p>
      <Bars
        rows={[
          { name: 'Betsy', v: Math.round(strike * 100), me: true },
          { name: 'Her litter', v: +((litterWins / litterStarts) * 100).toFixed(1) },
          { name: 'Mum’s pups', v: +(dam.rate * 100).toFixed(1) },
          { name: 'Dad’s pups', v: +(sire.rate * 100).toFixed(1) },
        ]}
        max={Math.round(strike * 100)}
        unit="%"
      />

      <h2 className="title title--sm">All in New South Wales</h2>
      <Bars rows={tracks.map(([k, v]) => ({ name: k, v }))} max={tracks[0][1]} />
      <div className="stats">
        <Stat n={(metres / 1000).toFixed(1)} unit="km" label="run in races" />
        <Stat n={`${Math.floor(secs / 60)}m ${Math.round(secs % 60)}s`} label="total time racing" />
        <Stat n={((400 / best400) * 3.6).toFixed(1)} unit="km/h" label={`in her best 400m (${best400}s)`} />
      </div>
      <button className="btn" onClick={() => go('after')}>What happens next</button>
    </Screen>
  );
}

function AfterStep({ go }: { go: (p: Phase) => void }) {
  const [rolled, setRolled] = useState(false);
  const [landed, setLanded] = useState(false);
  const [bRolled, setBRolled] = useState(false);
  const [bLanded, setBLanded] = useState(false);
  const tone = { kept: 'plain', private: 'good', gap: 'home', rescue: 'alt' } as const;
  return (
    <Screen label="After racing">
      <Kicker>After racing · June 2021</Kicker>
      <h1 className="title">What happens next?</h1>
      <RiskBar
        segments={DESTINATIONS.map((d) => ({ p: d.p, label: d.label, tone: tone[d.id] }))}
        u={rolled ? 0.11 : null}
        onLanded={() => setLanded(true)}
        caption="Where NSW greyhounds went when they left racing, Jan–Mar 2021 (GWIC)."
      />
      {!rolled && <button className="btn" onClick={() => setRolled(true)}>Find out</button>}
      {landed && (
        <>
          <p className="big">She stays in the industry, kept for breeding.</p>
          <p className="note">
            We estimate about {pct(BREED_IF_KEPT_FEMALE)} of females kept in the industry are bred from. <Badge kind="estimate" />
          </p>
          <RiskBar
            segments={[
              { p: BREED_IF_KEPT_FEMALE, label: 'Becomes a brood bitch', tone: 'warn' },
              { p: 1 - BREED_IF_KEPT_FEMALE, label: 'Stays as a pet', tone: 'plain' },
            ]}
            u={bRolled ? 0.27 : null}
            onLanded={() => setBLanded(true)}
          />
          {!bRolled && <button className="btn" onClick={() => setBRolled(true)}>Roll</button>}
        </>
      )}
      {bLanded && (
        <div className="reveal">
          <p className="big">Betsy becomes a mum.</p>
          <button className="btn" onClick={() => go('litters')}>The breeding years</button>
        </div>
      )}
    </Screen>
  );
}

function LittersStep({ go }: { go: (p: Phase) => void }) {
  const litters = useMemo(
    () =>
      Object.values(
        BETSY.progeny.dogs.reduce<Record<string, { date: string; sire: string; pups: typeof BETSY.progeny.dogs }>>((m, d) => {
          (m[d.whelped] ??= { date: d.whelped, sire: d.other_parent, pups: [] }).pups.push(d);
          return m;
        }, {}),
      ).sort((a, b) => a.date.localeCompare(b.date)),
    [],
  );
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(reduced ? litters.length : 1);
  const done = shown >= litters.length;
  return (
    <Screen label="Betsy's litters">
      <Kicker>Brood bitch · {BETSY_FAMILY_FACTS.litters} litters</Kicker>
      <h1 className="title">Betsy, mum</h1>
      <p className="lede">Her record lists the pups who went on to race, not the whole litters.</p>
      <ol className="litters">
        {litters.slice(0, shown).map((l, i) => (
          <li key={l.date} className="litters__row">
            <div className="litters__meta">
              <strong>Litter {i + 1}</strong>
              <span className="muted">{monthText(l.date)} · Betsy is {ageText(betsyAgeAt(l.date))} · sire {l.sire}</span>
            </div>
            <ul className="pupnames">
              {l.pups.map((p, j) => (
                <li key={p.name} className="litters__pup" style={{ animationDelay: reduced ? '0s' : `${j * 150}ms` }}>
                  <PupIcon fill={j % 2 ? COAT_FILL.black : '#6b4a2b'} size={30} />
                  <span><b>{p.name}</b> · {p.starts} start{p.starts === 1 ? '' : 's'}{p.wins ? `, ${p.wins} win${p.wins === 1 ? '' : 's'}` : ''}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {!done && <button className="btn" onClick={() => setShown((s) => s + 1)}>The next litter</button>}
      {done && (
        <div className="reveal">
          <p className="big">{BETSY.progeny.dogs.length} of her pups raced. Each started where she did: a {pct(P_RACE)} chance of making the track.</p>
          <p>
            Her last litter, in {monthText(litters[litters.length - 1].date)}, was the end of her breeding years. She was{' '}
            {ageText(betsyAgeAt(litters[litters.length - 1].date))} old.
          </p>
          <p>
            About {Math.round(((Date.parse(BETSY_FAMILY_FACTS.rescueMonth + '-15') - Date.parse(litters[litters.length - 1].date)) / (365.25 * DAY)) * 2) / 2}{' '}
            years later, in May 2026, at {ageText(betsyAgeAt(BETSY_FAMILY_FACTS.rescueMonth + '-15'))}, she went to a rescue group.
          </p>
          <button className="btn" onClick={() => go('rescue')}>Into rescue</button>
        </div>
      )}
    </Screen>
  );
}

function RescueStep({ go }: { go: (p: Phase) => void }) {
  const { min, max } = BETSY_FAMILY_FACTS.monthsInRescue;
  const sure = Math.round(min * 4.35);
  const total = Math.round(max * 4.35);
  const reduced = prefersReducedMotion();
  const [week, setWeek] = useState(reduced ? total : 0);
  useEffect(() => {
    if (week >= total) return;
    const t = setTimeout(() => setWeek((w) => w + 1), 380);
    return () => clearTimeout(t);
  }, [week, total]);
  const done = week >= total;
  return (
    <Screen label="Betsy in rescue" tone="home">
      <Kicker>Rescue · from May 2026</Kicker>
      <h1 className="title">Waiting for a home</h1>
      <p className="lede">Racing kennels, then breeding kennels. Now a foster home, stairs, a sofa, and the wait.</p>
      <div className="weeks" aria-label={`Week ${week}`}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`weeks__cell${i < week ? ' is-done' : ''}${i >= sure ? ' is-maybe' : ''}${i === GAP_STAY_WEEKS - 1 ? ' is-gap' : ''}`} />
        ))}
      </div>
      <div className="legend">
        <span><i className="d d--gapmark" /> week {GAP_STAY_WEEKS}: GAP’s average stay</span>
        <span><i className="d d--maybe" /> somewhere in here, she went home</span>
      </div>
      <p className="mono muted">Week {week}{week > GAP_STAY_WEEKS ? ' · most GAP greyhounds would have gone home by now' : ''}</p>
      {!done && <button className="btn btn--ghost skip" onClick={() => setWeek(total)}>Skip ahead</button>}
      {done && (
        <div className="reveal">
          <p className="big">After {betsyRescueText()}, Betsy goes home.</p>
          <p>GAP greyhounds wait about {GAP_STAY_WEEKS} weeks on average. At non-profit rescues it is often longer, and slower than ever this year.</p>
          <button className="btn" onClick={() => go('home')}>Home</button>
        </div>
      )}
    </Screen>
  );
}

function HomeStep({ races, onRandom, onBack }: { races: BetsyRace[]; onRandom: () => void; onBack: () => void }) {
  const luck = useMemo(betsyLuck, []);
  const first = races[0];
  const last = races[races.length - 1];
  const now = Date.now();
  const racer = Math.round((Date.parse(last.date) - Date.parse(first.date)) / DAY);
  const { min, max } = BETSY_FAMILY_FACTS.monthsInRescue;
  return (
    <Screen label="Betsy at home" tone="home">
      <Kicker>Home · on the sofa</Kicker>
      <h1 className="title">One of the lucky ones</h1>
      <img className="story__photo" src={siteAsset('img/roach.webp')} alt="Betsy asleep upside down on a cushion" />
      <p className="lede">These days she sleeps upside down (roaching), thinks mostly about food, and only sometimes bothers with toys.</p>
      <Clock />
      <div className="stats">
        <Stat n={fmt(racer)} label="days as a racer" />
        <Stat n={fmt(Math.floor((now - Date.parse(last.date)) / DAY))} label="days since her last race" />
        <Stat n={`${min}–${max}`} unit="months" label="waiting in rescue for a home" />
        <Stat n={((now - Date.parse(BETSY.whelped)) / (365.25 * DAY)).toFixed(1)} label="years old" />
      </div>
      <p className="muted">She has now been retired for far longer than she ever raced.</p>

      <section className="luck" aria-label="Betsy's luck">
        <h2 className="title title--sm">The hurdles she cleared</h2>
        <p className="muted">One after another. They aren’t independent, so we don’t multiply them into one number.</p>
        <ol className="hurdles">
          {luck.map((h, i) => (
            <li key={h.id}>
              <span className="hurdles__n mono">{i + 1}</span>
              <div>
                <strong>{h.title}</strong>
                <div className="hurdles__bar"><span style={{ width: pct(h.chance, 1) }} /></div>
                <span className="mono">{pct(h.chance, h.chance > 0.9 ? 1 : 0)}</span> <span className="muted">{h.text}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p className="hand story__sub">most greyhounds don’t get a story like this.</p>
      <div className="row">
        <button className="btn" onClick={onRandom}>Live a random life</button>
        <button className="btn btn--ghost" onClick={onBack}>Back</button>
      </div>
      <p className="muted small">
        Race and breeding data from <a href={BETSY.source} target="_blank" rel="noopener">The Greyhound Recorder</a>. Injury rates from the NSW
        Greyhound Welfare &amp; Integrity Commission. Made for Betsy.
      </p>
    </Screen>
  );
}
