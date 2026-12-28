// Nobody freezes in the showcase: what a fighter does while he is open after a shield has stopped him, and while a blow has him in the air.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { FRAME, bout, scope, type Drawn } from './showcase-fight.ts';

const { HadesShowcaseAttacks: Attacks } = scope;
const { caught, blows, guard } = createRequire(import.meta.url)('../../tools/gladiator/knight.cjs');
// Hands, feet, head and hips are all it takes to see whether a body moves.
const BONES = [1, 7, 14, 21, 25], STILL = .004, LONGEST = .25;

const outline = ({ matrices, x, y }: Drawn) => [x, y, ...BONES.flatMap(b => [3, 7, 11, 0, 4, 8].map(i => matrices[b * 12 + i]!))];

for (const pairing of ['knight-sword', 'knight-axe', 'axe-hammer', 'hammer-knight']) test(`GIVEN ${pairing} WHEN a blow is stopped by a shield or throws somebody into the air THEN no living fighter stands still for longer than ${LONGEST} s`, async () => {
  const frozen: string[] = [], shown = new Set<string>();
  for (let seed = 1; seed <= 3; seed++) {
    const { duel, men, cast, frame } = await bout(pairing, seed), was: number[][] = [], still = [0, 0];
    while (duel.winner === null && duel.time < 40) {
      const before = duel.time;
      frame();
      for (const [i, f] of men.entries()) {
        const now = outline(cast[i]!.drawn), { name } = cast[i]!.shown.at(-1)!, moved = !was[i] || now.some((v, k) => Math.abs(v - was[i]![k]!) > STILL);
        was[i] = now;
        shown.add(name);
        // The picture stands on purpose for an instant as a blow lands. In his guard Corvin holds the sword high for a while and only breathes.
        if (duel.time === before && !moved || name === 'idle') continue;
        still[i] = moved || f.dead ? 0 : still[i]! + FRAME;
        if (still[i]! > LONGEST) frozen.push(`${seed} at ${duel.time.toFixed(2)} ${f.name} in ${name}`);
      }
    }
  }
  assert.deepEqual(frozen, []);
  assert.ok([...shown].some(name => name.startsWith(pairing.startsWith('knight') ? 'caught:' : 'hurt:rock')), [...shown].join());
});

test('GIVEN every blow of Corvin a shield can stop WHEN it is stopped THEN he has a recoil that goes on from the pose of the touch, lasts as long as he is open and ends in his guard', () => {
  const list = Attacks.lists.knight, unstopped = Object.keys(list).filter(name => !caught[name]);
  // With his shoulder or his foot he has no blade to be thrown back.
  assert.deepEqual(unstopped.sort(), ['charge', 'kick'].filter(name => name in list));
  for (const [name, clip] of Object.entries<any>(caught)) {
    const { contact, seconds } = blows[name];
    assert.ok(clip.at < contact && contact - clip.at < .1, `${name} touches at ${clip.at}, lands at ${contact}`);
    assert.ok(Math.abs(clip.seconds - (seconds - contact + .15)) < .01, `${name} lasts ${clip.seconds}`);
    assert.ok(clip.times.at(-1) < clip.seconds && clip.times.every((t: number, i: number) => !i || t > clip.times[i - 1]), `${name} at ${clip.times}`);
    for (const key of Object.keys(guard)) assert.equal(clip.keys[key][0][0], 0, `${name} ${key} has a beginning`);
    assert.ok(clip.keys.leadX.at(-1)[1] === guard.leadX && clip.keys.rearX.at(-1)[1] === guard.rearX, `${name} brings his feet home`);
  }
});
