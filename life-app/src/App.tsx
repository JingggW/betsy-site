import { useCallback, useRef, useState } from 'react';
import { SITE_HOME_URL } from './paths';
import { afterRacing, Career, nonRacerLeavesAge, rollBirth, rollRearing, type Birth as BirthT, type Life } from './sim/engine';
import { makeRng, randomSeed, type Rng } from './sim/rng';
import { ODDS, PUPS_PER_YEAR } from './sim/odds';

const PUPS_SOURCE = ODDS.find((o) => o.id === 'pups')!.sources[0];
import { loadHistory, saveLife, summarise, type PastLife } from './history';
import { Birth } from './ui/Birth';
import { Rearing } from './ui/Rearing';
import { Career as CareerScreen } from './ui/Career';
import { AfterRacing, Breeding, Death, Foster } from './ui/Life';
import { Ending } from './ui/Ending';
import { Sources } from './ui/Sources';
import { Screen } from './ui/common';
import { BetsyStory } from './ui/BetsyStory';

type Stage = 'betsy' | 'landing' | 'birth' | 'rearing' | 'career' | 'death' | 'after' | 'breeding' | 'foster' | 'ending';

/** One playthrough. Same stage functions, same draw order as simulateLife(). */
interface Play {
  seed: number;
  rng: Rng;
  birth: BirthT;
  rearing?: ReturnType<typeof rollRearing>;
  career?: Career;
  leftMonths?: number;
  after?: ReturnType<typeof afterRacing>;
  life?: Life;
}

function toLife(p: Play): Life {
  const c = p.career;
  const career = c ? { skill: c.skill, debutMonths: c.debutMonths, starts: c.starts, end: c.end!, retireMonths: c.ageMonths } : null;
  if (c?.end === 'died') {
    return {
      birth: p.birth, rearing: p.rearing!, raced: true, career, leftRacingMonths: c.ageMonths, destination: null,
      breeding: null, care: null, outcome: 'died-at-track', endMonths: c.ageMonths,
    };
  }
  const a = p.after!;
  return {
    birth: p.birth, rearing: p.rearing!, raced: !!c, career, leftRacingMonths: p.leftMonths!, destination: a.destRoll.dest,
    breeding: a.breeding, care: a.care, outcome: a.outcome, endMonths: a.endMonths,
  };
}

function Landing({ history, onStart, onBetsy, onSources }: { history: PastLife[]; onStart: () => void; onBetsy: () => void; onSources: () => void }) {
  const s = summarise(history);
  return (
    <Screen label="Start">
      <div className="landing">
        <p className="kicker">New South Wales · one life</p>
        <h2 className="landing__hook">
          About {(Math.round(PUPS_PER_YEAR / 100) * 100).toLocaleString('en-AU')} greyhound
          pups were born in NSW in 2018/19.
        </h2>
        <p className="landing__you">You are one of them.</p>
        <div className="landing__actions">
          <button className="btn btn--big" onClick={onStart}>Be born</button>
          <button className="linkbtn landing__betsy" onClick={onBetsy}>or live Betsy’s life →</button>
        </div>
        {s.lives > 0 && (
          <p className="muted landing__history">
            You’ve lived {s.lives} {s.lives === 1 ? 'life' : 'lives'}: {s.raced} raced, {s.died} died at the track, {s.mums} became mums.
          </p>
        )}
        <p className="landing__foot">
          Pup count: <a href={PUPS_SOURCE.url} target="_blank" rel="noopener">{PUPS_SOURCE.name}</a>.
          Every chance in this game is a real NSW industry figure; estimates are marked.{' '}
          <button className="linkbtn" onClick={onSources}>Where the odds come from</button>
        </p>
      </div>
    </Screen>
  );
}

export function App() {
  const [stage, setStage] = useState<Stage>('landing');
  const [history, setHistory] = useState<PastLife[]>(loadHistory);
  const [sources, setSources] = useState(false);
  const play = useRef<Play | null>(null);
  const [, bump] = useState(0);

  const go = useCallback((s: Stage) => {
    setStage(s);
    window.scrollTo({ top: 0 });
  }, []);

  const finish = useCallback(() => {
    const p = play.current!;
    p.life = toLife(p);
    setHistory(saveLife(p.life));
    go(p.life.outcome === 'died-at-track' ? 'death' : 'ending');
  }, [go]);

  const start = () => {
    // ?seed=123 replays a particular life (first life only).
    const q = Number(new URLSearchParams(location.search).get('seed'));
    const seed = !play.current && Number.isInteger(q) && q > 0 ? q : randomSeed();
    const rng = makeRng(seed);
    play.current = { seed, rng, birth: rollBirth(rng) };
    bump((x) => x + 1);
    go('birth');
  };

  const toAfter = (leftMonths: number) => {
    const p = play.current!;
    p.leftMonths = leftMonths;
    p.after = afterRacing(p.rng, p.birth, leftMonths);
    go('after');
  };

  const p = play.current;

  return (
    <>
      {stage !== 'death' && (
        <header className="topbar">
          <a className="topbar__brand" href={SITE_HOME_URL}>Betsy</a>
          <nav className="topbar__links" aria-label="Main">
            <a href={`${SITE_HOME_URL}naps`}>Naps</a>
            <a href={`${SITE_HOME_URL}wardrobe`}>Wardrobe</a>
            <a href={`${SITE_HOME_URL}travel`}>Travel</a>
            <a href={import.meta.env.BASE_URL} aria-current="page">Life</a>
            <a href={`${SITE_HOME_URL}verse/`}>Verse</a>
          </nav>
        </header>
      )}
      {stage === 'landing' && <Landing history={history} onStart={start} onBetsy={() => go('betsy')} onSources={() => setSources(true)} />}
      {stage === 'betsy' && <BetsyStory onRandom={start} onBack={() => go(play.current?.life ? 'ending' : 'landing')} />}
      {stage === 'birth' && p && <Birth birth={p.birth} onNext={() => go('rearing')} />}
      {stage === 'rearing' && p && (
        <Rearing
          birth={p.birth}
          onRoll={(score) => (p.rearing = rollRearing(p.rng, score))}
          onNext={(raced) => {
            if (raced) {
              p.career = new Career(p.rng);
              go('career');
            } else {
              toAfter(nonRacerLeavesAge(p.rng));
            }
          }}
        />
      )}
      {stage === 'career' && p?.career && (
        <CareerScreen
          birth={p.birth}
          career={p.career}
          onEnd={() => (p.career!.end === 'died' ? finish() : toAfter(p.career!.ageMonths))}
        />
      )}
      {stage === 'death' && p?.career && (
        <Death birth={p.birth} start={p.career.starts[p.career.starts.length - 1]} onNext={() => go('ending')} />
      )}
      {stage === 'after' && p?.after && (
        <AfterRacing
          birth={p.birth}
          raced={!!p.career}
          careerEnd={p.career?.end ?? null}
          leftMonths={p.leftMonths!}
          after={p.after}
          onNext={() => (p.after!.breeding?.roll.hit ? go('breeding') : p.after!.care ? go('foster') : finish())}
        />
      )}
      {stage === 'breeding' && p?.after && <Breeding birth={p.birth} after={p.after} onNext={() => go('foster')} />}
      {stage === 'foster' && p?.after && <Foster birth={p.birth} after={p.after} onNext={finish} />}
      {stage === 'ending' && p?.life && (
        <Ending life={p.life} history={history} onReplay={start} onBetsy={() => go('betsy')} onSources={() => setSources(true)} />
      )}
      <Sources open={sources} onClose={() => setSources(false)} />
      <footer className="credit">
        Race data: The Greyhound Recorder. Statistics: GWIC, GRNSW, GAP NSW. <a href={SITE_HOME_URL}>Betsy’s home</a>
      </footer>
    </>
  );
}
