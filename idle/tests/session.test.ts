import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, type Action, type SessionPorts } from '../src/application/session.ts';
import { xpToNext } from '../src/rules/curve.ts';
import { enemies } from '../src/rules/enemies.ts';
import type { SimApi } from '../src/rules/arena/index.ts';
import { newShade } from '../src/rules/shade.ts';

const NOW = Date.UTC(2026, 10, 28, 12);

/** One kill short of level two, a minute behind the clock. */
function open(ports: Partial<SessionPorts> = {}) {
  const shade = newShade('Varro', 'blade', NOW - 60000, 7);
  shade.hunt = enemies[0]!.id;
  shade.xp = xpToNext(1) - 1;
  const seen = { writes: 0, changes: 0 };
  const session = createSession(shade, {
    clock: () => NOW,
    write: () => { seen.writes++; return true; },
    engine: () => null,
    changed: () => { seen.changes++; },
    ...ports
  });
  return { shade, session, seen };
}

test('GIVEN an engine still loading WHEN the session ticks THEN the shade stays where it was until it arrives', () => {
  let sim: SimApi | null | undefined;
  const { shade, session, seen } = open({ engine: () => sim });
  const before = structuredClone(shade);
  assert.equal(session.ready, false);
  assert.equal(session.tick(NOW).seconds, 0);
  assert.deepEqual(shade, before);
  assert.deepEqual(seen, { writes: 0, changes: 0 });
  sim = null;
  assert.equal(session.ready, true);
  assert.equal(session.tick(NOW).seconds, 60);
  assert.equal(shade.lastSeen, NOW);
});

test('GIVEN a gap of over 90 seconds WHEN the report is dismissed twice THEN screens hear of one change', () => {
  const { session, seen } = open();
  const report = session.tick(NOW + 60000);
  assert.deepEqual(session.away, report);
  assert.equal(seen.writes, 1);
  const changes = seen.changes;
  session.dismissAway();
  session.dismissAway();
  assert.equal(session.away, null);
  assert.equal(seen.changes, changes + 1);
});

test('GIVEN a waiting level WHEN it is taken THEN it leaves the queue and screens hear of it', () => {
  const { session, seen } = open();
  session.tick(NOW);
  const [banner] = session.moments;
  assert.equal(banner?.kind, 'level');
  const changes = seen.changes;
  session.takeMoment(banner!);
  assert.ok(!session.moments.includes(banner!));
  assert.equal(seen.changes, changes + 1);
});

test('GIVEN a typed action WHEN it succeeds, refuses or cannot be saved THEN only success reaches the shade', () => {
  let blocked = false;
  const { shade, session } = open({ write: () => !blocked });
  const bank: Action<number> = draft => { draft.vault = 5; return { ok: true, value: 5 }; };
  assert.deepEqual(session.execute(NOW, () => ({ ok: false, error: 'No.' })), { ok: false, error: 'No.' });
  blocked = true;
  assert.equal(session.execute(NOW, bank).ok, false);
  assert.equal(shade.vault, undefined);
  blocked = false;
  assert.deepEqual(session.execute(NOW, bank), { ok: true, value: 5 });
  assert.equal(shade.vault, 5);
  assert.equal(session.shade, shade);
});

test('GIVEN a callback that answers with an empty string WHEN it acts THEN the change is saved and the answer kept', () => {
  const { shade, session, seen } = open();
  assert.equal(session.act(draft => { draft.vault = 3; return ''; }), '');
  assert.equal(shade.vault, 3);
  assert.equal(seen.writes, 1);
});
