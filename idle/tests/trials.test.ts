// The Gloam's practice bouts off the page: the worker script run over the real sim, the runner that
// talks to it, and the page taking over when there is no worker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { createBoutRunner, fightAway, type BoutMessage, type BoutReply, type BoutThread, type OpenThread } from '../src/adapters/trials.ts';
import { SIM_SCRIPTS } from '../src/adapters/arena.ts';
import { BOUT_LIMIT, BOUT_STEP, runBout, type SimApi } from '../src/rules/arena/index.ts';
import { sampleShade } from '../src/rules/build.ts';
import { makeBots } from '../src/rules/bots.ts';
import { combatLevel } from '../src/rules/combat.ts';
import { swornCandidates, swornFighter } from '../src/rules/ladder.ts';
import { trialCount, trialRequest } from '../src/rules/odds.ts';
import { gloamTargets } from '../src/rules/pk.ts';

const require = createRequire(import.meta.url);
const sim = require('../public/engine/sim.js') as SimApi;

/** The worker's global scope: its imports run in one shared scope with no modules, as in a browser. */
function workerScope() {
  const page = createContext({});
  const replies: BoutReply[] = [], imported: string[] = [];
  const scope = {
    onmessage: null as ((event: { data: BoutMessage }) => void) | null,
    importScripts: (...names: string[]) => {
      for (const name of names) {
        imported.push(name);
        const file = new URL(`../public/engine/${name}`, import.meta.url);
        runInContext(readFileSync(file, 'utf8'), page, { filename: file.href });
      }
      Object.assign(scope, { HadesSim: runInContext('HadesSim', page) });
    },
    postMessage: (reply: BoutReply) => { replies.push(reply); }
  };
  return { scope, replies, imported };
}

const worker = workerScope();
Object.assign(globalThis, { self: worker.scope });
require('../public/engine/odds-worker.js');

/** A thread that runs the worker script itself and answers on a later turn, as a worker does. */
const scripted: OpenThread = reply => ({
  post: message => {
    worker.scope.onmessage!({ data: structuredClone(message) });
    const answer = worker.replies.shift();
    if (answer) setTimeout(() => reply(answer), 0);
  },
  stop() {}
});

function rivals() {
  const shade = sampleShade('Probe', 33, 'blade', 11);
  const bots = makeBots(shade.seed, 0), now = 20 * 86400000;
  const myCL = combatLevel(shade.stats);
  const ally = swornFighter(swornCandidates(bots, now, myCL)[0]!, now);
  return { shade, targets: gloamTargets(bots, now, myCL, {}).slice(0, 3).map(t => t.v), ally };
}

test('GIVEN trial bouts alone and with a Sworn WHEN the worker script fights them THEN each winner matches the page', async () => {
  const { shade, targets, ally } = rivals();
  const fight = createBoutRunner(scripted);
  const winners = new Set<number | null>();
  for (const companion of [null, ally]) {
    for (const v of targets) {
      for (let i = 0; i < trialCount(companion); i++) {
        const request = trialRequest(shade, v, i, companion);
        const onPage = runBout(sim, structuredClone(request.slots), request.seed, request.map);
        const away = await fight({ createBattle() { throw new Error('the page fought'); }, step() {} }, request);
        assert.equal(away, onPage);
        winners.add(away);
      }
    }
  }
  assert.ok(winners.size > 1, 'the sample has both wins and losses');
  assert.deepEqual(worker.imported, SIM_SCRIPTS.map(name => `${name}.js`));
});

test('GIVEN two bouts waiting WHEN the worker fails THEN the page fights both and every later one', async () => {
  const { shade, targets } = rivals();
  let failed = () => {}, stops = 0, posts = 0, opens = 0;
  const fight = createBoutRunner((_reply, fail) => {
    opens++;
    failed = fail;
    return { post: () => { posts++; }, stop: () => { stops++; } };
  });
  const requests = [0, 1, 2].map(i => trialRequest(shade, targets[0]!, i));
  const expected = requests.map(r => runBout(sim, structuredClone(r.slots), r.seed, r.map));
  const waiting = [fight(sim, requests[0]!), fight(sim, requests[1]!)];
  failed();
  assert.deepEqual([...await Promise.all(waiting), await fight(sim, requests[2]!)], expected);
  assert.deepEqual({ opens, posts, stops }, { opens: 1, posts: 3, stops: 1 });
});

test('GIVEN no worker to open WHEN a bout is asked for THEN the page fights it and does not try again', async () => {
  const { shade, targets } = rivals();
  let opens = 0;
  const fight = createBoutRunner((): BoutThread => { opens++; throw new Error('no workers here'); });
  const request = trialRequest(shade, targets[0]!, 0);
  const expected = runBout(sim, structuredClone(request.slots), request.seed, request.map);
  assert.equal(await fight(sim, request), expected);
  assert.equal(await fight(sim, request), expected);
  assert.equal(opens, 1);
});

test('GIVEN a browser with workers WHEN the app fights a bout THEN it opens the engine worker and passes messages both ways', async () => {
  const sent: BoutMessage[] = [];
  let url = '', stopped = false;
  class FakeWorker {
    onmessage: ((event: { data: BoutReply }) => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(script: string) { url = script; }
    postMessage(message: BoutMessage) {
      sent.push(message);
      if ('id' in message) setTimeout(() => sent.length < 3 ? this.onmessage!({ data: { id: message.id, winner: 1 } }) : this.onerror!(), 0);
    }
    terminate() { stopped = true; }
  }
  Object.assign(globalThis, { Worker: FakeWorker });
  const { shade, targets } = rivals();
  const request = trialRequest(shade, targets[0]!, 0);
  assert.equal(await fightAway(sim, request), 1);
  assert.equal(url, './engine/odds-worker.js');
  const bout = sent[1];
  assert.ok(bout && 'id' in bout);
  assert.deepEqual([bout.step, bout.limit, bout.seed], [BOUT_STEP, BOUT_LIMIT, request.seed]);
  await fightAway(sim, request);
  assert.equal(stopped, true);
});
