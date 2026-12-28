// Fast bouts of the showcase without drawing, to tune its fighters: node tools/showcase-balance.ts [1v1, or any 1v3] [bouts a pairing, 2] [fighter names…]
// It plays every pairing the page can show, two against two or with `1v1` duels and with `1v3` one against three, on the shipped indexes and, for whoever has none, his model, and prints how often each fighter and color wins, how long
// the bouts last, how often each attack was used, how often in a row, how many blows a shield stopped, how many
// landed where nobody saw them land, how far apart two stand while neither strikes, how many blows begin where the other could not
// begin one, and what became of the blows aimed at each: warded off, dodged or taken.
import { browser, chip } from '../tests/showcase-harness.ts';

type Fate = 'warded' | 'dodged' | 'hit' | 'missed';
export interface Tally {
  bouts: number; colors: [number, number]; lengths: number[]; hits: number; strayed: number;
  fighters: Record<string, { bouts: number; wins: number; blows: Record<string, number>; longest: number; poor: number; stopped: number; apart: number[]; begun: number; safe: number; aimed: Record<Fate, number> }>;
}
interface Blow { blow?: string; angle: number; room: number | null; t: number; windup: number; active: number; rival: number; fate?: string }
export interface Man { index: number; x: number; y: number; team: number; dead: boolean; weapon: string; stunnedUntil: number; action: Blow | null }
interface Duel { time: number; winner: number | null; fighters: Man[]; events: { type: string; style?: string; by: number; who: number; dirX?: number }[] }

// How far the page carries a blow to its man (`reach` in showcase-moves.js); further off than this it is seen to miss.
const AHEAD = 1.2, BESIDE = 1;
const TOO_LONG = 180, OWN = 4;
// How far beyond a weapon's reach a body still counts as within it (`radius` in sim-core.js).
const BODY = .46 * .3;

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

interface Weapon { reach: number; radius?: number; shape: string; alt: { reach?: number } }
/** How far from his man somebody can begin a blow, as the game has it (`inReach` and `withinReach` in sim-decisions.js). */
export const begins = ({ reach, radius = 0, shape, alt }: Weapon): number => Math.max(shape === 'slam' ? reach + radius * .8 : reach + BODY, (alt.reach ?? 0) + BODY);

/** Watches one bout from step to step: distances while neither strikes or reels, blows begun and what becomes of them. */
export function watch(duel: Duel, weapons: Record<string, Weapon>) {
  const men = duel.fighters.map(() => ({ apart: [] as number[], begun: 0, safe: 0, aimed: { warded: 0, dodged: 0, hit: 0, missed: 0 } }));
  const fates = new Map<Blow, Fate>(), known = new Set<Blow>(), far = (a: Man, b: Man) => Math.hypot(a.x - b.x, a.y - b.y);
  const rests = (f: Man) => !f.dead && f.stunnedUntil <= duel.time && !(f.action && f.action.t < f.action.windup + f.action.active);
  return {
    men,
    /** A blow of `by`'s ended like that on the man it was meant for. */
    told(by: number, who: number, fate: Fate) {
      const { action } = duel.fighters[by]!;
      if (action?.rival === who && !(fates.get(action) === 'hit')) fates.set(action, fate);
    },
    step() {
      for (const f of duel.fighters) {
        const { action: a } = f;
        if (!a?.blow) continue;
        const rival = duel.fighters[a.rival]!;
        if (!known.has(a)) {
          known.add(a);
          men[f.index]!.begun++;
          men[f.index]!.safe += Number(far(f, rival) > begins(weapons[rival.weapon]!));
        }
        // Broken off before it landed it was none.
        if (a.t >= a.windup && !fates.has(a)) fates.set(a, a.fate === 'slipped' ? 'dodged' : 'missed');
      }
      for (const f of duel.fighters) for (const o of duel.fighters) {
        if (o.team !== f.team && rests(f) && rests(o)) men[f.index]!.apart.push(far(f, o));
      }
    },
    end() { for (const [{ rival }, fate] of fates) men[rival]!.aimed[fate]++; }
  };
}

/** Plays `rounds` bouts of every pairing in which all of `only` (names of the line-up) take part, with so many men in each team. */
export async function play(rounds: number, only: string[] = [], sizes = [2, 2]): Promise<Tally> {
  const tally: Tally = { bouts: 0, colors: [0, 0], lengths: [], hits: 0, strayed: 0, fighters: {} };
  const at = browser({ drawn: false, gl: chip().gl });
  const { HadesShowcaseLineup: Lineup, HadesShowcaseCast: Cast, HadesLiveCast: Live, HadesShowcaseBout: Bout } = at.scope;
  const pairings = (Lineup.roster({ ...await Cast.baked(), ...Lineup.modelled }, undefined, sizes).pairings as string[][][]).filter(sides => only.every(name => sides.flat().includes(name)));
  // Everyone in 3D, which is the view that counts, and the only one there is once somebody comes who has no pictures.
  const hall = Live.hall({ small: true, solid: true, modelled: Object.keys(Lineup.modelled) });
  let seed = 100;
  for (const sides of pairings) {
    const line = Lineup.lineOf(sides), four = line.map((one: { fighter: string; color: string }) => ({ fighter: one.fighter, team: one.color }));
    const cast = await hall.load(four);
    await hall.arm(four);
    await hall.rest(four);
    for (let round = 0; round < rounds; round++) {
      const stopped = line.map(() => 0);
      const fight = Bout.start(line, cast, seed++), duel: Duel = fight.duel, eye = watch(duel, at.scope.HadesData.weapons);
      while (duel.winner === null && duel.time < TOO_LONG) {
        fight.step((e: Duel['events'][number], _blow: unknown, _thrown: boolean, parted?: { by: number }) => {
          if (parted) {
            stopped[parted.by]!++;
            eye.told(parted.by, e.who, 'warded');
          }
          if (e.type === 'parry') eye.told(e.by, e.who, 'warded');
          if (e.type !== 'hit' || e.style !== 'melee' || e.dirX === undefined) return;
          eye.told(e.by, e.who, 'hit');
          tally.hits++;
          if (strays(duel.fighters[e.by]!, duel.fighters[e.who]!)) tally.strayed++;
        });
        eye.step();
      }
      eye.end();
      tally.bouts++;
      tally.lengths.push(duel.time);
      if (duel.winner !== null) tally.colors[duel.winner]!++;
      for (const [i, { man, team }] of line.entries()) {
        const blows = fight.wits.past[i] as string[], own = tally.fighters[man] ??= { bouts: 0, wins: 0, blows: {}, longest: 0, poor: 0, stopped: 0, apart: [], begun: 0, safe: 0, aimed: { warded: 0, dodged: 0, hit: 0, missed: 0 } }, seen = eye.men[i]!;
        own.bouts++;
        own.wins += Number(team === duel.winner);
        own.stopped += stopped[i]!;
        own.begun += seen.begun;
        own.safe += seen.safe;
        for (const gap of seen.apart) own.apart.push(gap);
        for (const fate of Object.keys(own.aimed) as Fate[]) own.aimed[fate] += seen.aimed[fate];
        own.longest = Math.max(own.longest, longestRun(blows));
        own.poor += Number(new Set(blows.filter(name => name !== 'kick')).size < OWN);
        for (const name of blows) own.blows[name] = (own.blows[name] ?? 0) + 1;
      }
    }
    for (const clips of cast) clips.leave();
  }
  return tally;
}

const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

export function report({ bouts, colors, lengths, hits, strayed, fighters }: Tally): string {
  const percent = (part: number, whole: number) => `${Math.round(part / Math.max(1, whole) * 100)}%`, sorted = [...lengths].sort((a, b) => a - b);
  const mean = lengths.reduce((sum, length) => sum + length, 0) / Math.max(1, bouts);
  return [
    `${bouts} bouts, red ${percent(colors[0], bouts)}, blue ${percent(colors[1], bouts)}, ${mean.toFixed(1)} s on average, ${sorted.at(0)?.toFixed(0)} to ${sorted.at(-1)?.toFixed(0)}`,
    `${hits} hits, ${percent(strayed, hits)} on somebody the blow is not drawn to reach`,
    ...Object.entries(fighters).sort(([, a], [, b]) => b.wins / b.bouts - a.wins / a.bouts).map(([name, { bouts, wins, blows, longest, poor, stopped, apart, begun, safe, aimed }]) => {
      const all = Object.values(blows).reduce((sum, count) => sum + count, 0);
      const used = Object.entries(blows).sort(([, a], [, b]) => b - a).map(([blow, count]) => `${blow} ${percent(count, all)}`).join(', ');
      const met = Object.values(aimed).reduce((sum, count) => sum + count, 0), fates = Object.entries(aimed).map(([fate, count]) => `${fate} ${percent(count, met)}`).join(', ');
      return `${name.padEnd(9)} wins ${percent(wins, bouts).padStart(4)} of ${bouts}, ${(all / bouts).toFixed(1)} blows a bout, at most ${longest} alike in a row, under ${OWN} kinds of his own in ${poor}, ${percent(stopped, all)} stopped: ${used}\n${' '.repeat(10)}${median(apart).toFixed(2)} apart, ${percent(safe, begun)} begun out of the other's reach, ${fates} of ${met} blows at him`;
    })
  ].join('\n');
}

/** What the command line asks for, played and told. */
export async function main(asked: string[]): Promise<string> {
  const sizes = /^([1-4])v([1-4])$/.exec(String(asked[0]))?.slice(1).map(Number), [rounds = '2', ...only] = sizes ? asked.slice(1) : asked;
  return report(await play(Number(rounds), only, sizes));
}

if (import.meta.main) console.log(await main(process.argv.slice(2)));
