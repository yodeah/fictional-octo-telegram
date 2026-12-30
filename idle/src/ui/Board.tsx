import { useEffect, useMemo, useRef, useState } from 'react';
import { botAt, botInfamy, botPit, makeBots, type Bot, type BotView } from '../rules/bots.ts';
import { combatLevel, type Stats } from '../rules/combat.ts';
import { shadeFighter, type SimFighter } from '../rules/build.ts';
import type { Loadout } from '../rules/combat.ts';
import { botFighter, botLoadout } from '../rules/pk.ts';
import { ChampionPreview, EquippedGear } from './ChampionPreview.tsx';
import { statNames, type StatKey } from '../rules/gear.ts';
import type { Shade } from '../rules/shade.ts';
import { pitRecord } from '../rules/pit.ts';
import { ladderBots, ladderRank } from '../rules/ladder.ts';
import { RankEmblem } from './RankEmblem.tsx';
import type { Game } from '../state/store.ts';
import { ago, fmt, plural } from './format.ts';
import { Icon } from './icons.tsx';
import { useBackCloses } from './useBackCloses.ts';

export interface Entry { botId?: BotView['bot']['id']; name: string; level: number; totalXp: number; stats: Stats; cl: number; you: boolean; style: string; hunting: string; infamy: number; pitNet: number; pitBest: number }

type BoardId = 'overall' | 'infamy' | 'pit' | StatKey;

function rankBy(entries: Entry[], board: BoardId): Entry[] {
  return [...entries].sort((x, y) => board === 'overall' ? y.totalXp - x.totalXp
    : board === 'infamy' ? y.infamy - x.infamy || y.totalXp - x.totalXp
      : board === 'pit' ? y.pitNet - x.pitNet || y.totalXp - x.totalXp
      : y.stats[board] - x.stats[board] || y.totalXp - x.totalXp);
}

interface World { seed: number; created: number; at: number; bots: Bot[]; views: BotView[]; rows: Entry[] }
let shared: World | null = null;

/** The bots at the start of the current ten seconds, worked out once however often the screens ask.
 * Its rows are handed out again and again, so they are never changed in place. */
function worldAt(seed: number, created: number, now: number): World {
  const at = Math.floor(now / 10000) * 10000;
  const same = shared?.seed === seed && shared.created === created ? shared : null;
  if (same?.at === at) return same;
  const bots = same?.bots ?? makeBots(seed, created);
  const views = bots.map(b => botAt(b, at)).filter((v): v is BotView => !!v);
  const rows = views.map(v => {
    const pit = botPit(v.bot, at, v.level);
    return {
      botId: v.bot.id, name: v.bot.name, level: v.level, totalXp: v.totalXp, stats: v.stats, cl: v.cl, you: false,
      style: v.bot.arch.name, hunting: v.hunting.name, infamy: botInfamy(v.bot, at), pitNet: pit.net, pitBest: pit.best
    };
  });
  return shared = { seed, created, at, bots, views, rows };
}

/** The bots as they stand now, refreshed every ten seconds, with you among them as you are this instant. */
export function useWorld(shade: Shade, now: number) {
  const { bots, views, rows } = worldAt(shade.seed, shade.created, now);
  const rec = pitRecord(shade);
  const you: Entry = {
    name: shade.name, level: shade.level, totalXp: shade.totalXp, stats: shade.stats, cl: combatLevel(shade.stats),
    you: true, style: 'You', hunting: '', infamy: shade.infamy ?? 0,
    pitNet: rec.returned - rec.staked, pitBest: rec.best
  };
  const entries: Entry[] = [you, ...rows];
  const overall = rankBy(entries, 'overall');
  const index = overall.indexOf(you);
  return { bots, views, entries, rank: index + 1, total: overall.length, rival: index > 0 ? overall[index - 1] : null };
}

type Rank = { label: string; rank: number };

function Ranks({ ranks }: { ranks: Rank[] }) {
  return <div className="gloam-ranks">
    {ranks.map(({ label, rank }) => <span key={label}>
      <RankEmblem rank={rank} /> {label} #{rank}
    </span>)}
  </div>;
}

export function Board({ game }: { game: Game }) {
  const { shade, now } = game;
  const world = useWorld(shade, now);
  const [board, setBoard] = useState<BoardId>('overall');
  const bucket = Math.floor(now / 10000) * 10000;
  const ladder = useMemo(() => ladderBots(world.bots, bucket), [world.bots, bucket]);
  function ranksFor(row: Entry): Rank[] {
    const position = ladder.findIndex(bot => bot.id === row.botId) + 1;
    const ranks: Rank[] = [];
    for (const kind of ['1v1', '2v2'] as const) {
      const earned = ladderRank(shade, kind);
      if (row.you && earned) ranks.push({ label: kind, rank: earned });
      if (!row.you && position && position !== earned) ranks.push({ label: kind, rank: position });
    }
    return ranks;
  }
  const [profile, setProfile] = useState<{ fighter: SimFighter; gear: Loadout; level: number; cl: number; ranks: Rank[] } | null>(null);
  const inspect = (row: Entry) => {
    const bot = world.views.find(v => v.bot.id === row.botId);
    if (row.you || bot) setProfile({
      fighter: bot ? botFighter(bot) : shadeFighter(shade),
      gear: bot ? botLoadout(bot) : { ...shade.equip }, level: row.level, cl: row.cl, ranks: ranksFor(row)
    });
  };
  const ranked = rankBy(world.entries, board);
  const at = ranked.findIndex(e => e.you);
  // The top ten, then the shades around you.
  const shown = new Set<number>();
  for (let i = 0; i < Math.min(10, ranked.length); i++) shown.add(i);
  for (let i = Math.max(0, at - 3); i <= Math.min(ranked.length - 1, at + 3); i++) shown.add(i);
  const rows = [...shown].sort((a, b) => a - b);
  const feed = world.views
    .filter(v => v.level > 1 && v.leveledAt <= now)
    .sort((a, b) => b.leveledAt - a.leveledAt)
    .slice(0, 8);

  return (
    <section className="stack">
      <div className="card">
        <h2>Highscores</h2>
        <div className="seg" role="tablist">
          {(['overall', 'infamy', 'pit', 'a', 's', 'd', 'r', 'm'] as BoardId[]).map(id => (
            <button key={id} role="tab" aria-selected={board === id} className={board === id ? 'on' : ''} onClick={() => setBoard(id)}>
              {id === 'overall' ? 'Overall' : id === 'infamy' ? <><Icon name="skull" size={15} /> Infamy</> : id === 'pit' ? <><Icon name="pit" size={15} /> Pit</> : statNames[id]}
            </button>
          ))}
        </div>
        <table className="board">
          <thead>
            <tr><th>#</th><th>Shade</th><th>{board === 'overall' ? 'Level' : board === 'infamy' ? 'Infamy' : board === 'pit' ? 'Net winnings' : statNames[board]}</th><th className="num">Total XP</th></tr>
          </thead>
          <tbody>
            {rows.map((i, n) => (
              <Row key={i} rank={i + 1} entry={ranked[i]!} board={board} ranks={ranksFor(ranked[i]!)}
                inspect={() => inspect(ranked[i]!)} gap={n > 0 && rows[n - 1] !== i - 1} />
            ))}
          </tbody>
        </table>
        <p className="fine">Shields show Gloam ladder ranks.</p>
        {board === 'pit'
          ? <p className="fine">Net winnings in the Cinder Pit: obols returned minus obols staked, with each shade's biggest single win beneath. Shades who never bet sit at zero. Place your own wagers in the Pit.</p>
          : board === 'infamy'
          ? <p className="fine">Infamy is PK points, won in the Gloam: about 10 for beating a shade you attack, more against a higher level, and 3 for driving off an attack on you. Bots have been fighting there for months.</p>
          : <p className="fine">{world.total} shades. Bots farm around the clock at their own pace, so the board moves while you are away.</p>}
      </div>
      {profile && <ShadeProfile {...profile} close={() => setProfile(null)} />}
      <div className="card">
        <h2>Lanternfall news</h2>
        <ul className="log">
          {feed.map(v => (
            <li key={v.bot.id} className="level"><time>{ago(now - v.leveledAt)}</time> {v.bot.name} reached level {v.level}, hunting {plural(v.hunting.name)}.</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Row({ rank, entry, board, gap, inspect, ranks }: { rank: number; entry: Entry; board: BoardId; gap: boolean; inspect: () => void; ranks: Rank[] }) {
  return (
    <>
      {gap && <tr className="gap"><td colSpan={4}>…</td></tr>}
      <tr className={entry.you ? 'you' : ''}>
        <td>{rank}</td>
        <td>
          <button className="shade-link" data-tutor={entry.you ? undefined : 'rival'} onClick={inspect}>{entry.name}</button>
          <small>{entry.you ? 'you' : entry.style}</small>
          {ranks.length > 0 && <Ranks ranks={ranks} />}
        </td>
        <td>{board === 'overall' ? `${entry.level}` : board === 'infamy' ? fmt(entry.infamy) : board === 'pit' ? `${entry.pitNet > 0 ? '+' : ''}${fmt(entry.pitNet)}` : entry.stats[board]}<small>{board === 'infamy' ? `Lv\u00a0${entry.level}` : board === 'pit' ? `best\u00a0win +${fmt(entry.pitBest)}` : `CL\u00a0${entry.cl}`}</small></td>
        <td className="num">{fmt(entry.totalXp)}</td>
      </tr>
    </>
  );
}

function ShadeProfile({ fighter, gear, level, cl, close, ranks }: {
  fighter: SimFighter; gear: Loadout; level: number; cl: number; close: () => void; ranks: Rank[];
}) {
  useBackCloses(true, close);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);
  return (
    <dialog className="shade-profile card" ref={dialog} aria-labelledby="shade-profile-name" onClose={close}>
      <div className="row">
        <div><h2 id="shade-profile-name">{fighter.name}</h2><small>Level {level} · CL {cl}</small></div>
        <button autoFocus onClick={close}>Close</button>
      </div>
      {ranks.length > 0 && <Ranks ranks={ranks} />}
      <div className="loadout-layout">
        <ChampionPreview name={fighter.name} entry={fighter.entry} walking />
        <EquippedGear loadout={gear} />
      </div>
    </dialog>
  );
}
