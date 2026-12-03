// "Live Betsy's life": the same journey as a random life, but every step is her real record.
// Rolls land where her life actually went; races finish where she actually finished.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BETSY, BETSY_FAMILY_FACTS, betsyAgeAt, betsyAnyInjury, betsyRescueText, betsyStarts, quarterOf, type BetsyRace,
} from '../sim/betsy';
import {
  BREED_IF_KEPT_FEMALE, CATASTROPHIC_BY_QUARTER, CATASTROPHIC_PER_START, GAP_STAY_WEEKS, INJURY_BY_QUARTER, INJURY_PER_START, P_RACE,
} from '../sim/odds';
import { ageText, DESTINATIONS } from '../sim/engine';
import { makeRng } from '../sim/rng';
import { SITE_HOME_URL, siteAsset } from '../paths';
import { RiskBar } from './Dice';
import { LuckPanel } from './LuckPanel';
import { Badge, COAT_FILL, Kicker, PupIcon, Screen, pct } from './common';
import { prefersReducedMotion } from './motion';

const fmt = (n: number) => n.toLocaleString('en-AU');
const DAY = 864e5;
const dateText = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthText = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-AU', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const OTHER_COATS = ['#6b4a2b', '#c99a62', '#1d1d1f', '#6f7b86', '#b0673a', '#55606a'];

/** The few moments worth stopping for during fast-forward. No results, on purpose. */
function noteFor(r: BetsyRace, i: number, all: BetsyRace[]): string | null {
  if (i === 0) return `First race, at ${ageText(betsyAgeAt(r.date))} old.`;
  const prev = all[i - 1];
  if (prev && Date.parse(r.date) - Date.parse(prev.date) > 60 * DAY) {
    return `Back after ${Math.round((Date.parse(r.date) - Date.parse(prev.date)) / (30.44 * DAY))} months off. Her record doesn’t say why.`;
  }
  if (i === all.length - 1) return 'Her last race.';
  return null;
}

/** One dot per race, placed by date only. Gaps show; results don't. */
function RaceDots({ races, shown }: { races: BetsyRace[]; shown: number }) {
  const W = 320, H = 54, L = 10, R = 10;
  const t0 = Date.parse(races[0].date), t1 = Date.parse(races[races.length - 1].date);
  const x = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (W - L - R);
  const years = [...new Set(races.map((r) => r.date.slice(0, 4)))];
  return (
    <svg className="strip" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${shown} of ${races.length} races, placed by date`}>
      <line x1={L} x2={W - R} y1={20} y2={20} className="strip__grid" />
      {races.slice(0, shown).map((r, i) => <circle key={i} cx={x(r.date)} cy={20} r={4} className="strip__dot" />)}
      {years.map((y) => {
        const d = races.find((r) => r.date.startsWith(y))!.date;
        return <text key={y} x={Math.max(L + 12, Math.min(W - R - 12, x(d)))} y={H - 6} className="strip__axis" textAnchor="middle">{y}</text>;
      })}
    </svg>
  );
}

/** Chance a dog on her schedule survives the first n starts, at each quarter's catastrophic rate. */
function survivalAfter(races: BetsyRace[], n: number): number {
  return races.slice(0, n).reduce((p, r) => p * (1 - (CATASTROPHIC_BY_QUARTER[quarterOf(r.date)]?.rate ?? CATASTROPHIC_PER_START)), 1);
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
        Only {Math.round((1 - betsyAnyInjury()) * 100)}% of dogs on her schedule would get through all {races.length} races without an injury. Betsy
        has a scar on her nose; it may be from racing.
      </p>
    </>
  );
}

type Phase = 'birth' | 'trial' | 'career' | 'retired' | 'after' | 'litters' | 'rescue' | 'home';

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
          <p className="big">{dateText(trial.date)}: she passes her trial.</p>
          <p>A week later she runs her first race.</p>
          <button className="btn" onClick={() => go('career')}>To the track</button>
        </div>
      )}
    </Screen>
  );
}

function CareerStep({ races, go }: { races: BetsyRace[]; go: (p: Phase) => void }) {
  const reduced = prefersReducedMotion();
  const [n, setN] = useState(reduced ? races.length : 1);
  const done = n >= races.length;
  const note = n > 0 ? noteFor(races[n - 1], n - 1, races) : null;
  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setN((x) => x + 1), note ? 1700 : 160);
    return () => clearTimeout(t);
  }, [n, done, note]);
  const last = races[n - 1];
  const years = (Date.parse(races[races.length - 1].date) - Date.parse(races[0].date)) / (365.25 * DAY);
  return (
    <Screen label="Betsy's career">
      <Kicker>{last ? `${dateText(last.date)} · ${ageText(betsyAgeAt(last.date))} old` : 'Racing'}</Kicker>
      <h1 className="title">{done ? 'Her career' : 'Racing on'}</h1>
      <RaceDots races={races} shown={n} />
      <dl className="tally">
        <div><dt>Races</dt><dd>{n}</dd></div>
        <div><dt>Home safe</dt><dd>{n}</dd></div>
      </dl>
      <p className="note">Every start carried the same risks: about {Math.round(INJURY_PER_START * 1000)} in 1,000 starts ended in an injury, and 0.5 to 1.1 in 1,000 in a death.</p>
      <p className={`callout${note ? '' : ' callout--empty'}`} aria-live="polite">{note ?? ' '}</p>
      {!done && <button className="btn btn--ghost skip" onClick={() => setN(races.length)}>Skip to the end</button>}
      {done && (
        <div className="reveal">
          <p className="big">
            {races.length} races in about {Math.round(years * 2) / 2} years, all in New South Wales. Last race {dateText(last.date)}, at{' '}
            {ageText(betsyAgeAt(last.date))}.
          </p>
          <button className="btn" onClick={() => go('retired')}>Retire</button>
        </div>
      )}
    </Screen>
  );
}

function RetiredStep({ races, go }: { races: BetsyRace[]; go: (p: Phase) => void }) {
  const surv = survivalAfter(races, races.length);
  return (
    <Screen label="Betsy retires">
      <Kicker>Retired · {ageText(betsyAgeAt(races[races.length - 1].date))}</Kicker>
      <h1 className="title">She came home</h1>
      <p className="lede">
        From all {races.length} races. 1 in {Math.round(1 / (1 - surv))} dogs who ran her races would not have.
      </p>
      <ThousandBetsys races={races} />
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
                  <span><b>{p.name}</b> · raced {p.starts === 1 ? 'once' : `${p.starts} times`}</span>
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
          <p>GAP greyhounds wait about {GAP_STAY_WEEKS} weeks on average. Non-profit rescues rarely publish an average; one South Australian group says foster care lasts about 6 to 8 weeks, occasionally longer. Betsy waited far longer than most.</p>
          <button className="btn" onClick={() => go('home')}>Home</button>
        </div>
      )}
    </Screen>
  );
}

function HomeStep({ races, onRandom, onBack }: { races: BetsyRace[]; onRandom: () => void; onBack: () => void }) {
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

      <LuckPanel />

      <p className="hand story__sub">most greyhounds don’t get a story like this.</p>
      <div className="row">
        <button className="btn" onClick={onRandom}>Live a random life</button>
        <button className="btn btn--ghost" onClick={onBack}>Back</button>
      </div>
      <p className="muted small">
        Race and breeding data from <a href={BETSY.source} target="_blank" rel="noopener">The Greyhound Recorder</a>. Injury rates from the NSW
        Greyhound Welfare &amp; Integrity Commission. Her full paper trail, including what happened to her 21 pups, is in{' '}
        <a href={`${SITE_HOME_URL}verse/`}>Betsy Verse</a>. Made for Betsy.
      </p>
    </Screen>
  );
}
