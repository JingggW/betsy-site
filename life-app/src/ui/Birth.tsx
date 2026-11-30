import { useEffect, useState } from 'react';
import type { Birth as BirthT } from '../sim/engine';
import { LITTER_MEAN } from '../sim/odds';
import { COAT_FILL, Kicker, PupIcon, Screen, pron } from './common';
import { prefersReducedMotion } from './motion';

const OTHER_COATS = ['#1d1d1f', '#6b4a2b', '#c99a62', '#6f7b86', '#b0673a', '#55606a', '#e9e4da'];

export function Birth({ birth, onNext }: { birth: BirthT; onNext: () => void }) {
  const n = birth.litter.length;
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(reduced ? n : 0);
  const [spot, setSpot] = useState<number | null>(reduced ? birth.youIndex : null);
  const [revealed, setRevealed] = useState(reduced);
  const p = pron(birth.sex);

  useEffect(() => {
    if (reduced) return;
    const timers: number[] = [];
    for (let i = 1; i <= n; i++) timers.push(window.setTimeout(() => setShown(i), 260 * i));
    // The spotlight hops along the litter, slowing, and stops on you.
    let t = 260 * n + 400;
    const hops = n + birth.youIndex + 1;
    for (let h = 0; h < hops; h++) {
      t += 60 + (h / hops) ** 3 * 340;
      const at = h % n;
      timers.push(window.setTimeout(() => setSpot(at), t));
    }
    timers.push(window.setTimeout(() => setRevealed(true), t + 700));
    return () => timers.forEach(clearTimeout);
  }, [n, birth.youIndex, reduced]);

  const skip = () => {
    setShown(n);
    setSpot(birth.youIndex);
    setRevealed(true);
  };

  return (
    <Screen label="Birth">
      <Kicker>Whelping box · NSW</Kicker>
      <h1 className="title">A litter of {n}</h1>
      <p className="lede">
        {shown < n ? 'They arrive one at a time.' : revealed ? 'One of them is you.' : 'Which one is you?'}
      </p>
      <div className="litter" aria-live="polite">
        {birth.litter.map((pup, i) => (
          <div
            key={pup.name}
            className={`litter__pup${i < shown ? ' is-in' : ''}${spot === i ? ' is-spot' : ''}${revealed && i === birth.youIndex ? ' is-you' : ''}`}
          >
            <PupIcon fill={i === birth.youIndex ? COAT_FILL[birth.coat] : OTHER_COATS[(i * 3 + n) % OTHER_COATS.length]} size={54} />
            {revealed && i === birth.youIndex && <span className="litter__you">you</span>}
          </div>
        ))}
      </div>

      {revealed ? (
        <section className="formcard" aria-label="Your form card">
          <div className="formcard__head">
            <span>Racing name</span>
            <span>{birth.sex === 'F' ? 'Bitch' : 'Dog'}</span>
          </div>
          <h2 className="formcard__name">{birth.name}</h2>
          <dl className="formcard__rows">
            <div><dt>Colour</dt><dd>{birth.coat}</dd></div>
            <div><dt>Litter</dt><dd>{n} pups (NSW average about {Math.round(LITTER_MEAN)})</dd></div>
            <div><dt>Kennel</dt><dd>{birth.kennel}</dd></div>
          </dl>
          <details className="formcard__litter">
            <summary>{p.Her} littermates</summary>
            <ul>
              {birth.litter.filter((_, i) => i !== birth.youIndex).map((x) => (
                <li key={x.name}>{x.name} <span className="muted">({x.sex === 'F' ? 'bitch' : 'dog'})</span></li>
              ))}
            </ul>
          </details>
          <button className="btn" onClick={onNext}>Grow up</button>
        </section>
      ) : (
        <button className="btn btn--ghost skip" onClick={skip}>Skip</button>
      )}
    </Screen>
  );
}
