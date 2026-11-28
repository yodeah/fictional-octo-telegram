// The Gloam tab: hunt bot shades 1v1 for their purse, XP and Infamy, and bank gold in the Vault.

import { useMemo, useState } from 'react';
import { loadHades } from '../fight/FightView.tsx';
import { botAt, makeBots, type Bot } from '../rules/bots.ts';
import { lineup, shadeFighter, type LineupSlot } from '../rules/build.ts';
import { combatLevel } from '../rules/combat.ts';
import { zones } from '../rules/enemies.ts';
import { runBout, type SimApi } from '../rules/pit.ts';
import {
  attackSeed, botFighter, botProtected, botPurse, bracket, cantAttack, deposit, factor, goldTaken, inRange, marked,
  pkInfamy, pkState, pkXp, resolveAttack, shadeProtected, withdraw, GRUDGES, type AttackResult
} from '../rules/pk.ts';
import type { Game } from '../state/store.ts';
import { duration, fmt } from './format.ts';
import { Icon } from './icons.tsx';
import { Watch } from './Watch.tsx';

interface Show { title: string; slots: LineupSlot[]; map: string; seed: number; result: AttackResult; foe: string }

export function Gloam({ game, say }: { game: Game; say: (m: string | null) => void }) {
  const { shade, now } = game;
  const bots = useMemo(() => makeBots(shade.seed, shade.created), [shade.seed, shade.created]);
  const pk = pkState(shade, now);
  const myCL = combatLevel(shade.stats);
  const isMarked = marked(shade, now);
  const [show, setShow] = useState<Show | null>(null);
  const [busy, setBusy] = useState(false);
  const bucket = Math.floor(now / 10000) * 10000;
  const targets = useMemo(() => bots.map(b => botAt(b, bucket)).filter(v => !!v && !botProtected(v, bucket) && inRange(myCL, v.cl))
    .map(v => ({ v: v!, purse: botPurse(v!, bucket, pk.robbed[v!.bot.id]) }))
    .sort((x, y) => Math.abs(x.v.cl - myCL) - Math.abs(y.v.cl - myCL) || y.purse - x.purse)
    .slice(0, 12), [bots, bucket, myCL, pk.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const attack = async (bot: Bot) => {
    const v = botAt(bot, Date.now());
    if (!v) return;
    const why = cantAttack(shade, v, Date.now());
    if (why) return say(why);
    setBusy(true);
    try {
      const sim = (await loadHades()).Sim as unknown as SimApi;
      const slots = lineup(shadeFighter(shade), botFighter(v));
      const seed = attackSeed(shade), map = v.hunting.zone;
      const winner = runBout(sim, slots, seed, map);
      let out: AttackResult | string = '';
      const error = game.act((s, t) => { out = resolveAttack(s, bot, winner, t); return typeof out === 'string' ? out : null; });
      if (error) return say(error);
      setShow({ title: `${shade.name} vs ${bot.name}`, slots, map, seed, result: out as unknown as AttackResult, foe: bot.name });
    } finally { setBusy(false); }
  };

  const vault = shade.vault ?? 0;
  const youSafe = shadeProtected(shade, now);
  return (
    <section className="stack gloam">
      <div className="card">
        <h2><Icon name="skull" /> The Gloam</h2>
        <p>Hunt other shades for the obols they carry. Each attack costs a grudge, and the Bloodmark makes you a target for {12} h.</p>
        <dl className="facts">
          <div><dt>Grudges</dt><dd>{pk.grudges} / {GRUDGES}</dd></div>
          <div><dt>Refill</dt><dd>{duration((pk.day + 1) * 86400 - now / 1000)}</dd></div>
          <div><dt>Bloodmark</dt><dd className={isMarked ? 'warn' : ''}>{isMarked ? duration((pk.markedUntil - now) / 1000) : 'None'}</dd></div>
          <div><dt>Infamy</dt><dd>{fmt(shade.infamy ?? 0)}</dd></div>
          <div><dt>Record</dt><dd>{pk.won} won · {pk.lost} lost</dd></div>
          <div><dt>Bracket</dt><dd>CL {myCL} ± {bracket(myCL)}</dd></div>
        </dl>
        {youSafe && <p className="fine">{myCL < 10 ? 'Below CL 10 you are protected and cannot hunt shades.' : 'You are protected for your first 72 h. Attacking ends it early.'}</p>}
      </div>
      <div className="card">
        <div className="row"><h2>The Vault</h2><span className="gold">{fmt(vault)} obols</span></div>
        <p className="muted">Gold in the Vault can't be taken. Deposits cost 1%; withdrawals are free.{isMarked ? ' It refuses a Bloodmarked shade.' : ''}</p>
        <div className="row-tools">
          <button disabled={isMarked || shade.purse < 2} onClick={() => say(game.act((s, t) => deposit(s, s.purse, t)) ?? 'Purse banked.')}>Bank purse</button>
          <button disabled={vault < 1} onClick={() => say(game.act(s => withdraw(s, s.vault ?? 0)) ?? 'Vault emptied into your purse.')}>Withdraw all</button>
        </div>
      </div>
      <div className="card">
        <h2>Targets</h2>
        {myCL < 10 ? <p className="muted">Reach CL 10 to hunt in the Gloam.</p> : targets.length === 0 ? <p className="muted">No shades in range right now.</p> : (
          <ul className="targets">
            {targets.map(({ v, purse }) => {
              const f = factor(myCL, v.cl);
              return (
                <li key={v.bot.id}>
                  <div>
                    <strong>{v.bot.name}</strong>
                    <span className="muted">CL {v.cl} {v.bot.arch.name} · {zones.find(z => z.id === v.hunting.zone)?.name}</span>
                    <span className="muted">Purse ~{fmt(purse)} · win {fmt(goldTaken(purse, v.cl, false))} obols, {fmt(pkXp(myCL, v.cl))} XP, {pkInfamy(myCL, v.cl)} Infamy{f === 0 ? ' (too weak to count)' : ''}</span>
                  </div>
                  <button className="primary" disabled={busy || pk.grudges <= 0} onClick={() => attack(v.bot)}>Attack</button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="fine">A loss costs you 5% of your purse, at most 100 × your CL. Grudges refill to {GRUDGES} at 00:00 UTC.</p>
      </div>
      {show && (
        <Watch title={show.title} slots={show.slots} map={show.map} seed={show.seed} again={false} onClose={() => setShow(null)}
          verdict={() => show.result.won ? `You beat ${show.foe}: +${fmt(show.result.gold)} obols, +${fmt(show.result.xp)} XP, +${show.result.infamy} Infamy.`
            : show.result.draw ? `A standstill with ${show.foe}.` : `${show.foe} beat you off and took ${fmt(-show.result.gold)} obols.`} />
      )}
    </section>
  );
}
