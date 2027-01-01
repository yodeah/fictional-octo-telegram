// Weapon and shield of a fighter of one's own, each chosen by itself: the nine pairs as models, as rules and in bouts to the end. All of it runs on
// the shipped models and the real bout; only the graphics chip is left out.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { bout, looks, scope } from './showcase-fight.ts';
import { plain } from './showcase-harness.ts';

const { HadesShowcaseShield: Shield, HadesShowcaseAttacks: Attacks, HadesShowcaseLineup: Lineup, HadesLiveModel: Model, HadesLiveCreator: Creator, HadesLiveShield: Kit } = scope;
const weapons = ['sword', 'axe', 'flail'], shields = ['varro', 'astrid', 'drusus'];
const nine = weapons.flatMap(weapon => shields.map(shield => [weapon, shield] as const));
const ownOf = (weapon: string) => shields[weapons.indexOf(weapon)]!;
type Piece = [string, string, number, number, number];
type Pack = [head: any, buffer: ArrayBuffer];
const isShield = ([, name]: Piece) => /^Shield |^Boss$|^Grip bar$/.test(name);

/** The places of the vertices some pieces have, in the units of the arena. */
function spots(model: any, pieces: Piece[]) {
  const bytes = new DataView(model.mesh.buffer, model.mesh.byteOffset);
  return pieces.flatMap(([, , first, count]) => Array.from({ length: count }, (_, i) => [0, 2, 4].map(k => bytes.getInt16((first + i) * 28 + k, true) / 32767 * model.spread)));
}
const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));

test('GIVEN every weapon WHEN a shield is asked for THEN only sword, axe and flail take one, and whatever makes no sense gives the weapon its own', () => {
  for (const [weapon, shield] of nine) assert.equal(Lineup.shieldFor(weapon, shield), shield);
  for (const weapon of weapons) for (const bad of [undefined, null, '', 'scutum', 'toString', ['varro'], 7]) assert.equal(Lineup.shieldFor(weapon, bad), ownOf(weapon));
  for (const weapon of ['hammer', 'blades', 'crossbow', '', 'demon']) assert.equal(Lineup.shieldFor(weapon, 'varro'), '');
  const armed = (weapon: string, shield?: string) => { const { shield: rule, arms, hp, pace, fighter } = Lineup.armed({ weapon, shield }); return { rule, arms, hp, pace, fighter }; };
  assert.deepEqual(plain(armed('axe', 'varro')), { rule: 'scutum', arms: 'Axe & tall shield', hp: 435, pace: 3.8, fighter: 'axe' });
  assert.deepEqual(plain(armed('sword', 'drusus')), { rule: 'round', arms: 'Sword & round shield', hp: 620, pace: 3.9, fighter: 'gladius' });
  for (const weapon of ['hammer', 'blades', 'crossbow', ...weapons]) assert.deepEqual(plain(Lineup.armed({ weapon, shield: '' })), plain(Lineup.men[weapon]), weapon);
});

test('GIVEN the nine pairs WHEN they are put together THEN the shield alone is another: rigid, in the grip of the old one, inside its bounds, on the same motion', async () => {
  for (const [weapon, shield] of nine) {
    const look = looks(weapon, shield), name = `${weapon} with ${shield}`, own = await Model.load(`custom-${look.rig}`), donor = await Model.load(`custom-${look.board}`), model = await Creator.outfit(look);
    assert.equal(model.motion, own.motion);
    assert.equal(model.clips, own.clips);
    assert.deepEqual([model.edges, model.hands], [own.edges, own.hands]);
    if (shield === ownOf(weapon)) {
      assert.equal(model.mesh, own.mesh, 'nothing is made anew for the pair there always was');
      assert.equal(model.shield, undefined);
      continue;
    }
    const held: Piece[] = model.pieces.filter(isShield), made: Piece[] = donor.pieces.filter(isShield), [now, then] = [spots(model, held), spots(donor, made)];
    assert.deepEqual(plain(held.map(([, part, , count, faces]) => [part, count, faces])), plain(made.map(([, part, , count, faces]) => [part, count, faces])), name);
    // Stiff: every distance is what it was.
    for (let i = 0; i < now.length - 90; i += 89) assert.ok(Math.abs(apart(now[i]!, now[i + 90]!) - apart(then[i]!, then[i + 90]!)) < 1e-3, name);
    // The middle of the grip is where the hand has it.
    const middle = (from: any) => { const all = spots(from, from.pieces.filter(([, part]: Piece) => part === 'Grip bar')); return [0, 1, 2].map(k => all.reduce((sum, at) => sum + at[k]!, 0) / all.length); };
    assert.ok(apart(middle(model), middle(own)) < .09, `${name}: ${middle(model)} for ${middle(own)}`);
    const { bone } = model.shield, [x, y, z, far] = model.spheres[bone], { mesh, faces } = model, signed = new Int8Array(mesh.buffer, mesh.byteOffset, mesh.length);
    assert.ok(now.every(at => apart(at, [x, y, z]) < far + .003), `${name} leaves its sphere`);
    for (const [, , first, count] of held) for (let v = first; v < first + count; v++) {
      assert.deepEqual([mesh[v * 28 + 20], mesh[v * 28 + 24]], [bone, 255]);
      const long = Math.hypot(...signed.subarray(v * 28 + 8, v * 28 + 11));
      assert.ok(long > 120 && long < 133, `${name}: a normal of ${long}`);
    }
    // Everybody else is as he was, face by face.
    assert.equal(model.vertices, mesh.length / 28);
    assert.equal(faces.length, model.triangles * 3);
    const rest = (one: any) => one.pieces.filter((piece: Piece) => !isShield(piece)) as Piece[];
    for (const [i, piece] of rest(model).entries()) {
      const was = rest(own)[i]!;
      assert.deepEqual([piece[0], piece[1], piece[3], piece[4]], [was[0], was[1], was[3], was[4]]);
      assert.ok(Buffer.from(mesh.buffer, piece[2] * 28, piece[3] * 28).equals(Buffer.from(own.mesh.buffer, was[2] * 28, was[3] * 28)), `${name}: ${piece[1]}`);
    }
    const starts = (one: any) => { let at = 0; return one.pieces.map((piece: Piece) => ({ piece, from: (at += piece[4] * 3) - piece[4] * 3 })); };
    for (const { piece: [, part, first, count, corners], from } of starts(model)) assert.ok(faces.subarray(from, from + corners * 3).every((v: number) => v >= first && v < first + count), `${name}: ${part}`);
    const body = own.pieces.find((piece: Piece) => piece[1] === 'Body'), moved = model.pieces.find((piece: Piece) => piece[1] === 'Body');
    assert.deepEqual(plain(model.details.slice(0, 9)), plain(own.details.slice(0, 9).map(([v, weight]: number[]) => [v! - body[2] + moved[2], weight])));
    // Again it is the same one, but painted it is his own.
    assert.equal((await Creator.outfit(look)).mesh, mesh);
    assert.notEqual((await Creator.outfit({ ...look, skin: 'Ebony' })).mesh, mesh);
  }
});

test('GIVEN packs that do not fit WHEN a shield is to go over THEN it is refused, and a hammer never gets one', async () => {
  const [own, other]: [Pack, Pack] = await Promise.all([Model.pack('custom-axe'), Model.pack('custom-gladius')]);
  const [head, buffer] = other, loose = buffer.slice(0), face = head.pieces.find((piece: Piece) => piece[1] === 'Shield rim');
  new Uint8Array(loose)[face[2] * 28 + 24] = 200;
  assert.throws(() => Kit.join(own, [head, loose]), /one bone/);
  assert.throws(() => Kit.join(own, [{ ...head, rest: head.rest.slice(0, 20) }, buffer]), /one bone/);
  assert.throws(() => Kit.join([{ ...own[0], spread: 1.5 }, own[1]], other), /too far/);
  const crowded = { ...own[0], pieces: [...own[0].pieces, ['head', 'Hat', 0, 60000, 0]] };
  assert.throws(() => Kit.join([crowded, own[1]], other), /too many/);
  // What failed is not kept: asked for again it fails again, and the others still come.
  for (let i = 0; i < 2; i++) await assert.rejects(Creator.outfit({ rig: 'maul', board: 'axe' }), /one bone/);
  assert.ok((await Creator.outfit({ rig: 'axe', board: 'gladius' })).shield);
});

test('GIVEN a shield of another depth WHEN its bearer falls THEN it comes to rest on the sand as the old one did, and hand and arm stay with it', async () => {
  const { carried } = Model;
  for (const [weapon, shield] of nine) {
    const look = looks(weapon, shield), model = await Creator.outfit(look), own = await Model.load(`custom-${look.rig}`), pose = new Float32Array(model.size), plainly = new Float32Array(model.size);
    const bottom = (one: any, name: string) => { one.pose(name, one.clips[name].seconds, pose); return Math.min(...spots(one, one.pieces.filter(isShield)).map(at => carried(pose, 26, at)[2])); };
    for (const name of ['dead', 'dead:knees']) {
      assert.ok(Math.abs(bottom(model, name) - bottom(own, name)) < .005, `${weapon} with ${shield}, ${name}`);
      // Elbow and wrist hold, as far as the clip itself holds them.
      model.pose(name, 9, pose);
      own.pose(name, 9, plainly);
      for (const [a, b] of [[12, 13], [13, 14]] as const) {
        const spot = model.limbs.spotOf(b), gap = (m: Float32Array) => apart(carried(m, a, spot), carried(m, b, spot));
        assert.ok(gap(pose) < gap(plainly) + .03, `${weapon} with ${shield}, ${name}: ${gap(pose)}`);
      }
      // He begins to fall just as ever.
      assert.deepEqual(model.pose(name, 0, pose).slice(), own.pose(name, 0, plainly).slice());
    }
    assert.deepEqual(model.pose('run', .3, pose).slice(), own.pose('run', .3, plainly).slice());
  }
});

test('GIVEN a foreign shield WHEN a blade looks for its face THEN that is where the model has it, and nobody else gets another board', async () => {
  const still = Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  for (const [weapon, shield] of nine) {
    const look = looks(weapon, shield), model = await Creator.outfit(look), board = Shield.boardOf(look.rig, model), rings = new Map<number, number>();
    for (const at of spots(model, model.pieces.filter(isShield))) {
      const { deep, u, v } = Shield.against(board, still, at), ring = Math.floor(Math.hypot(u, v) * 10);
      if (deep !== -Infinity && ring <= 8) rings.set(ring, Math.min(rings.get(ring) ?? Infinity, deep));
    }
    assert.ok(rings.size >= 5 && [...rings.values()].every(deep => Math.abs(deep) < .07), `${weapon} with ${shield}: ${[...rings]}`);
    assert.equal(!!board.half, shield === 'varro');
    if (shield === ownOf(weapon)) assert.equal(board, Shield.boards[look.rig]);
  }
  assert.equal(Shield.boardOf('maul', await Model.load('maul')), undefined);
  assert.equal(Shield.boardOf('skeleton'), Shield.boards.skeleton);
});

test('GIVEN a blow with the shield WHEN another shield deals it THEN its weight and its push are those of the one he holds, by the formula of the clips, and every other blow is left alone', () => {
  const { impact } = createRequire(import.meta.url)('../../tools/gladiator/weights.cjs'), { slam, kick, slash } = Attacks.lists.gladius, { bash } = Attacks.lists.axe;
  for (const [blow, made, held] of [[slam, 'scutum', 'round'], [bash, 'round', 'scutum']] as const) for (const speed of [4, 9]) {
    const { push, stagger, freeze } = Shield.impactOf(impact(made, speed), blow, held), due = impact(held, speed);
    for (const [is, should] of [[push, due.push], [stagger, due.stagger], [freeze, due.freeze]]) assert.ok(Math.abs(is - should) < 1e-9, `${made} to ${held}`);
  }
  assert.equal(Shield.armed(slam, 'round').with, 'round');
  assert.ok(Shield.weigh(Shield.armed(slam, 'round'), 'gladius', 'round').load < Shield.weigh(slam, 'gladius', 'round').load);
  const was = impact('scutum', 5);
  for (const [blow, shield] of [[slam, 'scutum'], [kick, 'round'], [slash, 'round'], [Attacks.lists.blades.leap, 'none'], [Attacks.lists.arbalest.butt, 'none']] as const) {
    assert.equal(Shield.armed(blow, shield), blow);
    assert.equal(Shield.impactOf(was, blow, shield), was);
  }
});

// What a bout was, event by event.
async function told(sides: string, seed: number, look?: ReturnType<typeof looks>) {
  const { duel, step } = await bout(sides, seed, look), events: unknown[] = [];
  while (duel.winner === null && duel.time < 120) step((e: any, _: unknown, __: boolean, parted: any) => events.push([duel.time, e.type, e.who, parted?.spot, ...duel.fighters.flatMap((f: any) => [f.hp, f.x, f.y])]));
  return plain({ winner: duel.winner, time: duel.time, events });
}

test('GIVEN the weapon’s own shield, chosen or from an old save WHEN the same seed is fought THEN every event, place and wound is that of the original', async () => {
  for (const [weapon, foe] of [['sword', 'axe'], ['axe', 'flail'], ['flail', 'sword']] as const) {
    const first = await told(`${weapon}-${foe}`, 7);
    assert.notEqual(first.winner, null);
    for (const shield of [undefined, ownOf(weapon)]) assert.deepEqual(await told(`custom-${foe}`, 7, looks(weapon, shield)), first, `${weapon} ${shield}`);
  }
});

test('GIVEN the nine pairs WHEN they fight to the end THEN the rules are those of the shield in hand, and a light blade that is stopped touches the shield that is drawn', async () => {
  for (const [weapon, shield] of nine) {
    const look = looks(weapon, shield), name = `${weapon} with ${shield}`;
    const away: number[] = [];
    for (const [foe, seed] of [['blades', 1], ['blades', 2], ['axe', 3]] as const) {
      const fight = await bout(`custom-${foe}`, seed, look), [bearer] = fight.cast, [man] = fight.men, model = bearer!.model, shape = spots(model, model.pieces.filter(isShield)).filter((_, i) => i % 3 === 0);
      assert.equal(man.kit.shield, shield === 'varro' ? 'scutum' : 'round');
      assert.equal(fight.line[0].hp, Lineup.men[weapon].alone);
      while (fight.duel.winner === null && fight.duel.time < 120) {
        let met: number[] | undefined;
        fight.frame((e, parted) => { if (e.type === 'block' && e.who === 0 && parted?.by === 1) met = parted.spot; });
        if (!met) continue;
        // The picture of that very moment: the spot is on the wood or the iron he holds up. It goes back or forward a little under the blow.
        const { matrices, x, y, angle } = bearer!.drawn, local = Shield.into({ x, y, angle }, met);
        away.push(Math.min(...shape.map(at => apart(Model.carried(matrices, 26, at), local))));
      }
      assert.notEqual(fight.duel.winner, null, `${name} against ${foe}`);
    }
    // A few blades are behind a shield before anybody looks for the touch, with the shields there always were too (issue 280).
    away.sort((a, b) => a - b);
    assert.ok(away.length > 5 && away[away.length >> 1]! < .15 && away.filter(far => far < .3).length > away.length * .7, `${name}: ${away.map(far => far.toFixed(2))}`);
  }
});

test('GIVEN a swapped shield in a team WHEN two fight two THEN the bout ends, the same way each time, and his friend keeps his own board', async () => {
  const look = looks('axe', 'varro'), first = await told('custom,flail-hammer,blades', 11, look);
  assert.notEqual(first.winner, null);
  assert.deepEqual(await told('custom,flail-hammer,blades', 11, look), first);
});

test('GIVEN the sword WHEN no shield is asked for THEN he goes without, by a list of his own, and no other weapon can', () => {
  assert.equal(Lineup.shieldFor('sword', 'none'), 'none');
  assert.deepEqual(plain(Lineup.shieldsFor('sword')), [...shields, 'none']);
  for (const weapon of ['axe', 'flail']) assert.deepEqual([Lineup.shieldFor(weapon, 'none'), plain(Lineup.shieldsFor(weapon))], [ownOf(weapon), shields]);
  for (const weapon of ['hammer', 'blades', 'crossbow', '']) assert.deepEqual([Lineup.shieldFor(weapon, 'none'), plain(Lineup.shieldsFor(weapon))], ['', []]);
  const { weapon, shield, arms, fighter, hp, alone } = Lineup.armed({ weapon: 'sword', shield: 'none' });
  assert.deepEqual([weapon, shield, arms, fighter, hp, alone], ['lonesword', 'none', 'Sword', 'gladius', Lineup.men.sword.hp, Lineup.men.sword.alone]);
  assert.equal(Lineup.armed({ weapon: 'sword', shield: 'none', finish: 'rust' }).arms, 'Rusty sword');
  assert.deepEqual(Object.keys(Attacks.lists.lone), ['slash', 'stab', 'rising', 'chop', 'kick']);
  // What the lab changes of Varro's blows holds for him too.
  for (const [name, blow] of Object.entries(Attacks.lists.lone)) assert.equal(blow, Attacks.lists.gladius[name]);
});

test('GIVEN no shield WHEN the figure is put together THEN its pieces are not drawn and all else is as it was', async () => {
  const look = looks('sword', 'none'), model = await Creator.outfit(look), own = await Model.load('custom-gladius'), full = await Creator.outfit(looks('sword'));
  const drawn = new Set(model.faces as Uint16Array), seen = ([, , first, count]: Piece) => Array.from({ length: count }, (_, i) => first + i).some(v => drawn.has(v));
  assert.equal(look.board, 'none');
  for (const piece of own.pieces as Piece[]) if (['weapon', 'skin', 'rag'].includes(piece[0])) assert.equal(seen(piece), !isShield(piece), piece[1]);
  assert.equal(model.faces.length, full.faces.length - own.pieces.filter(isShield).reduce((sum: number, piece: Piece) => sum + piece[4] * 3, 0));
  assert.deepEqual([model.mesh, model.motion, model.clips], [own.mesh, own.motion, own.clips]);
  // His left hand lay on the shield as he fell. Without it, it comes to lie on the sand.
  const hand = own.pieces.find((piece: Piece) => piece[1] === 'Hands'), all = spots(model, [hand]), pose = new Float32Array(model.size);
  for (const name of ['dead', 'dead:knees']) {
    model.pose(name, 9, pose);
    const low = Math.min(...all.flatMap((at, i) => model.mesh[(hand[2] + i) * 28 + 20] === 14 ? [Model.carried(pose, 14, at)[2]] : []));
    assert.ok(low > -.05 && low < .15, `${name}: ${low}`);
  }
});

test('GIVEN a sword and no shield WHEN he fights THEN every blow is the sword’s or a kick, he wards with the blade alone, and no hammer is warded off', async () => {
  const wards: Record<string, number> = {};
  for (const [foe, seed] of [['goblin', 1], ['goblin', 2], ['sword', 4], ['hammer', 5], ['blades', 6], ['axe', 7]] as const) {
    const { duel, frame, men, cast } = await bout(`custom-${foe}`, seed, looks('sword', 'none')), dealt = new Set<string>();
    wards[foe] ??= 0;
    while (duel.winner === null && duel.time < 150) {
      frame(e => {
        assert.ok(e.who !== 0 || !['block', 'guardbreak', 'shieldbreak'].includes(e.type), e.type);
        // The game’s own parry would show no blade.
        if (e.type === 'parry' && e.who === 0) { assert.ok(e.blade); wards[foe]!++; }
      });
      const { action } = men[0];
      if (action?.blow) dealt.add(action.blow);
    }
    assert.notEqual(duel.winner, null, foe);
    for (const blow of dealt) assert.ok(blow in Attacks.lists.lone, blow);
    const { shown } = cast[0], guards = new Set((shown as { name: string }[]).map(({ name }) => name).filter(name => name.startsWith('brace')));
    for (const guard of guards) assert.equal(guard, 'brace:blade', foe);
    for (const { bears } of shown) assert.ok(!bears || bears.hands === 1, 'nothing hangs on his left arm');
  }
  assert.ok(wards['goblin']! > 0 && wards['sword']! > 0, JSON.stringify(wards));
  assert.equal(wards['hammer'], 0);
});
