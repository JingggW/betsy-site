import { useMemo } from 'react';
import { siteAsset } from '../paths';
import { ageText, ordinal, type Life } from '../sim/engine';
import { BETSY, BETSY_FAMILY_FACTS, betsyAdoptedAgeMonths, betsyAgeAt, betsyLuck, betsyRescueText, betsyStarts } from '../sim/betsy';
import { GAP_STAY_WEEKS, MASTERS_AGE_M } from '../sim/odds';
import { summarise, type PastLife } from '../history';
import { CareerStrip } from './Career';
import { Kicker, Screen, pct, pron } from './common';

interface Event {
  age: number;
  text: string;
  tone?: 'race' | 'bad' | 'home' | 'mum';
}

function yourEvents(l: Life): Event[] {
  const p = pron(l.birth.sex);
  const ev: Event[] = [{ age: 0, text: `Born, one of a litter of ${l.birth.litter.length}` }];
  if (l.career) {
    const s = l.career.starts;
    const wins = s.filter((x) => x.finish === 1).length;
    ev.push({ age: l.career.debutMonths, text: `First race, ${s[0]?.track ?? 'NSW'}`, tone: 'race' });
    const firstWin = s.find((x) => x.finish === 1);
    if (firstWin) ev.push({ age: firstWin.ageMonths, text: `First win, start ${firstWin.n}`, tone: 'race' });
    s.filter((x) => x.injury === 'minor').slice(0, 3).forEach((x) => ev.push({ age: x.ageMonths, text: `Injured, three weeks off`, tone: 'bad' }));
    if (s.some((x) => x.masters)) ev.push({ age: MASTERS_AGE_M, text: 'Old enough for Masters races', tone: 'race' });
    const last = s[s.length - 1];
    if (l.outcome === 'died-at-track') {
      ev.push({ age: last.ageMonths, text: `Did not come home from ${last.track}, start ${last.n}`, tone: 'bad' });
      return ev;
    }
    const why = l.career.end === 'injured' ? 'Retired injured' : l.career.end === 'aged-out' ? 'Turned 6: retired' : 'Retired';
    ev.push({ age: l.career.retireMonths, text: `${why}. ${s.length} starts, ${wins} wins`, tone: l.career.end === 'injured' ? 'bad' : 'race' });
  } else {
    ev.push({ age: 12, text: 'Education: chasing the lure' });
    ev.push({ age: l.leftRacingMonths, text: 'Never raced; left the kennel' });
  }
  const destText = { kept: 'Kept by an owner or trainer', private: 'Rehomed privately', gap: 'Into GAP', rescue: 'To a rescue group' } as const;
  if (l.breeding?.roll.hit) {
    l.breeding.litters.forEach((x, i) => ev.push({ age: x.ageMonths, text: `Litter ${i + 1}: ${x.pups.length} pups`, tone: 'mum' }));
    ev.push({ age: l.breeding.leavesAgeMonths, text: l.breeding.then === 'gap' ? 'Into GAP' : 'To a rescue group' });
  } else if (l.destination) {
    ev.push({ age: l.leftRacingMonths + 0.1, text: destText[l.destination], tone: l.destination === 'private' ? 'home' : undefined });
  }
  if (l.care) ev.push({ age: l.endMonths, text: `Adopted after ${l.care.weeks} weeks in care. Home.`, tone: 'home' });
  else if (l.outcome === 'kept') ev.push({ age: l.endMonths + 0.2, text: `Stays where ${p.she} is`, tone: 'home' });
  return ev;
}

const fmtDate = (d: string) => new Date(d + (d.length === 7 ? '-15' : '') + 'T00:00:00Z').toLocaleDateString('en-AU', { month: 'short', year: 'numeric', timeZone: 'UTC' });

function betsyEvents(): Event[] {
  const starts = betsyStarts();
  const first = starts[0];
  const last = starts[starts.length - 1];
  const g3heat = starts.find((r) => r.date === '2020-11-20');
  const g3 = starts.find((r) => r.date === '2020-11-27');
  const sister = starts.find((r) => r.date === '2020-04-27');
  const littersBy = new Map<string, string>();
  BETSY.progeny.dogs.forEach((d) => littersBy.set(d.whelped, d.other_parent));
  const litters = [...littersBy.entries()].sort();
  const ev: Event[] = [
    { age: 0, text: `Born ${fmtDate(BETSY.whelped)}, one of a litter of ${BETSY.litter.length}` },
    { age: betsyAgeAt(first.date), text: `First race, ${first.track.split(' (')[0]}: won`, tone: 'race' },
  ];
  if (sister) ev.push({ age: betsyAgeAt(sister.date), text: `Ran ${ordinal(sister.finish)} behind her sister Aston Maeve at Maitland`, tone: 'race' });
  if (g3 && g3heat) ev.push({ age: betsyAgeAt(g3.date), text: `Group 3 final at Casino (${ordinal(g3.finish)}), a week after winning her heat`, tone: 'race' });
  ev.push({
    age: betsyAgeAt(last.date),
    text: `Last race. ${BETSY.summary.starts} starts, ${BETSY.summary.wins} wins`,
    tone: 'race',
  });
  litters.forEach(([d, sire], i) =>
    ev.push({ age: betsyAgeAt(d), text: `Litter ${i + 1} (sire ${sire})${i === litters.length - 1 ? ', her last' : ''}`, tone: 'mum' }),
  );
  ev.push({ age: betsyAgeAt(BETSY_FAMILY_FACTS.rescueMonth + '-15'), text: 'To a rescue group' });
  ev.push({
    age: betsyAdoptedAgeMonths(),
    text: `Adopted after ${betsyRescueText()} in rescue. Home, on the sofa, upside down.`,
    tone: 'home',
  });
  return ev;
}

function Timeline({ title, events, highlight }: { title: string; events: Event[]; highlight?: boolean }) {
  return (
    <section className={`timeline${highlight ? ' timeline--betsy' : ''}`} aria-label={title}>
      <h3 className="timeline__title">{title}</h3>
      <ol>
        {events.sort((a, b) => a.age - b.age).map((e, i) => (
          <li key={i} className={e.tone ? `tone-${e.tone}` : undefined}>
            <span className="timeline__age mono">{e.age < 1 ? 'birth' : ageText(e.age)}</span>
            <span>{e.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Population({ history }: { history: PastLife[] }) {
  const s = summarise(history);
  if (s.lives < 2) return null;
  const parts = [
    { k: 'Died at the track', n: s.died, tone: 'bad' },
    { k: 'Kept by the industry', n: s.kept, tone: 'plain' },
    { k: 'Rehomed privately', n: s.private, tone: 'good' },
    { k: 'Adopted from care', n: s.adopted, tone: 'home' },
  ];
  return (
    <section className="population" aria-label="Your lives so far">
      <h3>You’ve lived {s.lives} lives</h3>
      <p className="muted">
        {s.raced} raced, {s.died} died at the track, {s.injured} retired injured, {s.mums} became mums.
      </p>
      <div className="population__bar" role="img" aria-label={parts.map((p) => `${p.k}: ${p.n}`).join(', ')}>
        {parts.filter((p) => p.n).map((p) => (
          <span key={p.k} className={`tone-${p.tone}`} style={{ flex: p.n }} title={`${p.k}: ${p.n}`} />
        ))}
      </div>
      <div className="population__legend">
        {parts.map((p) => (
          <span key={p.k}><i className={`dot tone-${p.tone}`} /> {p.k} {p.n}</span>
        ))}
      </div>
    </section>
  );
}

export function Ending({ life, history, onReplay, onBetsy, onSources }: { life: Life; history: PastLife[]; onReplay: () => void; onBetsy: () => void; onSources: () => void }) {
  const p = pron(life.birth.sex);
  const luck = useMemo(betsyLuck, []);
  const bev = useMemo(betsyEvents, []);
  const yev = useMemo(() => yourEvents(life), [life]);
  const died = life.outcome === 'died-at-track';
  const headline = died
    ? `${life.birth.name}, ${ageText(life.endMonths)}`
    : life.outcome === 'adopted'
      ? `${life.birth.name} made it home`
      : life.outcome === 'private'
        ? `${life.birth.name} went to a family`
        : `${life.birth.name} stayed in the industry`;

  return (
    <Screen label="Your life and Betsy's">
      <Kicker>Your life · {life.raced ? `${life.career!.starts.length} starts` : 'never raced'}</Kicker>
      <h1 className="title">{headline}</h1>
      {life.career && life.career.starts.length > 1 && (
        <CareerStrip starts={life.career.starts} debut={life.career.debutMonths} label={`${p.Her} career`} />
      )}

      <div className="vs">
        <Timeline title="You" events={yev} />
        <Timeline title="Betsy (Aston Tatum)" events={bev} highlight />
      </div>

      <section className="luck" aria-label="Betsy's luck">
        <Kicker>Betsy’s luck</Kicker>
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
          <li>
            <span className="hurdles__n mono">{luck.length + 1}</span>
            <div>
              <strong>Then {BETSY_FAMILY_FACTS.litters} litters, then rescue, then home</strong>
              <span className="muted">
                {' '}Six of her pups raced. In rescue she waited {betsyRescueText()} for a home: GAP’s average is about {GAP_STAY_WEEKS} weeks, and non-profit rescues often take longer (Greyt Greys Rescue: 3 weeks to 3 or 4 months).
              </span>
            </div>
          </li>
        </ol>
      </section>

      <section className="betsy" aria-label="Betsy today">
        <img src={siteAsset('img/roach.webp')} alt="Betsy asleep upside down on a cushion" loading="lazy" />
        <div>
          <Kicker>Betsy today</Kicker>
          <h2 className="title title--sm">One of the lucky ones</h2>
          <p>
            She sleeps upside down, legs in the air (greyhound people call it roaching). She will do almost anything for food.
            Now and then, without warning, she plays with a toy.
          </p>
          <p className="muted">She has a scar on her nose. It may be from racing; nobody knows.</p>
        </div>
      </section>

      <Population history={history} />

      <div className="row row--center">
        <button className="btn" onClick={onReplay}>Live another life</button>
        <button className="btn btn--pink" onClick={onBetsy}>Live Betsy’s life</button>
        <button className="btn btn--ghost" onClick={onSources}>Where the odds come from</button>
      </div>
    </Screen>
  );
}
