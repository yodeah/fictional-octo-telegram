// Practice bouts fought in a worker (public/engine/odds-worker.js). Without one, or once it fails, the
// page fights them itself and lets the browser in between bouts.

import { BOUT_LIMIT, BOUT_STEP, runBout, type BoutRequest, type SimApi } from '../rules/arena/index.ts';
import { SIM_SCRIPTS } from './arena.ts';

export type BoutMessage = { scripts: string[] } | (BoutRequest & { id: number; step: number; limit: number });
export interface BoutReply { id: number; winner: number | null }

export interface BoutThread {
  post: (message: BoutMessage) => void;
  stop: () => void;
}
export type OpenThread = (reply: (data: BoutReply) => void, failed: () => void) => BoutThread;

/** The winning side of a bout, or null for a draw. `sim` fights it on the page if the worker can't. */
export type FightBout = (sim: SimApi, request: BoutRequest) => Promise<number | null>;

export function createBoutRunner(open: OpenThread): FightBout {
  // undefined until the first bout, null once it has failed.
  let thread: BoutThread | null | undefined;
  let next = 0;
  // A waiting bout hears its winner, or undefined when the worker is lost.
  const waiting = new Map<number, (winner: number | null | undefined) => void>();

  const lose = () => {
    thread?.stop();
    thread = null;
    for (const done of waiting.values()) done(undefined);
    waiting.clear();
  };
  const start = (): BoutThread | null => {
    try {
      const opened = open(({ id, winner }) => { waiting.get(id)?.(winner); waiting.delete(id); }, lose);
      opened.post({ scripts: SIM_SCRIPTS.map(name => `${name}.js`) });
      return opened;
    } catch { return null; }
  };

  return async (sim, request) => {
    if (thread === undefined) thread = start();
    const worker = thread;
    if (worker) {
      const id = ++next;
      const winner = await new Promise<number | null | undefined>(done => {
        waiting.set(id, done);
        worker.post({ ...request, id, step: BOUT_STEP, limit: BOUT_LIMIT });
      });
      if (winner !== undefined) return winner;
    }
    await new Promise(ready => setTimeout(ready, 0));
    return runBout(sim, request.slots, request.seed, request.map);
  };
}

const workerThread: OpenThread = (reply, failed) => {
  const worker = new Worker('./engine/odds-worker.js');
  worker.onmessage = (event: MessageEvent<BoutReply>) => reply(event.data);
  worker.onerror = failed;
  return { post: message => worker.postMessage(message), stop: () => worker.terminate() };
};

/** The app's one practice-bout worker, started by the first bout. */
export const fightAway: FightBout = createBoutRunner(workerThread);
