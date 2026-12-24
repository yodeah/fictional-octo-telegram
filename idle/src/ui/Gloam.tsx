// The Gloam tab: hunt bot shades 1v1 or 2v2 for their purse, XP and Infamy, bank gold in the Vault,
// climb the PK ladder, and look back at the bots who raided you while you were away.

import { useEffect, useMemo, useState } from 'react';
import { useOdds } from './useOdds.ts';
import { loadHades } from '../fight/FightView.tsx';
import { botAt, makeBots, type Bot } from '../rules/bots.ts';
import { shadeFighter, type LineupSlot } from '../rules/build.ts';
import { combatLevel } from '../rules/combat.ts';
import { describe, itemName } from '../rules/gear.ts';
import { ItemArt } from './ItemView.tsx';
import { FighterPortrait } from './FighterPortrait.tsx';
import { zones } from '../rules/enemies.ts';
import {
  claimLadderRank, ladderBots, ladderRank, ladderRankOf, recruitSworn, swornCandidates, swornFighter, swornFor,
  swornOf, LADDER_SIZE, type LadderKind
} from '../rules/ladder.ts';
import { runBout, type SimApi } from '../rules/pit.ts';
import { withBoons } from '../rules/boons.ts';
import {
  attackSeed, botGoldTaken, botLoadout, bracket, cantAttack, deposit, gloamTargets,
  failedAttack, marked, pkInfamy, pkState, pkXp, resolveAttack, shadeProtected, swornCut, SWORN_SHARE, withdraw, energyIn, ENERGY_COST, ENERGY_HOURS, ENERGY_MAX, claimDailyEnergy, type AttackResult
} from '../rules/pk.ts';
import type { RaidRecord } from '../rules/raid.ts';
import { allLikelyToBeatYou, inOrder, rankRivals, trialCount, trialSlots } from '../rules/odds.ts';
import type { Game } from '../state/store.ts';
import type { Tab } from './Grind.tsx';
import { duration, fmt } from './format.ts';
import { Icon } from './icons.tsx';
import { Watch } from './Watch.tsx';
import { RankEmblem } from './RankEmblem.tsx';

// What you can read of a rival before you fight: the primary weapon, shield, helm and armor with their
// stats. A secondary weapon or a charm would show on their model but never its stats or bonuses.
function Gear({ loadout }: { loadout: { weapon: string | null; shield: string | null; armor: string | null; head?: string | null } }) {
  const rows = [loadout.weapon, loadout.shield, loadout.head, loadout.armor].filter((k): k is string => !!k).map(key => {
    const parts = describe(key).split(' · ');
    const stats = key.startsWith('buckler') || parts[0].endsWith('armor') ? parts[0] : [parts[1], parts[3]].filter(Boolean).join(' · ');
    return { key, stats };
  });
  return <span className="gear-line" aria-label="Their gear">
    {rows.map(r => <span key={r.key} className="gear-chip" title={describe(r.key)}><ItemArt itemKey={r.key} /><span>{itemName(r.key)}<small>{r.stats}</small></span></span>)}
  </span>;
}

interface Show { title: string; slots: LineupSlot[]; map: string; seed: number; result: AttackResult; foe: string }

// Alone or with your Sworn, kept while the app stays open.
let chosenMode: LadderKind = '1v1';
/** Targets shown before "Show all". */
const BEST = 3;

export function Gloam({ game, say, go }: { game: Game; say: (m: string | null) => void; go: (tab: Tab) => void }) {
  const { shade, now } = game;
  const bots = useMemo(() => makeBots(shade.seed, shade.created), [shade.seed, shade.created]);
  useEffect(() => {
    let got = 0;
    game.act((s, at) => { got = claimDailyEnergy(s, at); });
    if (got) say(`Daily Energy: +${got} for coming back to the Gloam.`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pk = pkState(shade, now);
  const myCL = combatLevel(shade.stats);
  const isMarked = marked(shade, now);
  const [show, setShow] = useState<Show | null>(null);
  const [watchRaid, setWatchRaid] = useState<RaidRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [pickingSworn, setPickingSworn] = useState(false);
  const bucket = Math.floor(now / 10000) * 10000;
  const sworn = swornOf(shade, bots);
  const swornCl = sworn ? botAt(sworn, bucket)?.cl : null;
  const swornCandidatesList = useMemo(() => swornCandidates(bots, bucket, myCL), [bots, bucket, myCL]);
  const recruit = (bot: Bot) => { game.act(s => { recruitSworn(s, bot.id); }); setPickingSworn(false); };
  const targets = useMemo(() => gloamTargets(bots, bucket, myCL, pk.robbed), [bots, bucket, myCL, pk.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const ladder = useMemo(() => ladderBots(bots, bucket), [bots, bucket]);
  const [picked, setPicked] = useState(chosenMode);
  const mode: LadderKind = sworn ? picked : '1v1';
  const pick = (next: LadderKind) => { chosenMode = next; setPicked(next); };
  const ally = mode === '2v2' && sworn ? swornFighter(sworn, bucket) : null;
  const odds = useOdds(shade, myCL < 10 ? [] : targets.map(t => t.v), ally);
  // The list is ordered once, when its last odds are in, and then holds still until the shades on it
  // (or who attacks) change, so a row doesn't move under your finger.
  const [showAll, setShowAll] = useState(false);
  const [order, setOrder] = useState({ key: '', ids: [] as number[], hopeless: false });
  const rows = targets.map(t => {
    const gold = botGoldTaken(t.purse, t.v.cl, t.marked);
    return { ...t, id: t.v.bot.id, gold: ally ? swornCut(gold) : gold, xp: pkXp(myCL, t.v.cl), own: mode === '2v2' && sworn?.id === t.v.bot.id };
  });
  const listKey = `${mode}:${rows.map(r => r.id).sort((a, b) => a - b).join()}`;
  const open = rows.filter(r => !r.own);
  const scored = open.every(r => odds[r.id] !== undefined) ? open.map(r => ({ ...r, wins: odds[r.id] })) : null;
  if (scored && order.key !== listKey) {
    setOrder({ key: listKey, ids: rankRivals(scored, trialCount(ally), failedAttack(shade.purse, myCL)), hopeless: allLikelyToBeatYou(scored, trialCount(ally)) });
  }
  const sizing = order.key !== listKey;
  const hopeless = scored ? allLikelyToBeatYou(scored, trialCount(ally)) : order.hopeless;
  const ordered = inOrder(rows, order.ids, r => r.id);

  const attack = async (bot: Bot, mode: LadderKind = '1v1') => {
    const v = botAt(bot, Date.now());
    if (!v) return;
    const why = cantAttack(shade, v, Date.now());
    if (why) return say(why);
    const companion = mode === '2v2' ? (sworn && swornFighter(sworn, Date.now())) : null;
    if (mode === '2v2' && !companion) return say('Recruit a Sworn first.');
    if (mode === '2v2' && sworn?.id === bot.id) return say(`${bot.name} is your Sworn.`);
    setBusy(true);
    try {
      const sim = (await loadHades()).Sim as unknown as SimApi;
      const seed = attackSeed(shade), map = v.hunting.zone;
      const slots = withBoons(trialSlots(shade, v, companion), seed);
      const winner = runBout(sim, slots, seed, map);
      const rank = ladderRankOf(bots, Date.now(), bot.id);
      let out: AttackResult | string = '';
      const error = game.act((s, t) => {
        out = resolveAttack(s, bot, winner, t, mode === '2v2');
        if (typeof out !== 'string' && out.won && rank) claimLadderRank(s, mode, rank);
        return typeof out === 'string' ? out : null;
      });
      if (error) return say(error);
      setShow({ title: `${shade.name} vs ${bot.name}`, slots, map, seed, result: out as unknown as AttackResult, foe: bot.name });
    } finally { setBusy(false); }
  };

  const hidden = [shade.equip.reserve && 'secondary weapon', shade.equip.charm && 'charm'].filter((x): x is string => !!x);
  const vault = shade.vault ?? 0;
  const youSafe = shadeProtected(shade, now);
  const raids = shade.raids ?? [];
  return (
    <section className="stack gloam">
      <div className="card">
        <h2><Icon name="skull" /> The Gloam</h2>
        <p>Hunt other shades for the obols they carry. Each attack costs {ENERGY_COST} energy, shared with the Catacombs, and the Bloodmark makes you a target for {12} h.</p>
        <dl className="facts">
          <div><dt>Energy</dt><dd>{pk.energy} / {ENERGY_MAX}</dd></div>
          <div><dt>Next point</dt><dd>{pk.energy >= ENERGY_MAX ? 'Full' : duration(energyIn(shade, now) / 1000)}</dd></div>
          <div><dt>Bloodmark</dt><dd className={isMarked ? 'warn' : ''}>{isMarked ? duration((pk.markedUntil - now) / 1000) : 'None'}</dd></div>
          <div><dt>Infamy</dt><dd>{fmt(shade.infamy ?? 0)}</dd></div>
          <div><dt>Record</dt><dd>{pk.won} won · {pk.lost} lost</dd></div>
          <div><dt>Targets</dt><dd>CL {myCL} and up</dd></div>
        </dl>
        {youSafe && <p className="fine">{myCL < 10 ? 'Below CL 10 you are protected and cannot hunt shades.' : 'You are protected for your first 72 h. Attacking ends it early.'}</p>}
      </div>
      <div className="card">
        <h2>What rivals see</h2>
        <div className="seen-by">
          <FighterPortrait fighter={shadeFighter(shade)} />
          <div>
            <Gear loadout={{ weapon: shade.equip.weapon, shield: shade.equip.shield, armor: shade.equip.armor, head: shade.equip.head }} />
            <p className="fine">Rivals read your primary weapon, shield and armor. {hidden.length ? `Your ${hidden.join(' and ')} ${hidden.length > 1 ? 'show' : 'shows'} on your model, but never ${hidden.length > 1 ? 'their' : 'its'} stats or bonuses.` : 'A secondary weapon or charm would show on your model but never its stats, so you can keep a buffed blade hidden.'}</p>
          </div>
        </div>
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
        {myCL >= 10 && <>
          <div className="seg" role="group" aria-label="Who attacks">
            <button type="button" aria-pressed={mode === '1v1'} className={mode === '1v1' ? 'on' : ''} onClick={() => pick('1v1')}>Alone</button>
            <button type="button" aria-pressed={mode === '2v2'} className={mode === '2v2' ? 'on' : ''} disabled={!sworn} onClick={() => pick('2v2')}>With your Sworn</button>
          </div>
          {!sworn && <p className="fine">Recruit a Sworn below to attack 2v2.</p>}
          {mode === '2v2' && <p className="fine">2v2: {sworn!.name} fights beside you and keeps {Math.round((1 - SWORN_SHARE) * 100)}% of the obols. XP and Infamy stay the same.</p>}
        </>}
        {myCL < 10 ? <p className="muted">Reach CL 10 to hunt in the Gloam.</p> : targets.length === 0 ? <p className="muted">No shades in range right now.</p> : <>
          <p className={!sizing && hopeless ? 'warn' : 'fine'} role="status">
            {sizing ? 'Sizing them up…' : !hopeless ? 'Best expected take first.'
              : <>Every rival here is likely to beat you. Better gear or a few levels first. <button type="button" className="linkish" onClick={() => go('pack')}>Open the Pack</button></>}
          </p>
          <ul className="targets">
            {(showAll ? ordered : ordered.slice(0, BEST)).map(({ v, id, purse, gold, xp, own, marked: mk }) => (
              <li key={id}>
                <details>
                  <summary>
                    <span><strong>{v.bot.name}</strong>{mk && <span className="warn"> Bloodmarked</span>}</span>
                    <span className="muted">CL {v.cl} {v.bot.arch.name} · <span className="more">Gear</span></span>
                    <span className="odds">{own ? 'Your Sworn: attack them alone.' : odds[id] === undefined ? 'Sizing them up…' : `${ally ? 'You two' : 'You'} won ${odds[id]} of ${trialCount(ally)} trial bouts`}</span>
                    <span className="muted">Win {fmt(gold)} obols{ally ? ' (your share)' : ''}, {fmt(xp)} XP, {pkInfamy(myCL, v.cl)} Infamy</span>
                  </summary>
                  <Gear loadout={botLoadout(v)} />
                  <span className="muted">{zones.find(z => z.id === v.hunting.zone)?.name} · purse ~{fmt(purse)}</span>
                  {ally && <span className="muted">Beside them: {swornFor(v.bot.name, v.level, shade.seed).name}</span>}
                </details>
                <button data-tutor="attack" className="primary" disabled={busy || own || pk.energy < ENERGY_COST} onClick={() => attack(v.bot, mode)}>Attack</button>
              </li>
            ))}
          </ul>
          {targets.length > BEST && <button type="button" className="wide show-all" aria-expanded={showAll} onClick={() => setShowAll(a => !a)}>{showAll ? 'Show the best three' : `Show all ${targets.length}`}</button>}
        </>}
        <p className="fine">A loss costs you 5% of your purse, at most 100 × your CL. You only fight shades at your level or above. Energy returns one point every {ENERGY_HOURS} h up to {ENERGY_MAX}, and stops filling when full, so come back and spend it. The list is the shades nearest your level, with up to three Bloodmarked ones close by, who pay half again as many obols. Once the trial bouts are in, the best expected take of obols comes first. You can read a rival's primary weapon, shield and armor; a secondary weapon or charm would show on their model but never its stats, so a buffed blade can hide there. Trial bouts are practice with other dice: the real attack can go differently.</p>
      </div>
      <details className="card fold">
        <summary><h2>Your Sworn</h2><span className="muted">{sworn ? sworn.name : 'None yet'}</span></summary>
        {sworn ? (
          <p className="muted">{sworn.name} (CL {swornCl} {sworn.arch.name}) fights beside you in 2v2 PK.</p>
        ) : (
          <p className="muted">Recruit a shade to fight beside you in 2v2 PK. Online this would be another player off the highscores; here it's one of the bot world's own.</p>
        )}
        {sworn && <button onClick={() => setPickingSworn(p => !p)}>{pickingSworn ? 'Cancel' : 'Change Sworn'}</button>}
        {(pickingSworn || !sworn) && (
          <ul className="targets">
            {swornCandidatesList.map(bot => {
              const v = botAt(bot, bucket)!;
              return (
                <li key={bot.id}>
                  <div><strong>{bot.name}</strong><span className="muted">CL {v.cl} {bot.arch.name}</span></div>
                  <button className="primary" onClick={() => recruit(bot)}>Recruit</button>
                </li>
              );
            })}
          </ul>
        )}
      </details>
      <details className="card fold">
        <summary><h2>The Ladder</h2><span className="muted">1v1 and 2v2</span></summary>
        <p className="muted">Beat whoever holds a rank to take it. 2v2 fights you and your Sworn against the target and their own companion.</p>
        {(() => {
          const last = botAt(ladder[LADDER_SIZE - 1], bucket);
          const gap = last ? last.cl - myCL : 0;
          const ahead = bots.filter(b => { const x = botAt(b, bucket); return x && x.cl > myCL; }).length;
          return <p className="fine">You are CL {myCL}, #{ahead + 1} in the world by combat level.{last && gap > 0
            ? ` The lowest rung, #${LADDER_SIZE}, is CL ${last.cl}: ${gap} levels above you. Rungs that far up are a long climb; the Targets list above is the way to level toward them.`
            : ' You are level with the ladder: every rung is a fair fight.'}</p>;
        })()}
        {(['1v1', '2v2'] as LadderKind[]).map(kind => {
          const myRank = ladderRank(shade, kind);
          return (
            <div key={kind} className="ladder">
              <h3>{kind}</h3>
              <ul className="targets">
                {Array.from({ length: LADDER_SIZE }, (_, i) => i + 1).map(rank => {
                  if (myRank === rank) return <li key={rank} className="you"><RankEmblem rank={rank} /><div><strong>#{rank} {shade.name}</strong><span className="muted">You</span></div></li>;
                  const bot = ladder[rank - 1];
                  if (!bot) return null;
                  const v = botAt(bot, bucket);
                  if (!v) return null;
                  const why = kind === '2v2' && !sworn ? 'Recruit a Sworn first.' : cantAttack(shade, v, now);
                  return (
                    <li key={rank}>
                      <RankEmblem rank={rank} />
                      <div>
                        <strong>#{rank} {bot.name}</strong>
                        <span className="muted">CL {v.cl} {bot.arch.name}</span>
                        {v.cl - myCL > 3 * bracket(myCL) && <span className="warn">Far above you: {v.cl - myCL} levels up.</span>}
                      </div>
                      <button className="primary" disabled={busy || !!why} title={why ?? undefined} onClick={() => attack(bot, kind)}>Challenge</button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </details>
      {raids.length > 0 && (
        <details className="card fold">
          <summary><h2>Raided</h2><span className="muted">{raids.length} {raids.length === 1 ? 'attack' : 'attacks'}</span></summary>
          <p className="muted">The last {raids.length} bot attacks while you were away.</p>
          <ul className="targets">
            {raids.map((r, i) => (
              <li key={i}>
                <div>
                  <strong>{r.bot}</strong> <span className="muted">CL {r.cl}</span>
                  <span className="muted">{new Date(r.at).toLocaleString()}</span>
                  <span className={r.won ? 'muted' : 'warn'}>{r.won ? `You drove them off: +${fmt(r.gold)} obols, +${r.infamy} Infamy`
                    : r.draw ? 'A standstill' : `They took ${fmt(-r.gold)} obols`}</span>
                </div>
                <button onClick={() => setWatchRaid(r)}>Watch</button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {show && (
        <Watch title={show.title} slots={show.slots} map={show.map} seed={show.seed} again={false} onClose={() => setShow(null)}
          verdict={() => show.result.won ? `You beat ${show.foe}: +${fmt(show.result.gold)} obols, +${fmt(show.result.xp)} XP, +${show.result.infamy} Infamy.`
            : show.result.draw ? `A standstill with ${show.foe}.` : `${show.foe} drove you off and took ${fmt(-show.result.gold)} obols.`} />
      )}
      {watchRaid && (
        <Watch title={`${watchRaid.bot} vs ${shade.name}`} slots={watchRaid.slots} map={watchRaid.map} seed={watchRaid.seed} again={false} onClose={() => setWatchRaid(null)}
          verdict={() => watchRaid.won ? `You drove off ${watchRaid.bot}: +${fmt(watchRaid.gold)} obols, +${watchRaid.infamy} Infamy.`
            : watchRaid.draw ? `A standstill with ${watchRaid.bot}.` : `${watchRaid.bot} beat you and took ${fmt(-watchRaid.gold)} obols.`} />
      )}
    </section>
  );
}
