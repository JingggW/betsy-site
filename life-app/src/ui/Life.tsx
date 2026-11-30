import { useEffect, useState } from 'react';
import { ageText, DESTINATIONS, ordinal, type afterRacing, type Birth, type Start } from '../sim/engine';
import {
  BREED_IF_KEPT_FEMALE, DEST_GAP, DEST_RESCUE, GAP_STAY_WEEKS, RESCUE_FOSTER_HOMES, MAX_LITTERS, NOW_NSW_RACE_RELATED_DEATHS, NOW_NSW_TRACK_DEATHS_2425,
} from '../sim/odds';
import { RiskBar, type Segment } from './Dice';
import { Badge, COAT_FILL, Kicker, PupIcon, Screen, pct, pron } from './common';
import { prefersReducedMotion } from './motion';
import { betsyRescueText, modelStats } from '../sim/betsy';

type After = ReturnType<typeof afterRacing>;

export function Death({ birth, start, onNext }: { birth: Birth; start: Start; onNext: () => void }) {
  const p = pron(birth.sex);
  return (
    <Screen label="In memory" tone="quiet">
      <div className="quiet">
        <p className="quiet__name">{birth.name}</p>
        <p className="quiet__dates">{ageText(start.ageMonths)}</p>
        <p>
          {birth.name} did not come home from {start.track} on {p.her} {ordinal(start.n)} start.
        </p>
        <p className="muted">
          In NSW in 2020–21, between 0.5 and 1.1 of every 1,000 starts ended in a death at the track or euthanasia for a
          catastrophic injury. Over a whole career those small numbers add up: in this game, about 1 in {Math.round(1 / modelStats().diedShareOfRacers)} racers.
        </p>
        <p className="muted">
          Reported rates have fallen since: about {+(NOW_NSW_TRACK_DEATHS_2425 * 1000).toFixed(2)} deaths at the track per
          1,000 starts in FY2024–25, and {+(NOW_NSW_RACE_RELATED_DEATHS * 1000).toFixed(2)} per 1,000 counting euthanasia within
          90 days of a race. <Badge kind="unverified" />
        </p>
        <button className="btn btn--quiet" onClick={onNext}>Continue</button>
      </div>
    </Screen>
  );
}

const DEST_TONE: Record<string, Segment['tone']> = { kept: 'plain', private: 'good', gap: 'home', rescue: 'alt' };

export function AfterRacing({ birth, raced, careerEnd, leftMonths, after, onNext }: {
  birth: Birth; raced: boolean; careerEnd: string | null; leftMonths: number; after: After; onNext: () => void;
}) {
  const p = pron(birth.sex);
  const [rolled, setRolled] = useState(false);
  const [landed, setLanded] = useState(false);
  const [bRolled, setBRolled] = useState(false);
  const [bLanded, setBLanded] = useState(false);
  const dest = after.destRoll.dest;
  const breedAsk = dest === 'kept' && birth.sex === 'F' && after.breeding;
  const why = !raced
    ? `${birth.name} never raced.`
    : careerEnd === 'injured'
      ? `${birth.name} is retired injured at ${ageText(leftMonths)}.`
      : careerEnd === 'aged-out'
        ? `${birth.name} is retired at 6.`
        : `${birth.name} is retired at ${ageText(leftMonths)}.`;

  const destText: Record<string, string> = {
    kept: `${p.She} stays with an industry participant, an owner or trainer.`,
    private: `${p.She} is rehomed privately, straight to a family.`,
    gap: `${p.She} goes into the Greyhound Adoption Program (GAP).`,
    rescue: `${p.She} goes to a rescue group.`,
  };
  const ready = landed && (!breedAsk || bLanded);
  const bred = after.breeding?.roll.hit;

  return (
    <Screen label="After racing">
      <Kicker>{raced ? 'Retirement' : 'Leaving the kennel'} · {ageText(leftMonths)}</Kicker>
      <h1 className="title">What happens next?</h1>
      <p className="lede">{why} Where {p.she} goes next is a roll on the real numbers.</p>
      <RiskBar
        segments={DESTINATIONS.map((d) => ({ p: d.p, label: d.label, tone: DEST_TONE[d.id] }))}
        u={rolled ? after.destRoll.u : null}
        onLanded={() => setLanded(true)}
        caption="Where NSW greyhounds went when they left racing, Jan–Mar 2021 (GWIC)."
      />
      {!rolled && <button className="btn" onClick={() => setRolled(true)}>Find out</button>}
      {landed && <p className="big">{destText[dest]}</p>}

      {landed && breedAsk && (
        <>
          <p className="note">
            Many females kept in the industry are bred from. Nobody publishes how many; we estimate {pct(BREED_IF_KEPT_FEMALE)} of
            them. <Badge kind="estimate" />
          </p>
          <RiskBar
            segments={[
              { p: BREED_IF_KEPT_FEMALE, label: 'Becomes a brood bitch', tone: 'warn' },
              { p: 1 - BREED_IF_KEPT_FEMALE, label: 'Stays as a pet', tone: 'plain' },
            ]}
            u={bRolled ? after.breeding!.roll.u : null}
            onLanded={() => setBLanded(true)}
          />
          {!bRolled && <button className="btn" onClick={() => setBRolled(true)}>Roll</button>}
          {bLanded && <p className="big">{bred ? `${birth.name} will be a mum.` : `${birth.name} stays on as a pet.`}</p>}
        </>
      )}

      {ready && <button className="btn" onClick={onNext}>{bred ? 'The breeding years' : after.care ? 'Into care' : 'See your life'}</button>}
    </Screen>
  );
}

export function Breeding({ birth, after, onNext }: { birth: Birth; after: After; onNext: () => void }) {
  const b = after.breeding!;
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(reduced ? b.litters.length : 1);
  const total = b.litters.reduce((s, l) => s + l.pups.length, 0);
  const done = shown >= b.litters.length;
  return (
    <Screen label="Breeding years">
      <Kicker>Brood bitch · up to {MAX_LITTERS} litters allowed</Kicker>
      <h1 className="title">{b.litters.length} litter{b.litters.length > 1 ? 's' : ''}</h1>
      <p className="lede">
        How many litters a brood bitch has isn’t published; the game picks 1 to {MAX_LITTERS}. <Badge kind="estimate" />
      </p>
      <ol className="litters">
        {b.litters.slice(0, shown).map((l, i) => (
          <li key={i} className="litters__row">
            <div className="litters__meta">
              <strong>Litter {i + 1}</strong>
              <span className="muted">{birth.name.split(' ').slice(-1)[0]} is {ageText(l.ageMonths)} · {l.pups.length} pups</span>
            </div>
            <div className="litters__pups">
              {l.pups.map((pp, j) => (
                <span key={pp.name} className="litters__pup" style={{ animationDelay: reduced ? '0s' : `${j * 120}ms` }}>
                  <PupIcon fill={j % 3 === 0 ? COAT_FILL[birth.coat] : ['#6b4a2b', '#c99a62', '#1d1d1f', '#6f7b86'][(i + j) % 4]} size={30} />
                </span>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {!done && <button className="btn" onClick={() => setShown((s) => s + 1)}>Eight months later</button>}
      {done && (
        <div className="reveal">
          <p className="big">
            {total} pups in all. Each of them starts where you did: a 75% chance of racing.
          </p>
          <p>
            Her last litter, at {ageText(b.litters[b.litters.length - 1].ageMonths)}, ends her breeding years. At {ageText(b.leavesAgeMonths)},{' '}
            {birth.name} goes to {b.then === 'gap' ? 'GAP' : 'a rescue group'}.
          </p>
          <button className="btn" onClick={onNext}>Into care</button>
        </div>
      )}
    </Screen>
  );
}

const MILESTONES = [
  'Walked across a shiny floor without splaying',
  'Climbed a staircase for the first time',
  'Discovered the sofa',
  'Slept upside down for the first time (“roaching”)',
  'Learned the sound of the fridge door',
  'Met a cat. Stayed calm.',
  'Walked past a busy café without flinching',
  'Rode in a car without panting',
  'First night alone inside a house',
  'Found out what a squeaky toy is',
  'Asked to go out by standing at the door',
  'Wore a coat in the rain',
];

const waiting = (hers: string) => [
  'Photos updated on the rescue’s website',
  'An adoption day at the park. No match yet.',
  'Still waiting. Lots of naps.',
  `Someone asked about ${hers}, then chose another dog`,
  'Learned “sit” for a treat (sort of)',
  'Another quiet week on the foster’s couch',
];

/** One line per week in care. Long rescue stays include moves between foster homes. */
function careLog(weeks: number, via: 'gap' | 'rescue', seed: number, hers: string): string[] {
  const WAITING = waiting(hers);
  const moves = via === 'rescue' && weeks >= 8 ? new Set([Math.round(weeks / 3), Math.round((2 * weeks) / 3)]) : new Set<number>();
  let m = 0;
  let w = 0;
  return Array.from({ length: weeks }, (_, i) => {
    if (moves.has(i + 1)) return 'Moved to a new foster home';
    if (m < MILESTONES.length && (i < 10 || i % 2 === 0)) return MILESTONES[(seed + 5 * m++) % MILESTONES.length];
    return WAITING[(seed + w++) % WAITING.length];
  });
}

export function Foster({ birth, after, onNext }: { birth: Birth; after: After; onNext: () => void }) {
  const care = after.care!;
  const reduced = prefersReducedMotion();
  const [week, setWeek] = useState(reduced ? care.weeks : 0);
  const p = pron(birth.sex);
  const log = careLog(care.weeks, care.via, birth.name.length, p.hers);
  const step = Math.max(250, Math.min(900, 9000 / care.weeks));
  useEffect(() => {
    if (reduced || week >= care.weeks) return;
    const t = setTimeout(() => setWeek((w) => w + 1), step);
    return () => clearTimeout(t);
  }, [week, care.weeks, reduced, step]);
  const done = week >= care.weeks;
  const vsAvg = care.weeks - GAP_STAY_WEEKS;
  const rescue = care.via === 'rescue';
  return (
    <Screen label="Foster and adoption" tone="home">
      <Kicker>{rescue ? `Rescue group · ${pct(DEST_RESCUE)} of retirees in 2021` : `GAP · ${pct(DEST_GAP)} of retirees in 2021`} · in care</Kicker>
      <h1 className="title">Learning to be a pet</h1>
      <p className="lede">
        Kennel dogs have rarely seen stairs, glass doors or a sofa. Foster carers teach them, one week at a time, until a family comes.
      </p>
      <div className="weeks" aria-label={`Week ${week} of ${care.weeks}`}>
        {Array.from({ length: care.weeks }, (_, i) => (
          <span key={i} className={`weeks__cell${i < week ? ' is-done' : ''}${log[i] === 'Moved to a new foster home' ? ' is-move' : ''}`} />
        ))}
      </div>
      <ul className="milestones">
        {log.slice(0, week).map((line, i) => (
          <li key={i} className={line === 'Moved to a new foster home' ? 'is-move' : undefined}>
            <span className="mono muted">Week {i + 1}</span> {line}
          </li>
        ))}
      </ul>
      {!done && <button className="btn btn--ghost skip" onClick={() => setWeek(care.weeks)}>Skip ahead</button>}
      {done && (
        <div className="reveal">
          <p className="big">Week {care.weeks}: {birth.name.split(' ').slice(-1)[0]} goes home.</p>
          {rescue ? (
            <>
              <p>
                {care.weeks} weeks with the rescue{care.weeks >= 8 ? `, across ${RESCUE_FOSTER_HOMES} foster homes` : ''}. Non-profit rescues often
                take longer than GAP’s average of about {GAP_STAY_WEEKS} weeks: Amazing Greys says most of its dogs spend at least 8 weeks in foster
                care, and Greyt Greys Rescue says anywhere from 3 weeks to 3 or 4 months. <Badge kind="unverified" />
              </p>
              <p className="muted">Betsy waited {betsyRescueText()}.</p>
            </>
          ) : (
            <p>
              {care.weeks} weeks with GAP. The GAP average is about {GAP_STAY_WEEKS} weeks
              {vsAvg === 0 ? ', right on it.' : vsAvg < 0 ? `; ${p.she} was quicker.` : `; ${p.she} took a little longer.`}
            </p>
          )}
          <button className="btn" onClick={onNext}>See your life</button>
        </div>
      )}
    </Screen>
  );
}
