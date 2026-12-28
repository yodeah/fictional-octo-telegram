// What the showcase's fighters do about a shield: they see that it stops them, open a big one with a kick, a shoulder or a feint, and strike into the gap.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';

const { HadesShowcaseGuile: Guile, HadesShowcaseAttacks: Attacks } = scope;
const man = (index: number, shield = 'none') => ({ index, weapon: 'gladius', kit: { shield, armor: 'murmillo' }, dead: false, shieldHits: 3, stunnedUntil: 0, guardDownUntil: 0, action: null as any });
const setup = (shield: string) => { const men = [man(0), man(1, shield)], duel = { time: 10, fighters: men }; return { duel, he: men[0]!, bearer: men[1]!, guile: Guile.guile(duel) }; };
const plain = { damage: 30 }, kick = { unblockable: true, opens: 1 };

test('GIVEN a shield that stops him WHEN he chooses THEN the bigger it is and the oftener it did, the less a plain blow is worth and the more a trick, until he does nothing else', () => {
  const [tall, small] = ['scutum', 'round'].map(shield => {
    const { he, bearer, guile } = setup(shield), first = [guile.worth(he, bearer, plain), guile.worth(he, bearer, kick)];
    let stops = 0;
    while (!guile.fed(he, bearer)) { guile.ended(he, bearer, true); stops++; }
    const then = [guile.worth(he, bearer, plain), guile.worth(he, bearer, kick)];
    assert.ok(first[0] < 1 && first[1] > 1 && then[0]! < first[0] && then[1]! > first[1], shield);
    guile.ended(he, bearer, false);
    assert.ok(!guile.fed(he, bearer), 'a blow that got through makes up for it');
    return { first, stops };
  });
  assert.ok(tall!.first[0] < small!.first[0] && tall!.first[1] > small!.first[1] && tall!.stops < small!.stops);
  assert.deepEqual(['opens', 'bursts', 'feints', 'unblockable', 'damage'].map(key => Guile.trick({ [key]: 1 })), [true, true, true, true, false]);
});

test('GIVEN no shield in the way WHEN he chooses THEN it plays no part: none there, its bearer reeling, striking or with his guard down', () => {
  const { he, guile } = setup('scutum');
  assert.ok(!guile.walled(he) && guile.worth(he, he, plain) === 1 && guile.dazed(he) === 0);
  guile.bare(he);
  assert.equal(he.guardDownUntil, 0);
  for (const busy of [{ stunnedUntil: 11 }, { guardDownUntil: 11 }, { action: { t: .1, windup: .3, active: .1 } }]) {
    const { he: his, bearer, guile: sees } = setup('scutum');
    assert.ok(sees.walled(bearer) && sees.tall(bearer));
    Object.assign(bearer, busy);
    assert.ok(!sees.walled(bearer) && !sees.tall(bearer) && sees.worth(his, bearer, kick) === 1, JSON.stringify(busy));
  }
  assert.ok(!setup('round').guile.tall(setup('round').bearer), 'nobody feints at a small one');
});

test('GIVEN a shield just knocked away WHEN it is tried again THEN its bearer is wary for a while, and only a big one is worth a rush', () => {
  const { duel, he, bearer, guile } = setup('scutum');
  assert.ok(guile.opened(bearer));
  for (let i = 0; i < 5; i++) guile.ended(he, bearer, true);
  assert.ok(!guile.fed(he, bearer) && guile.worth(he, bearer, kick) < .2 && !guile.opened(bearer));
  duel.time += 8;
  assert.ok(guile.fed(he, bearer) && guile.worth(he, bearer, kick) > 1 && guile.opened(bearer));
  const small = setup('round');
  assert.ok(!small.guile.opened(small.bearer));
});

test('GIVEN a feint WHEN it is tried again and again THEN he falls for it less each time, until one fails and he forgets', () => {
  const { bearer, guile } = setup('scutum');
  assert.deepEqual([.6, .6, .6, .6].map(roll => guile.falls(bearer, roll)), [true, true, false, true]);
  guile.bare(bearer);
  assert.ok(bearer.guardDownUntil > 10, 'and a blow of his own that was turned off takes his shield along');
});

interface Seen { blows: Record<string, number>; stopped: number; all: number; longest: number; opened: number; used: number; fooled: number; burst: number; wood: number }
async function watched(pairing: string, seeds: number): Promise<Seen> {
  const seen: Seen = { blows: {}, stopped: 0, all: 0, longest: 0, opened: 0, used: 0, fooled: 0, burst: 0, wood: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const { duel, men: [he, bearer], step, stage, wits } = await bout(pairing, seed);
    let run = 0, until = 0, last: any;
    while (duel.winner === null && duel.time < 90) {
      step((e: any, blow: any, _: boolean, parted: any) => {
        const { action: a } = he;
        if (e.type === 'guardbreak' && e.who === 1) { seen.opened++; until = bearer.guardDownUntil; }
        if (e.type === 'hit' && e.by === 0 && blow) {
          run = 0;
          if (blow.name === 'feint' && a.fate === 'fooled') { seen.fooled++; assert.equal(stage.showing(1) === 'hurt:knee', false, 'the shield is still up as it lands'); }
          if (blow.slams) {
            seen.wood++;
            const [x, y, up] = blow.slams.spot, away = Math.hypot(x - bearer.x, y - bearer.y);
            assert.ok(blow.name === 'kick' && away > .4 && away < 1.5 && up > .8 && up < 2.6, `the foot is on the wood: ${blow.slams.spot}`);
            assert.ok(bearer.dead || bearer.stunnedUntil > duel.time + .1 && bearer.guardDownUntil > duel.time + .5 && !bearer.action, 'and he reels behind it');
          } else if (duel.time < until && !Attacks.lists.knight[blow.name]?.opens) { seen.used++; until = 0; }
        }
        if (parted?.by !== 0) return;
        if (a.fate === 'burst') { seen.burst++; run = 0; assert.ok(bearer.stunnedUntil > duel.time && bearer.guardDownUntil > duel.time); } else { seen.stopped++; seen.longest = Math.max(seen.longest, ++run); }
      });
      if (he.action?.blow && he.action !== last) { last = he.action; seen.all++; seen.blows[last.blow] = (seen.blows[last.blow] ?? 0) + 1; }
      assert.ok(!wits.openings.presses(he) || bearer.guardDownUntil > duel.time || bearer.stunnedUntil > duel.time, 'nobody rushes at a man who has his guard');
    }
  }
  return seen;
}

test('GIVEN Corvin against the tall shield WHEN they fight THEN he kicks it, throws his shoulder at it and feints, most openings are used, and it seldom stops him three times running', async () => {
  const seen = await watched('knight-sword', 8), told = JSON.stringify(seen);
  for (const trick of ['kick', 'charge', 'feint']) assert.ok(seen.blows[trick]! >= 10, `${trick} ${told}`);
  assert.ok(seen.stopped / seen.all < .42 && seen.longest <= 7, told);
  assert.ok(seen.wood > 10 && seen.fooled > 5 && seen.burst > 2, told);
  assert.ok(seen.used / seen.opened > .6, told);
});

test('GIVEN Corvin against small shields WHEN they fight THEN he never feints, and opens them less than the tall one', async () => {
  const [tall, small] = [await watched('knight-sword', 4), await watched('knight-flail', 4)];
  assert.equal(small.blows['feint'], undefined);
  assert.ok((small.blows['kick'] ?? 0) / small.all < .16 && small.opened / small.all < (tall.opened + 4) / tall.all, JSON.stringify([tall, small]));
});

test('GIVEN everyone else against the tall shield WHEN they fight THEN whoever can kick does, and nobody is stopped five times running', async () => {
  for (const other of ['axe', 'hammer', 'crossbow', 'flail']) {
    const seen = await watched(`${other}-sword`, 3);
    assert.ok(seen.blows['kick']! >= 5 && seen.longest <= 5, `${other} ${JSON.stringify(seen)}`);
  }
});

test('GIVEN a kick meant for a shield WHEN it hits the man beside it THEN he is hit like anyone, and only the shield it was meant for is slammed', async () => {
  let kicked = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { duel, men, step } = await bout('hammer,axe-sword,crossbow', seed);
    while (duel.winner === null && duel.time < 60) step((e: any, blow: any) => {
      if (blow?.name !== 'kick') return;
      kicked++;
      if (blow.slams) assert.ok(men[e.by].action.rival === e.who && men[e.who].kit.shield !== 'none');
    });
  }
  assert.ok(kicked > 20, `${kicked} kicks`);
});

test('GIVEN two shields side by side WHEN one of them goes up to meet a feint THEN the cut goes in under that one and does not pass through the other', async () => {
  let fooled = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { duel, men, step } = await bout('knight,hammer-sword,flail', seed), seen = new Set<any>();
    while (duel.winner === null && duel.time < 60) {
      step((e: any, blow: any) => { if (blow?.name === 'feint' && men[0].action.fate === 'fooled') assert.equal(e.who, men[0].action.rival); });
      const { action: a } = men[0];
      if (a?.fate !== 'fooled' || seen.has(a)) continue;
      seen.add(a);
      fooled++;
      const other = men.find((f: any) => f.team === 1 && f.index !== a.rival);
      assert.ok(other.dead || a.spared.has(other.index));
    }
  }
  assert.ok(fooled > 3, `${fooled} feints`);
});
