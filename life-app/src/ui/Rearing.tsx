import { useEffect, useRef, useState } from 'react';
import { raceChance, type Birth, type Roll } from '../sim/engine';
import { LURE_NUDGE_MAX, P_RACE, P_RACE_EARLIER } from '../sim/odds';
import { RiskBar } from './Dice';
import { Badge, COAT_FILL, Kicker, Screen, pct, pron } from './common';
import { useFrame } from './motion';

const GAME_MS = 7000;
const ZONE_NEAR = 0.015;
const ZONE_FAR = 0.1;

/** Hold to run, let go to ease off. Stay just behind the lure. Returns 0–1. */
function LureGame({ coat, onDone }: { coat: string; onDone: (score: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(GAME_MS);
  const holding = useRef(false);
  const s = useRef({ lure: 0.2, pup: 0.03, v: 0, inZone: 0, total: 0, stride: 0 });

  const setHold = (h: boolean) => {
    holding.current = h;
    if (h && !running && left === GAME_MS) setRunning(true);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setHold(e.type === 'keydown');
      }
    };
    window.addEventListener('keydown', k);
    window.addEventListener('keyup', k);
    return () => {
      window.removeEventListener('keydown', k);
      window.removeEventListener('keyup', k);
    };
  });

  const draw = () => {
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
    const st = s.current;
    const scale = w * 3.2; // track units → px
    const lureX = w * 0.72;
    const toX = (u: number) => lureX - (st.lure - u) * scale;
    g.fillStyle = '#c9a56d';
    g.fillRect(0, 0, w, h);
    // sand texture lines scrolling past
    g.strokeStyle = 'rgba(90,60,30,.18)';
    g.lineWidth = 1;
    for (let i = -2; i < 30; i++) {
      const u = Math.floor(st.lure * 40) / 40 - i / 40;
      const x = toX(u);
      g.beginPath();
      g.moveTo(x, h * 0.25);
      g.lineTo(x - 18, h);
      g.stroke();
    }
    // rail
    g.fillStyle = '#f2ead8';
    g.fillRect(0, h * 0.16, w, 4);
    // zone
    const zoneOk = st.lure - st.pup >= ZONE_NEAR && st.lure - st.pup <= ZONE_FAR;
    g.fillStyle = zoneOk ? 'rgba(120,200,140,.35)' : 'rgba(255,255,255,.18)';
    g.fillRect(toX(st.lure - ZONE_FAR), h * 0.22, (ZONE_FAR - ZONE_NEAR) * scale, h * 0.7);
    // lure on its arm
    g.strokeStyle = '#2a2a2a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(lureX + 8, h * 0.18);
    g.lineTo(lureX + 4, h * 0.5);
    g.stroke();
    g.fillStyle = '#f7f3ea';
    g.beginPath();
    g.ellipse(lureX, h * 0.56, 13, 9, 0, 0, Math.PI * 2);
    g.fill();
    // pup
    const px = toX(st.pup);
    const py = h * 0.6;
    g.fillStyle = coat;
    g.beginPath();
    g.ellipse(px - 16, py, 20, 8, -0.05, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(px + 7, py - 8, 9, 5, -0.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = coat;
    g.lineWidth = 3.5;
    g.lineCap = 'round';
    const a = Math.sin(st.stride) * 0.9;
    const leg = (x: number, ang: number) => {
      g.beginPath();
      g.moveTo(x, py + 4);
      g.lineTo(x + Math.sin(ang) * 14, py + 4 + Math.cos(ang) * 12);
      g.stroke();
    };
    leg(px - 4, a);
    leg(px - 8, -a);
    leg(px - 28, -a + 0.3);
    leg(px - 32, a + 0.3);
    g.beginPath();
    g.moveTo(px - 35, py - 2);
    g.quadraticCurveTo(px - 50, py - 6 + a * 4, px - 56, py + 4);
    g.stroke();
  };

  useEffect(draw, []);

  useFrame(running, (elapsed, dt) => {
    const st = s.current;
    const t = elapsed / 1000;
    const d = dt / 1000;
    const lv = 0.17 + 0.07 * Math.sin(t * 1.6) + 0.05 * Math.sin(t * 3.3 + 1);
    st.lure += lv * d;
    st.v += (holding.current ? 0.55 : -0.4) * d;
    st.v = Math.max(0, Math.min(0.36, st.v));
    st.pup += st.v * d;
    if (st.pup > st.lure - 0.004) {
      st.pup = st.lure - 0.004;
      st.v = lv * 0.5;
    }
    st.stride += st.v * d * 120;
    const gap = st.lure - st.pup;
    st.total += d;
    if (gap >= ZONE_NEAR && gap <= ZONE_FAR) st.inZone += d;
    draw();
    const remaining = Math.max(0, GAME_MS - elapsed);
    setLeft(remaining);
    if (remaining === 0) {
      setRunning(false);
      onDone(st.total ? st.inZone / st.total : 0.5);
    }
  });

  return (
    <div className="lure">
      <canvas
        ref={canvas}
        className="lure__canvas"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setHold(true);
        }}
        onPointerUp={() => setHold(false)}
        onPointerCancel={() => setHold(false)}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Chase the lure. Press and hold to run, let go to ease off."
      />
      <div className="lure__bar">
        <span>{running ? 'Stay in the light patch behind the lure' : left === GAME_MS ? 'Press and hold to start' : 'Done'}</span>
        <span className="mono">{(left / 1000).toFixed(1)}s</span>
      </div>
    </div>
  );
}

export function Rearing({ birth, onRoll, onNext }: { birth: Birth; onRoll: (score: number) => Roll; onNext: (raced: boolean) => void }) {
  const p = pron(birth.sex);
  const [score, setScore] = useState<number | null>(null);
  const [result, setResult] = useState<Roll | null>(null);
  const [landed, setLanded] = useState(false);
  const chance = raceChance(score ?? 0.5);
  const nudge = chance - P_RACE;
  const coatFill = COAT_FILL[birth.coat] ?? '#6b4a2b';

  return (
    <Screen label="Rearing">
      <Kicker>12 months old · education</Kicker>
      <h1 className="title">Chase the lure</h1>
      {score === null && (
        <>
          <p className="lede">
            Around a year old, pups are taught to chase. Hold to run, let go to ease off. Stay close behind the lure without
            running up on it.
          </p>
          <LureGame coat={coatFill} onDone={setScore} />
          <button className="btn btn--ghost skip" onClick={() => setScore(0.5)}>Skip the mini-game</button>
        </>
      )}
      {score !== null && (
        <>
          <p className="lede">
            {Math.abs(nudge) < 0.0005 ? (
              <>The odds stay where they are. </>
            ) : (
              <>
                You stayed close {pct(score)} of the time. That moves the odds {nudge > 0 ? 'up' : 'down'} by{' '}
                {(Math.abs(nudge) * 100).toFixed(1)} points.{' '}
              </>
            )}
            <Badge kind="estimate" />
          </p>
          <p className="note">
            Honest version: a mini-game can’t make a racing dog. In NSW about {pct(P_RACE)} of pups go on to race (up from{' '}
            {pct(P_RACE_EARLIER)}). The game lets your chase move that by at most {(LURE_NUDGE_MAX * 100).toFixed(0)} points.
          </p>
          <RiskBar
            segments={[
              { p: chance, label: 'Goes on to race', tone: 'good' },
              { p: 1 - chance, label: 'Never races', tone: 'alt' },
            ]}
            u={result?.u ?? null}
            onLanded={() => setLanded(true)}
          />
          {!result && <button className="btn" onClick={() => setResult(onRoll(score))}>Trial day</button>}
          {result && landed && (
            <div className="reveal">
              {result.hit ? (
                <p className="big">{birth.name} qualifies. {p.She} will race.</p>
              ) : (
                <p className="big">{birth.name} never makes it to a race.</p>
              )}
              {!result.hit && (
                <p className="note">
                  Some pups won’t chase, some are too slow, some are injured young. Where they go next is the same roll as
                  for retired racers.
                </p>
              )}
              <button className="btn" onClick={() => onNext(result.hit)}>{result.hit ? 'To the track' : 'What happens next'}</button>
            </div>
          )}
        </>
      )}
    </Screen>
  );
}
