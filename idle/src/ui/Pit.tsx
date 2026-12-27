// The Cinder Pit tab: pick a side, stake obols and watch the bout on the Molten Forge.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { pitSettlement, pitWager, skipPair, type PitBout } from '../application/pit.ts';
import { loadHades } from '../fight/arena.ts';
import {
  candidatesFor, gearLine, HOUSE_CUT, maxStake, oddsFrom, payoutOf, PIT_MAP, pitCard, pitRecord,
  trialSeed, TRIALS, type PitCard, type PitFighter, type Settlement
} from '../rules/pit.ts';
import { runBout, type SimApi } from '../rules/arena/index.ts';
import type { Game } from '../state/store.ts';
import { fmt } from './format.ts';
import { Icon } from './icons.tsx';
import { perform } from './perform.ts';
import { Watch } from './Watch.tsx';
import { boonsOf, type Boon } from '../rules/boons.ts';

const simApi = async (): Promise<SimApi> => (await loadHades()).Sim;

// Odds for a card take a couple dozen headless bouts; run them a few at a time so the page stays
// smooth, and keep the answer for the session.
const oddsCache = new Map<string, [number, number]>();
const oddsKey = (card: PitCard) => `${card.seed}:${card.around}:${card.candidates}`;
export async function oddsFor(card: PitCard): Promise<[number, number]> {
  const known = oddsCache.get(oddsKey(card));
  if (known) return known;
  const sim = await simApi();
  let left = 0;
  for (let i = 0; i < TRIALS; i++) {
    const w = runBout(sim, card.slots, trialSeed(card, i), PIT_MAP);
    left += w === 0 ? 1 : w === null ? .5 : 0;
    if (i % 4 === 3) await new Promise(r => setTimeout(r, 0));
  }
  const odds = oddsFrom(left, TRIALS);
  oddsCache.set(oddsKey(card), odds);
  return odds;
}

/** The bout on screen; a free one has no side. */
type Show = PitBout | { card: PitCard; side: null; stake: 0 };

export function Pit({ game, say, onFreeBoutEnd }: {
  game: Game; say: (m: string | null) => void; onFreeBoutEnd: () => void;
}) {
  const { shade } = game;
  const rec = pitRecord(shade);
  const card = useMemo(() => pitCard(shade, rec.n, shade.level, candidatesFor(shade.wager)), [shade.seed, rec.n, shade.level, shade.wager]);
  const [odds, setOdds] = useState<[number, number] | null>(() => oddsCache.get(oddsKey(card)) ?? null);
  const [side, setSide] = useState<0 | 1>(0);
  const cap = Math.min(shade.purse, maxStake(shade));
  const [stake, setStake] = useState(() => Math.max(1, Math.floor(cap / 10)));
  const [show, setShow] = useState<Show | null>(null);
  const [result, setResult] = useState<Settlement | null>(null);

  useEffect(() => {
    let alive = true;
    setOdds(oddsCache.get(oddsKey(card)) ?? null);
    oddsFor(card).then(o => {
      if (!alive) return;
      setOdds(o);
      // Start on a side that takes bets.
      setSide(s => o[s] ? s : (1 - s) as 0 | 1);
    }).catch(error => console.error(error));
    return () => { alive = false; };
  }, [card]);

  /** Pays the wager on card `n`, if it is still open; only a saved payment is answered. */
  const settleOpen = async (n: number) => {
    const sim = await simApi();
    if (shade.wager?.n !== n) return null;
    const settled = game.execute(pitSettlement(sim, n));
    if (settled.ok) return settled.value;
    say(settled.error);
    return null;
  };

  // A wager left open by a closed tab or a reload is settled from the same seed it was placed on.
  useEffect(() => {
    if (!shade.wager || show) return;
    settleOpen(shade.wager.n).then(done => { if (done) say(verdictOf(done)); });
  }, [shade.wager, show]); // eslint-disable-line react-hooks/exhaustive-deps

  const stakeNow = Math.max(0, Math.min(Math.floor(stake) || 0, cap));
  const boons = boonsOf(card.slots);
  const backedName = card.fighters[side].name.split(' ')[0];
  const returns = odds?.[side] ? payoutOf(stakeNow, odds[side]) : null;
  const back = () => {
    if (!odds) return;
    const placed = game.execute(pitWager({ n: rec.n, around: shade.level, side, stake: stakeNow, odds }));
    if (!placed.ok) return say(placed.error);
    setResult(null);
    setShow(placed.value);
  };
  const watchFree = () => {
    if (!perform(game, say, skipPair).ok) return;
    setResult(null);
    setShow({ card, side: null, stake: 0 });
  };
  const ended = useCallback(() => {
    settleOpen(show!.card.n).then(done => { if (done) setResult(done); });
  }, [game, say, show]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback(() => {
    setShow(null);
    setResult(null);
  }, []);

  const net = rec.returned - rec.staked;
  return (
    <section className="stack pit">
      <div className="card pit-hero">
        <h2><Icon name="pit" /> The Cinder Pit</h2>
        <p>Two of the damned are chained in the Molten Forge. Back one, stake your obols and watch them fight it out. The odds come from {TRIALS} trial bouts; the house keeps {Math.round(HOUSE_CUT * 100)}%. Each fighter has drawn a boon for the bout, and the odds count it.</p>
      </div>
      <div className="card">
        <div className="row"><h2>Bout {rec.n + 1}</h2><span className="muted">{odds ? 'Odds set' : 'Reading the embers…'}</span></div>
        <div className="pit-pair">
          {card.fighters.map((f, i) => (
            <Side key={f.name} f={f} i={i as 0 | 1} odds={odds?.[i]} on={side === i} pick={() => setSide(i as 0 | 1)} boon={boons[i as 0 | 1]} />
          ))}
        </div>
        <details className="pit-boons">
          <summary>What the boons do</summary>
          {boons.map((b, i) => b && <p key={i}><strong>{card.fighters[i]!.name}</strong> · <b style={{ color: b.color }}>{b.name}</b><small>{b.text}</small></p>)}
        </details>
        <div className="stake">
          <label>Stake <input type="number" inputMode="numeric" min={1} max={cap} value={stake} onChange={e => setStake(Number(e.target.value))} /></label>
          <div className="chips">
            {[.1, .25, .5, 1].map(share => (
              <button key={share} onClick={() => setStake(Math.max(1, Math.floor(cap * share)))} disabled={cap < 1}>{share === 1 ? 'Max' : `${share * 100}%`}</button>
            ))}
          </div>
        </div>
        {returns !== null && stakeNow > 0 && <>
          <dl className="facts pit-payout">
            <div><dt>Returned if {backedName} wins</dt><dd>{fmt(returns)}</dd></div>
            <div><dt>Your profit</dt><dd className="gold">+{fmt(returns - stakeNow)}</dd></div>
          </dl>
          <p className="fine">The returned total includes your {fmt(stakeNow)} stake. If {backedName} loses, you get nothing back.</p>
        </>}
        <button className="primary wide" disabled={!odds || !odds[side] || stakeNow < 1 || !!shade.wager} onClick={back}>
          {!odds ? 'Reading the embers…' : !odds[side] ? `No bets on ${backedName}: too sure a thing`
            : `Stake ${fmt(stakeNow)} on ${backedName}`}
        </button>
        <div className="row pit-more">
          <button data-tutor="pit" onClick={watchFree} disabled={!!shade.wager}><Icon name="eye" size={18} /> Watch without a stake</button>
          <button onClick={() => perform(game, say, skipPair)} disabled={!!shade.wager}>Next pair →</button>
        </div>
        <p className="fine">You can stake up to {fmt(maxStake(shade))} obols at your level. A draw returns the stake.</p>
      </div>
      <div className="card">
        <h2>Your record</h2>
        <dl className="facts">
          <div><dt>Bouts backed</dt><dd>{fmt(rec.bouts)}</dd></div>
          <div><dt>Won</dt><dd>{fmt(rec.won)}</dd></div>
          <div><dt>Net</dt><dd className={net >= 0 ? 'gold' : 'warn'}>{net >= 0 ? '+' : ''}{fmt(net)}</dd></div>
          <div><dt>Best win</dt><dd className="gold">+{fmt(rec.best)}</dd></div>
        </dl>
      </div>
      {show && (
        <Watch title={`${show.card.fighters[0].name} vs ${show.card.fighters[1].name}`} slots={show.card.slots} map={PIT_MAP}
          seed={show.card.seed} again={false} onClose={close} onEnd={show.side === null ? onFreeBoutEnd : ended}
          verdict={end => show.side === null || !result
            ? (end.winner === null ? 'A draw.' : `${show.card.fighters[end.winner]!.name} wins.`)
            : verdictOf(result)}
          note={show.side === null ? 'No stake on this one.' : `Your stake: ${fmt(show.stake)} on ${show.card.fighters[show.side].name}.`}
          after={<button className="primary" onClick={close}>Back to the Pit</button>} />
      )}
    </section>
  );
}

function verdictOf(done: Settlement): string {
  if (done.winner === null) return `A draw. Your ${fmt(done.wager.stake)} obols come back.`;
  const winner = done.card.fighters[done.winner]!.name;
  return done.returned ? `${winner} wins! You collect ${fmt(done.returned)} obols.` : `${winner} wins. Your ${fmt(done.wager.stake)} obols burn.`;
}

function Side({ f, i, odds, on, pick, boon }: { f: PitFighter; i: 0 | 1; odds?: number | undefined; on: boolean; pick: () => void; boon: Boon | null }) {
  return (
    <button className={`pit-side team${i}${on ? ' on' : ''}`} onClick={pick} aria-pressed={on}>
      <strong>{f.name}</strong>
      <small>Lv {f.level} · CL {f.cl} · {f.build}</small>
      <small>{gearLine(f)}</small>
      {boon && <small className="boon" style={{ color: boon.color }} title={boon.text}>Boon: {boon.name}</small>}
      <span className="odds">{odds === undefined ? '…' : odds ? `× ${odds.toFixed(2)}` : 'No bets'}</span>
    </button>
  );
}
