// Records what one headless rated bout does in the real engine, for the fixtures in fixtures/bouts/.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { BOUT_STEP, type BoutRequest } from '../src/rules/arena/index.ts';

export interface Event { type: string; who?: number; by?: number; name?: string; key?: string; weapon?: string; kind?: string; state?: string }
interface Fighter { name: string; team: number; hp: number; maxHP: number; dead?: boolean; weapon: string }
export interface Duel { time: number; winner: number | null; events: Event[]; fighters: Fighter[]; random: () => number }
export interface Engine {
  createBattle(slots: unknown, seed: number, map: string, options?: unknown): Duel;
  step(duel: unknown, dt: number): void;
}
export const engine: Engine = createRequire(import.meta.url)('../public/engine/sim.js');

// Every fixture ends well inside this; it only stops a broken engine from hanging the suite.
const GUARD = 200 / BOUT_STEP;
const MARKS = ['boon', 'swap', 'phase', 'spawn', 'trap', 'trapHit', 'death'];

/** The engine's generator (mulberry32), to find how far a bout has drawn from its seed. */
function position(seed: number, next: number): number {
  let s = seed >>> 0;
  for (let i = 0; i < 1_000_000; i++) {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    if (((t ^ (t >>> 14)) >>> 0) / 4294967296 === next) return i;
  }
  throw Error('The bout no longer draws from the seeded generator.');
}

/** Fights the request to its first terminal step. */
export function record({ slots, seed, map, waves, traps }: BoutRequest) {
  const create = () => engine.createBattle(slots, seed, map, waves || traps ? { waves, traps } : undefined);
  const setupDraws = position(seed, create().random());
  const duel = create(), source = duel.random;
  let draws = setupDraws, steps = 0, count = 0;
  duel.random = () => { draws++; return source(); };
  const hash = createHash('sha256');
  const marks: string[] = [];
  const drain = () => {
    for (const e of duel.events) {
      count++;
      hash.update(JSON.stringify([steps, e]));
      if (MARKS.includes(e.type)) marks.push([steps, e.type, e.who, e.key ?? e.weapon ?? e.name ?? e.state, e.kind].filter(v => v !== undefined).join(' '));
    }
    duel.events.length = 0;
  };
  drain();
  while (duel.winner === null && steps < GUARD) {
    engine.step(duel, BOUT_STEP);
    steps++;
    drain();
  }
  // Read the generator itself, so a draw that bypassed the counter would show.
  const sourceDraws = position(seed, source());
  return {
    setupDraws, draws, sourceDraws, steps, time: duel.time, winner: duel.winner,
    events: count, digest: hash.digest('hex').slice(0, 16), marks,
    fighters: duel.fighters.map(f => ({ name: f.name, team: f.team, hp: f.hp, maxHP: f.maxHP, dead: !!f.dead, weapon: f.weapon }))
  };
}
