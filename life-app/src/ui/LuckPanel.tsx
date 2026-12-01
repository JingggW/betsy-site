// "Betsy's luck", in two layers: the odds she beat, then what an injury can mean.
// Kept short on purpose; every figure comes from odds.ts and links to its source.
import { useMemo } from 'react';
import { betsyLuck, betsyStarts } from '../sim/betsy';
import {
  NOW_EUTH_AT_RACE_INJURY_Q2_2026, NOW_EUTH_AT_TRACK_FY1819, NOW_EUTH_AT_TRACK_FY2526, NOW_EUTH_OFF_TRACK_INJURY_Q2_2026,
  NOW_INJURIES_2018_TO_JUN_2026, NOW_Q2_2026_DIED_AT_TRACK, NOW_Q2_2026_DIED_OF_TRACK_INJURY, NOW_Q2_2026_INJURIES, ODDS,
} from '../sim/odds';
import { pct } from './common';

function Cite({ id }: { id: string }) {
  const s = ODDS.find((o) => o.id === id)?.sources[0];
  if (!s) return null;
  return (
    <a className="cite" href={s.url} target="_blank" rel="noopener" title={s.name}>
      source
    </a>
  );
}

export function LuckPanel({ withTitle = true }: { withTitle?: boolean }) {
  const luck = useMemo(betsyLuck, []);
  const n = betsyStarts().length;
  return (
    <section className="luck" aria-label="Betsy's luck">
      {withTitle && <h2 className="title title--sm">Betsy’s luck</h2>}
      <p className="lede">Betsy survived {n} races. That sounds lucky, until you count the injuries.</p>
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

      <h3 className="luck__h">An injury isn’t always a sore leg</h3>
      <ul className="luck__facts">
        <li>
          November 2026, two days apart: Tralee Bubba at Gunnedah, Hara’s Frankie at Casino. Both had broken legs. Both were put down at the
          track. <Cite id="now-nov-2026" />
        </li>
        <li>
          April to June 2026 in NSW: {NOW_Q2_2026_INJURIES} race injuries. {NOW_Q2_2026_DIED_AT_TRACK} dogs died at the track, and{' '}
          {NOW_Q2_2026_DIED_OF_TRACK_INJURY} more died of their injuries. <Cite id="now-injuries" />
        </li>
        <li>
          In the same three months, {NOW_EUTH_AT_RACE_INJURY_Q2_2026 + NOW_EUTH_OFF_TRACK_INJURY_Q2_2026} greyhounds were put down because of
          injury. <Cite id="now-euth" />
        </li>
        <li>
          Since 2018: {NOW_INJURIES_2018_TO_JUN_2026.toLocaleString('en-AU')} race injuries on NSW tracks. More than 8 a day.{' '}
          <Cite id="now-injuries" />
        </li>
      </ul>
      <p className="muted">
        Fewer die at the track now: {NOW_EUTH_AT_TRACK_FY1819} were put down there in 2018/19, {NOW_EUTH_AT_TRACK_FY2526} in 2025/26. Fewer is not
        none. <Cite id="now-euth-trend" />
      </p>
    </section>
  );
}
