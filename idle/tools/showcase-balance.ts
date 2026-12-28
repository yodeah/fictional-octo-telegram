// Fast bouts of the showcase without drawing, to tune its fighters: node tools/showcase-balance.ts [1v1] [bouts a pairing, 2] [fighter names…]
// It plays every pairing the page can show, two against two or with `1v1` duels, on the shipped indexes and, for whoever has none, his model, and prints how often each fighter and color wins, how long
// the bouts last, how often each attack was used, how often in a row, how many blows a shield stopped, and how many
// landed where nobody saw them land.
import { browser, chip } from '../tests/showcase-harness.ts';

export interface Tally {
  bouts: number; colors: [number, number]; lengths: number[]; hits: number; strayed: number;
  fighters: Record<string, { bouts: number; wins: number; blows: Record<string, number>; longest: number; poor: number; stopped: number }>;
}
interface Man { index: number; x: number; y: number; team: number; action: { blow?: string; angle: number; room: number | null } | null }
interface Duel { time: number; winner: number | null; fighters: Man[]; events: { type: string; style?: string; by: number; who: number; dirX?: number }[] }

// How far the page carries a blow to its man (`reach` in showcase-moves.js); further off than this it is seen to miss.
const AHEAD = 1.2, BESIDE = 1;
const TOO_LONG = 180, OWN = 4;

/** The longest run of the same thing in a list. */
export function longestRun(list: string[]): number {
  let run = 0, longest = 0;
  for (const [i, one] of list.entries()) longest = Math.max(longest, run = one === list[i - 1] ? run + 1 : 1);
  return longest;
}

/** Whether a blow landed on someone it is not drawn to reach. */
export function strays(by: Man, to: Man): boolean {
  const { action } = by;
  if (!action?.blow || action.room === null) return false;
  const x = to.x - by.x, y = to.y - by.y, cos = Math.cos(action.angle), sin = Math.sin(action.angle);
  return Math.abs(x * cos + y * sin - action.room) > AHEAD || Math.abs(y * cos - x * sin) > BESIDE;
}

/** Plays `rounds` bouts of every pairing in which all of `only` (names of the line-up) take part, with `size` men a side. */
export async function play(rounds: number, only: string[] = [], size = 2): Promise<Tally> {
  const tally: Tally = { bouts: 0, colors: [0, 0], lengths: [], hits: 0, strayed: 0, fighters: {} };
  const at = browser({ drawn: false, gl: chip().gl });
  const { HadesShowcaseLineup: Lineup, HadesShowcaseCast: Cast, HadesLiveCast: Live, HadesShowcaseBout: Bout } = at.scope;
  const pairings = (Lineup.roster({ ...await Cast.baked(), ...Lineup.modelled }, undefined, size).pairings as string[][][]).filter(sides => only.every(name => sides.flat().includes(name)));
  const hall = Live.hall({ small: true, modelled: Object.keys(Lineup.modelled) });
  let seed = 100;
  for (const sides of pairings) {
    const line = Lineup.lineOf(sides), four = line.map((one: { fighter: string; color: string }) => ({ fighter: one.fighter, team: one.color }));
    const cast = await hall.load(four);
    await hall.arm(four);
    await hall.rest(four);
    for (let round = 0; round < rounds; round++) {
      const stopped = line.map(() => 0);
      const fight = Bout.start(line, cast, seed++), duel: Duel = fight.duel;
      while (duel.winner === null && duel.time < TOO_LONG) {
        fight.step((e: Duel['events'][number], _blow: unknown, _thrown: boolean, parted?: { by: number }) => {
          if (parted) stopped[parted.by]!++;
          if (e.type !== 'hit' || e.style !== 'melee' || e.dirX === undefined) return;
          tally.hits++;
          if (strays(duel.fighters[e.by]!, duel.fighters[e.who]!)) tally.strayed++;
        });
      }
      tally.bouts++;
      tally.lengths.push(duel.time);
      if (duel.winner !== null) tally.colors[duel.winner]!++;
      for (const [i, { man, team }] of line.entries()) {
        const blows = fight.wits.past[i] as string[], own = tally.fighters[man] ??= { bouts: 0, wins: 0, blows: {}, longest: 0, poor: 0, stopped: 0 };
        own.bouts++;
        own.wins += Number(team === duel.winner);
        own.stopped += stopped[i]!;
        own.longest = Math.max(own.longest, longestRun(blows));
        own.poor += Number(new Set(blows.filter(name => name !== 'kick')).size < OWN);
        for (const name of blows) own.blows[name] = (own.blows[name] ?? 0) + 1;
      }
    }
    for (const clips of cast) clips.leave();
  }
  return tally;
}

export function report({ bouts, colors, lengths, hits, strayed, fighters }: Tally): string {
  const percent = (part: number, whole: number) => `${Math.round(part / Math.max(1, whole) * 100)}%`, sorted = [...lengths].sort((a, b) => a - b);
  const mean = lengths.reduce((sum, length) => sum + length, 0) / Math.max(1, bouts);
  return [
    `${bouts} bouts, red ${percent(colors[0], bouts)}, blue ${percent(colors[1], bouts)}, ${mean.toFixed(1)} s on average, ${sorted.at(0)?.toFixed(0)} to ${sorted.at(-1)?.toFixed(0)}`,
    `${hits} hits, ${percent(strayed, hits)} on somebody the blow is not drawn to reach`,
    ...Object.entries(fighters).sort(([, a], [, b]) => b.wins / b.bouts - a.wins / a.bouts).map(([name, { bouts, wins, blows, longest, poor, stopped }]) => {
      const all = Object.values(blows).reduce((sum, count) => sum + count, 0);
      const used = Object.entries(blows).sort(([, a], [, b]) => b - a).map(([blow, count]) => `${blow} ${percent(count, all)}`).join(', ');
      return `${name.padEnd(9)} wins ${percent(wins, bouts).padStart(4)} of ${bouts}, ${(all / bouts).toFixed(1)} blows a bout, at most ${longest} alike in a row, under ${OWN} kinds of his own in ${poor}, ${percent(stopped, all)} stopped by a shield: ${used}`;
    })
  ].join('\n');
}

/** What the command line asks for, played and told. */
export async function main(asked: string[]): Promise<string> {
  const duels = asked[0] === '1v1', [rounds = '2', ...only] = duels ? asked.slice(1) : asked;
  return report(await play(Number(rounds), only, duels ? 1 : 2));
}

if (import.meta.main) console.log(await main(process.argv.slice(2)));
