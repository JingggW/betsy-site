// "Betsy's luck", in two layers: the odds she beat, then what an injury can mean.
// Every figure comes from odds.ts or Betsy's record, and each claim links to its source.
import { useMemo } from 'react';
import { betsyLuck, betsyStarts } from '../sim/betsy';
import {
  NOW_EUTH_AT_RACE_INJURY_Q2_2026, NOW_EUTH_AT_TRACK_FY1819, NOW_EUTH_AT_TRACK_FY2526, NOW_EUTH_NOTIFICATIONS_Q2_2026,
  NOW_EUTH_OFF_TRACK_INJURY_Q2_2026, NOW_INJURIES_2018_TO_JUN_2026, NOW_Q2_2026_DIED_AT_TRACK, NOW_Q2_2026_DIED_OF_TRACK_INJURY,
  NOW_Q2_2026_INJURIES, ODDS,
} from '../sim/odds';
import { pct } from './common';

const src = (id: string) => ODDS.find((o) => o.id === id)?.sources[0];

function Cite({ id }: { id: string }) {
  const s = src(id);
  if (!s) return null;
  return (
    <span className="cite">
      {' '}(<a href={s.url} target="_blank" rel="noopener">{s.name}</a>)
    </span>
  );
}

export function LuckPanel({ withTitle = true }: { withTitle?: boolean }) {
  const luck = useMemo(betsyLuck, []);
  const n = betsyStarts().length;
  return (
    <section className="luck" aria-label="Betsy's luck">
      {withTitle && <h2 className="title title--sm">Betsy’s luck</h2>}
      <p className="lede">Betsy survived {n} starts. That sounds lucky, until you count injuries.</p>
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

      <h3 className="luck__h">And an injury isn’t always a sore leg</h3>
      <ul className="luck__facts">
        <li>
          A serious fracture can end at the track. In November 2026 two NSW greyhounds were euthanased by the on-track vet in two days:
          Tralee Bubba at Gunnedah on 12 November, with fractures to the radius, ulna, carpus and metatarsals, and Hara’s Frankie at Casino
          on 13 November, with a compound comminuted foreleg fracture.
          <Cite id="now-nov-2026" />
        </li>
        <li>
          In April to June 2026, NSW owners and trainers reported {NOW_EUTH_NOTIFICATIONS_Q2_2026} euthanasias. {NOW_EUTH_AT_RACE_INJURY_Q2_2026}{' '}
          happened at a race meeting because of injury. Another {NOW_EUTH_OFF_TRACK_INJURY_Q2_2026}, more than a quarter, were away from the track
          because of injury; the report doesn’t say how those injuries happened.
          <Cite id="now-euth" />
        </li>
        <li>
          From January 2018 to June 2026, {NOW_INJURIES_2018_TO_JUN_2026.toLocaleString('en-AU')} race injury incidents were recorded on NSW
          tracks, more than 8 a day. In April to June 2026 alone: {NOW_Q2_2026_INJURIES} injury incidents, {NOW_Q2_2026_DIED_AT_TRACK} greyhounds
          died at racetracks, and {NOW_Q2_2026_DIED_OF_TRACK_INJURY} more died of injuries sustained there.
          <Cite id="now-injuries" />
        </li>
      </ul>
      <p className="muted">
        It is getting better: GWIC recorded {NOW_EUTH_AT_TRACK_FY1819} greyhounds euthanased at the racetrack in 2018/19, and{' '}
        {NOW_EUTH_AT_TRACK_FY2526} in 2025/26. Better isn’t none.
        <Cite id="now-euth-trend" />
      </p>
      <p className="muted small">
        These steps aren’t independent, so we don’t multiply them into one number. Sources: GWIC injury reports, GWIC Life Cycle Report
        Apr–Jun 2026, RSPCA NSW, and stewards’ reports via the Coalition for the Protection of Greyhounds.
      </p>
    </section>
  );
}
