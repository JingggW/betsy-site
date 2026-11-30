import { useEffect, useRef } from 'react';
import { ODDS, ODDS_GROUPS, type Odd } from '../sim/odds';
import { BETSY } from '../sim/betsy';
import { Badge } from './common';

/** "Where the odds come from", generated from odds.ts. */
export function Sources({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const groups = Object.keys(ODDS_GROUPS) as Odd['group'][];
  return (
    <dialog ref={ref} className="sources" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sources__inner">
        <header className="sources__head">
          <h2>Where the odds come from</h2>
          <button className="btn btn--ghost" onClick={onClose} aria-label="Close">Close</button>
        </header>
        {groups.map((g) => (
          <section key={g}>
            <h3>{ODDS_GROUPS[g]}</h3>
            <dl>
              {ODDS.filter((o) => o.group === g).map((o) => (
                <div key={o.id} className="sources__row">
                  <dt>
                    {o.label} {o.isEstimate && <Badge kind="estimate" />} {!o.verified && <Badge kind="unverified" />}
                  </dt>
                  <dd>
                    <strong>{o.display}</strong>
                    {o.note && <span className="muted"> {o.note}</span>}
                    <span className="sources__links">
                      {o.sources.map((s) => (s.url ? <a key={s.name} href={s.url} target="_blank" rel="noopener">{s.name}</a> : <span key={s.name}>{s.name}</span>))}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <section>
          <h3>Betsy’s races</h3>
          <p>
            Race-by-race data for Aston Tatum, her litter and her pedigree:{' '}
            <a href={BETSY.source} target="_blank" rel="noopener">The Greyhound Recorder</a>. Statistics: GWIC, GRNSW and GAP NSW.
          </p>
        </section>
      </div>
    </dialog>
  );
}
