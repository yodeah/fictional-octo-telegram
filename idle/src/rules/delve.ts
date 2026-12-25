// The Catacombs in Lanternfall: a run costs Energy, is fought with the build you walked in with, lives in
// the save and pays the shade once when it ends. The run itself is rules/catacombs.ts.

import { shadeFighter, type SimFighter } from './build.ts';
import {
  DELVE_COST, DELVE_LEVEL, DUNGEONS, finishRoom, startRun, type CatacombSim, type DungeonId, type RoomResult, type Run
} from './catacombs.ts';
import { pkState, spendEnergy } from './energy.ts';
import { emptyReport, gainXp } from './farm.ts';
import { itemCount } from './gear.ts';
import { hash } from './rng.ts';
import { addItem, fits, note, type Shade } from './shade.ts';

export const clearRewards = {
  1: { key: 'scrap.2', qty: 12 },
  2: { key: 'scrap.4', qty: 24 },
  3: { key: 'scrap.6', qty: 36 }
};

/** A run in the save. champion is the build as it was at the top of the stair; level is frozen with it. */
export interface Delve extends Run {
  champion: SimFighter;
  /** Its rewards have been handed over. */
  paid?: true;
  /** Only present on a rewarded clear, including after a reload of the result. */
  scrap?: string;
}

export interface CatacombRecord {
  /** Dungeons cleared at least once. */
  cleared: DungeonId[];
  /** The most rooms passed in each dungeon, I first. */
  best: [number, number, number];
  /** Runs begun, which seeds the next one. */
  runs: number;
  /** Materials waiting at the stair when the Pack was full. */
  waiting?: Partial<Record<DungeonId, number>>;
}

export function collectScrap(shade: Shade, dungeon: DungeonId, now: number): string | null {
  const waiting = shade.catacombs?.waiting;
  const total = waiting?.[dungeon];
  if (!waiting || !total) return 'No materials waiting here.';
  const { key, qty } = clearRewards[dungeon];
  if (!fits(shade.pack, key, qty)) return 'Make room in your Pack first.';
  addItem(shade.pack, key, qty);
  if (total > qty) waiting[dungeon] = total - qty;
  else delete waiting[dungeon];
  note(shade, now, 'drop', `Collected ${itemCount(key, qty)} at the stair.`, key);
  return null;
}

export const recordOf = (shade: Shade): CatacombRecord => shade.catacombs ?? { cleared: [], best: [0, 0, 0], runs: 0 };
/** The run still going, if any. */
export const openDelve = (shade: Shade): Delve | null => shade.delve && shade.delve.phase !== 'over' ? shade.delve : null;
/** Rooms passed: the one a shade fell in does not count. */
export const roomsPassed = (run: Run) => run.end === 'fell' ? run.room - 1 : run.room;

/** Why a dungeon is shut to this shade, or null. */
export function dungeonLock(shade: Shade, dungeon: DungeonId): string | null {
  if (shade.level < DELVE_LEVEL) return `Opens at level ${DELVE_LEVEL}.`;
  if (dungeon > 1 && !recordOf(shade).cleared.includes((dungeon - 1) as DungeonId)) return `Clear ${DUNGEONS[(dungeon - 1) as DungeonId].name} first.`;
  return null;
}

/** Why a run can't start now, or null. */
export function cantDelve(shade: Shade, dungeon: DungeonId, now: number): string | null {
  if (openDelve(shade)) return 'You are already down there. Resume that run first.';
  const lock = dungeonLock(shade, dungeon);
  if (lock) return lock;
  return pkState(shade, now).energy < DELVE_COST ? `A run costs ${DELVE_COST} Energy.` : null;
}

export function beginDelve(shade: Shade, dungeon: DungeonId, now: number): string | null {
  const why = cantDelve(shade, dungeon, now);
  if (why) return why;
  spendEnergy(shade, DELVE_COST, now);
  const record = shade.catacombs ??= { cleared: [], best: [0, 0, 0], runs: 0 };
  const champion = shadeFighter(shade);
  const seed = hash(`${shade.seed}:delve:${record.runs++}`) >>> 0;
  shade.delve = { ...startRun(dungeon, shade.level, champion.entry.stats.hp, seed), champion };
  return null;
}

const ORDER = { fight: 0, boon: 1, doors: 2, over: 3 };
/** How far a run has got. Every step moves it forward. */
const progress = (run: Run) => run.room * 4 + ORDER[run.phase];

/** Saves the next step of the run, and pays it if that step ended it. A stale or repeated step is refused. */
export function stepDelve(shade: Shade, next: Run, now: number): string | null {
  const run = openDelve(shade);
  if (!run || run.seed !== next.seed || progress(next) <= progress(run)) return 'That step of the run has already been taken.';
  shade.delve = { ...next, champion: run.champion };
  if (next.phase === 'over') settle(shade, now);
  return null;
}

/** A room left while it was being fought is fought to its end from its seed, so closing the game can't
 * undo a loss. Null if no room was waiting. */
export function resumeDelve(shade: Shade, sim: CatacombSim, now: number): RoomResult | null {
  const run = openDelve(shade);
  if (!run || run.phase !== 'fight') return null;
  const next = structuredClone(run);
  const result = finishRoom(next, next.champion, sim)!;
  stepDelve(shade, next, now);
  return result;
}

function settle(shade: Shade, now: number) {
  const run = shade.delve;
  if (!run || run.phase !== 'over' || run.paid) return;
  run.paid = true;
  const record = shade.catacombs ??= { cleared: [], best: [0, 0, 0], runs: 0 };
  record.best[run.dungeon - 1] = Math.max(record.best[run.dungeon - 1]!, roomsPassed(run));
  if (run.end === 'cleared' && !record.cleared.includes(run.dungeon)) record.cleared.push(run.dungeon);
  shade.purse += run.gold;
  shade.earned += run.gold;
  const { name } = DUNGEONS[run.dungeon];
  let took = `+${run.xp} XP, +${run.gold} obols`;
  if (run.end === 'cleared') {
    const { key, qty } = clearRewards[run.dungeon];
    run.scrap = itemCount(key, qty);
    if (fits(shade.pack, key, qty)) {
      addItem(shade.pack, key, qty);
    } else {
      const waiting = record.waiting ??= {};
      waiting[run.dungeon] = (waiting[run.dungeon] ?? 0) + qty;
      run.scrap += ' waiting at the stair';
    }
    took += `, +${run.scrap}`;
  }
  note(shade, now, run.end === 'cleared' ? 'rare' : 'info',
    run.end === 'cleared' ? `You cleared ${name}: ${took}.`
      : run.end === 'fell' ? `You fell in room ${run.room} of ${name}: ${took} (half the obols were lost).`
        : `You walked out of ${name}: ${took}.`);
  gainXp(shade, run.xp, emptyReport(shade.level), now);
}
