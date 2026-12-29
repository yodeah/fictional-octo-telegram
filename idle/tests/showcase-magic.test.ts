// The wizard's ice and his storm: whom they hold and hit, what breaks them off, and that all of it is seen. The rules on the shipped models and the real
// bout, the drawing on a canvas that only writes down what is asked of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bout, scope } from './showcase-fight.ts';
import { chip, fetchedAll, open } from './showcase-harness.ts';

const { HadesShowcaseSpells: Spells, HadesShowcaseAttacks: Attacks, HadesShowcaseMagic: Magic, HadesShowcaseOpenings: Openings } = scope;
const { frost, storm, siphon, sunburst } = Attacks.lists.wizard;

test('GIVEN Isidor has lost health WHEN Soul Siphon lands THEN half the damage comes back once, capped at full health', async () => {
  const { duel, men: [he], step } = await bout('wizard-crossbow', 11);
  let hits = 0, healed = 0;
  while (duel.winner === null && duel.time < 40) {
    let expected = 0;
    step((e: any, blow: any) => {
      if (blow?.line === siphon) {
        hits++;
        expected = Math.min(he.maxHP - he.hp, Math.round(e.damage / 2));
      }
      if (e.type === 'heal') {
        assert.deepEqual([e.who, e.from, e.amount, e.name], [0, 1, expected, 'Soul Siphon']);
        healed++;
        expected = 0;
      }
    });
    assert.equal(expected, 0);
    assert.ok(he.hp <= he.maxHP);
  }
  assert.ok(hits > 0 && healed > 0);
  assert.equal(duel.winner, 1);
  const { duel: trial, men: [caster] } = make();
  const hit = { by: 0, who: 1, damage: 29 };
  caster.hp = 97;
  Spells.drain(trial, hit, siphon.drains);
  assert.equal(caster.hp, 100);
  Spells.drain(trial, hit, siphon.drains);
  Object.assign(caster, { hp: 0, dead: true });
  Spells.drain(trial, hit, siphon.drains);
  assert.equal(caster.hp, 0);
  assert.equal(trial.events.length, 1);
});

test('GIVEN foes on both sides of Isidor WHEN Sunburst expands THEN each enemy in reach takes one hit in order of distance', async () => {
  const { duel, men: [he, near, far, outside], step } = await bout('wizard-sword,axe,hammer', 3);
  const hits: number[] = [], pushes: number[] = [];
  Object.assign(he, { x: 0, y: 0, action: { id: 1, kind: 'attack', blow: 'sunburst', weapon: 'wizard:sunburst', shape: 'nova', magic: sunburst.magic, around: sunburst.around, alt: true, rival: 1, room: 0, t: 0, windup: .66, active: .3, recover: .4, angle: 0, reach: 0, fatigue: 1, lunge: 0, lunged: 0, leap: 0, back: 0 } });
  while (he.action && duel.time < 2) {
    for (const [f, x] of [[near, 1.8], [far, -3.4], [outside, 6.5]]) Object.assign(f, { x, y: 0, action: null, readyAt: 99, vx: 0, vy: 0 });
    step((e: any, blow: any) => {
      if (e.type !== 'hit') return;
      assert.equal(blow.line, sunburst);
      hits.push(e.who);
      pushes.push(Math.sign(duel.fighters[e.who].vx));
    });
  }
  assert.deepEqual(hits, [1, 2]);
  assert.deepEqual(pushes, [1, -1]);
});

test('GIVEN the wizard against others WHEN his ice hits THEN that man is held as he stood, for its time or until the next blow breaks it', async () => {
  let froze = 0, melted = 0, broken = 0;
  for (const other of ['sword', 'crossbow', 'blades', 'knight']) for (const seed of [1, 2]) {
    const { duel, men, step, draw, cast } = await bout(`wizard-${other}`, seed), [, rival] = men, { shown } = cast[1]!;
    let held: { at: number; spot: number[]; seen?: string } | undefined, hit = false;
    while (duel.winner === null && duel.time < 60) {
      step((e: any) => {
        if (e.type === 'freeze') [held, hit, froze] = [{ at: duel.time, spot: [rival.x, rival.y] }, false, froze + 1];
        else if (e.type === 'hit' && e.who === 1 && held && duel.time > held.at) hit = true;
      });
      draw();
      if (!held) continue;
      if (rival.frozenUntil > duel.time) {
        const { name, at } = shown.at(-1)!;
        held.seen ??= `${name} ${at}`;
        assert.deepEqual([[rival.x, rival.y], rival.action, `${name} ${at}`], [held.spot, null, held.seen], 'he stands still');
        continue;
      }
      if (hit) broken++;
      else {
        melted++;
        assert.ok(Math.abs(duel.time - held.at - frost.freezes) < .05, `${duel.time - held.at}`);
      }
      held = undefined;
    }
  }
  assert.ok(froze > 8 && broken > 3 && melted > 0, `${froze} frozen, ${broken} broken out, ${melted} thawed`);
});

test('GIVEN the wizard has time WHEN he calls the storm THEN it strikes whoever it is meant for, wherever he goes, and any hit before that breaks it off', async () => {
  let struck = 0, broken = 0;
  for (const other of ['sword', 'crossbow', 'blades', 'flail']) for (const seed of [1, 2]) {
    const { duel, men, step } = await bout(`wizard-${other}`, seed), [he, rival] = men;
    let began: { action: object; hp: number } | undefined;
    while (duel.winner === null && duel.time < 60) {
      const events: any[] = [], before = rival.hp;
      step((e: any) => { events.push(e); });
      const bolt = events.find(e => e.type === 'bolt'), off = events.some(e => e.type === 'broken');
      if (bolt) {
        struck++;
        assert.ok(began && he.hp === began.hp, 'nobody touched him');
        assert.ok(rival.dead || rival.hp < before - storm.damage * .8, `it took ${before - rival.hp}`);
        assert.ok(!duel.projectiles.some((p: any) => p.weapon === 'wizard:storm'), 'nothing flies');
      }
      if (off) {
        broken++;
        assert.ok(began && he.hp < began.hp && !he.action?.magic, 'he was hit');
      }
      if (bolt || off) began = undefined;
      if (he.action?.magic === 'storm' && he.action !== began?.action && he.action.t < he.action.windup) began = { action: he.action, hp: he.hp };
    }
  }
  assert.ok(struck > 5 && broken > 2, `${struck} struck, ${broken} broken off`);
});

const make = (more: object[] = [{}]) => {
  const man = (index: number, own: object) => ({ index, x: index * 8, y: 0, vx: 1, vy: 1, team: Math.min(index, 1), dead: false, hp: 100, maxHP: 100, action: null, stunnedUntil: 0, frozenUntil: 0, lastHurt: 0, readyAt: 0, safeUntil: 0, energy: 100, facing: 0, weapon: 'wizardstaff', ...own }) as any;
  const men = [man(0, {}), ...more.map((own, i) => man(i + 1, own))], duel = { time: 5, arena: { a: 30, b: 30, obstacles: [] }, fighters: men, events: [] as { type: string }[], projectiles: [] as any[] };
  let shoots = false;
  const own = Spells.spells(duel, { dice: () => 1, shoots: () => shoots, fighterOf: (f: object) => f === men[0] ? 'wizard' : 'maul', foesOf: () => men.slice(1).filter(o => !o.dead) });
  return { duel, men, own, shooter: () => { shoots = true; } };
};

test('GIVEN a long spell WHEN somebody is near, shoots or he has not rested THEN he does not begin it, unless they are in ice', () => {
  const { duel, men: [he, rival], own, shooter } = make(), may = () => own.may(he, rival, 'storm', storm);
  assert.equal(may(), true);
  rival.x = Spells.CALM - .1;
  assert.equal(may(), false, 'too near');
  rival.frozenUntil = duel.time + 1.2;
  assert.equal(may(), true, 'in ice');
  assert.equal(own.may(he, rival, 'frost', frost), false, 'no ice on ice');
  Object.assign(rival, { x: 8, frozenUntil: 0 });
  shooter();
  assert.equal(may(), false, 'he would be shot');
  duel.time = frost.first - .1;
  assert.equal(own.may(he, rival, 'frost', frost), false, 'not at once');
  duel.time = 5;
  own.began(he, 'frost', frost);
  assert.equal(own.may(he, rival, 'frost', frost), false);
  duel.time += frost.rest;
  assert.equal(own.may(he, rival, 'frost', frost), true);
});

test('GIVEN he is calling the storm WHEN he is hit, dies or is done THEN it is broken off, forgotten or let go', () => {
  const cast = () => {
    const made = make(), { men: [he], duel, own } = made;
    he.action = { t: 0, windup: 2 };
    own.began(he, 'storm', storm);
    duel.time += .5;
    own.step(he, 1 / 60);
    assert.ok(he.action && !duel.events.length, 'he goes on');
    return { ...made, he };
  };
  const hit = cast();
  hit.he.lastHurt = hit.duel.time;
  hit.own.step(hit.he, 1 / 60);
  assert.deepEqual([hit.he.action, hit.duel.events.map(e => e.type)], [null, ['broken']]);
  assert.equal(hit.own.may(hit.he, hit.men[1], 'storm', storm), false);
  hit.duel.time += Spells.AGAIN;
  assert.equal(hit.own.may(hit.he, hit.men[1], 'storm', storm), true, 'sooner than after a whole one');

  const dead = cast();
  dead.he.dead = true;
  dead.own.step(dead.he, 1 / 60);
  assert.equal(dead.duel.events.length, 0);

  const done = cast();
  Object.assign(done.he, { lastHurt: done.duel.time });
  done.he.action.t = 2;
  done.own.step(done.he, 1 / 60);
  assert.ok(done.he.action && !done.duel.events.length);
});

test('GIVEN the storm is let go WHEN whoever it was meant for is dead THEN the next one is struck, or nobody', () => {
  const magicOf = () => 'storm', shot = { owner: 0, target: 1, weapon: 'wizard:storm', x: 0, y: 0, vx: 1, vy: 0 };
  const none = make([{ dead: true }]);
  none.duel.projectiles.push({ ...shot });
  Spells.kindle(none.duel, none.men[0], magicOf);
  assert.deepEqual([none.duel.projectiles.length, none.duel.events.length], [0, 0]);
  Spells.kindle(none.duel, none.men[0], magicOf);
  assert.equal(none.duel.events.length, 0, 'nothing was shot');

  const { men: [, victim], duel } = make([{ dead: true }]);
  Spells.freeze(duel, victim, 1);
  assert.deepEqual([victim.frozenUntil, duel.events.length], [0, 0], 'ice does not hold the dead');
});

test('GIVEN a man in ice WHEN a blow breaks it that staggers him too THEN he stays staggered', () => {
  const { men: [, victim], duel } = make();
  Spells.freeze(duel, victim, 1);
  victim.stunnedUntil = duel.time + 3;
  Spells.shatter(duel, victim);
  assert.deepEqual([victim.frozenUntil, victim.stunnedUntil], [duel.time, duel.time + 3]);
  const free = make();
  Spells.freeze(free.duel, free.men[1], 1);
  const openings = Openings.watch(free.duel, () => [free.men[0]]);
  openings.hear({ type: 'freeze', who: 1 });
  openings.press();
  assert.equal(openings.left(free.men[0], free.men[1]), 0, 'too far away to use it');
  Spells.shatter(free.duel, free.men[1]);
  assert.equal(free.men[1].stunnedUntil, free.duel.time);
});

// A canvas that writes down what is filled and stroked with what.
function canvas() {
  const marks: { name: string; fill: string; line: string }[] = [];
  const ctx: any = new Proxy({} as Record<string, any>, { get: (target, name: string) => name in target ? target[name] : () => {
    marks.push({ name, fill: target['fillStyle'], line: target['strokeStyle'] });
    return { addColorStop() {} };
  } });
  return { ctx, marks, count: (name: string) => marks.filter(mark => mark.name === name).length };
}

test('GIVEN fire, ice and storm WHEN they are drawn THEN each has its own light, the circle closes, the lightning dies away and the ice breaks', () => {
  const told: { what: string; cold?: boolean }[] = [], bits: any[] = [], tool = (what: string) => (...args: any[]) => { told.push({ what, cold: what === 'flash' ? args[4] : args.at(-1)?.cold }); };
  const magic = Magic.conjure({ spit: tool('spit'), puff: tool('puff'), chip: tool('chip'), flash: tool('flash'), particles: () => bits }), sx = (x: number) => x * 50, sy = (y: number, z = 0) => (y * .64 - z * .8) * 50;
  const man = (index: number, more: object = {}) => ({ index, x: index * 5, y: 0, dead: false, action: null, frozenUntil: 0, ...more }) as any, duel = { time: 1, fighters: [man(0), man(1)], projectiles: [] as any[] };
  const cold = () => told.splice(0).filter(({ what }) => what === 'flash').map(one => !!one.cold);
  assert.equal(magic.hear({ type: 'hit', who: 1 }, duel), false);
  assert.equal(magic.hear({ type: 'hit', who: 1, magic: 'storm' }, duel), true);
  for (const [e, colors] of [[{ magic: 'flame' }, [false]], [{ magic: 'frost' }, [true]], [{ type: 'broken' }, [true]], [{ type: 'blink', from: { x: 0, y: 0 }, to: { x: 4, y: 0 } }, [true, true]], [{ type: 'bolt', x: 5, y: 0 }, [true, true]]] as const) {
    assert.equal(magic.hear({ type: 'hit', who: 1, ...e }, duel), true);
    assert.deepEqual(cold(), colors, JSON.stringify(e));
  }
  const over = () => { const at = canvas(); magic.high(at.ctx, duel, sx, sy, 50); return at; }, under = () => { const at = canvas(); magic.low(at.ctx, sx, sy, 50); return at; };
  magic.step(duel, .01);
  assert.equal(over().marks.filter(mark => mark.name === 'stroke' && mark.line === '#fffef5').length, 11, 'a trunk and ten branches');
  magic.step(duel, .01);
  magic.step(duel, .5);
  assert.equal(over().count('stroke'), 0);

  duel.projectiles.push({ x: 1, y: 0, vx: 9, vy: 0, frost: {} }, { x: 1, y: 0, vx: 9, vy: 0, flame: {} });
  magic.step(duel, .01);
  assert.deepEqual(cold(), [true, false]);
  magic.step(duel, .01);
  assert.deepEqual(cold(), [], 'not in every picture');
  assert.ok(over().count('bezierCurveTo') > 9, 'fire and ice have curved trails');
  duel.projectiles.length = 0;

  duel.fighters[0].action = { magic: 'storm', t: 1, windup: 2, rival: 1 };
  for (let i = 0; i < 60; i++) magic.step(duel, 1 / 60);
  assert.ok(cold().some(Boolean), 'it flickers over his staff');
  assert.equal(under().count('arc'), 4);
  duel.fighters[0].action.t = 2;
  magic.step(duel, .01);
  assert.equal(under().count('arc'), 0);

  Object.assign(duel.fighters[1], { frozenUntil: 2, frozenAt: 1 });
  magic.step(duel, .01);
  const block = canvas();
  magic.ice(block.ctx, duel.fighters[1], .5, sx, sy, 50);
  assert.ok(block.count('fill') > 15 && block.count('bezierCurveTo') >= 2);
  duel.time = 2;
  magic.step(duel, .01);
  assert.ok(bits.length >= 20 && bits.every(({ look }) => look === 'chip'));
  bits.length = 0;
  magic.step(duel, .01);
  assert.equal(bits.length, 0, 'once');
  magic.clear();
  magic.high(canvas().ctx, undefined, sx, sy, 50);
});

test('GIVEN the page WHEN the wizard fights on it THEN ice, storm and what breaks it are seen, and every shot is put back as it was', async () => {
  const page = await open({ search: '?bout=wizard-flail&view=3d', gl: chip().gl }), { show } = page;
  await fetchedAll(page);
  const heard = show.arena.hear, seen = new Set<string>(), words = new Set<string>(), { sparks } = show.arena.stage, { ice } = sparks;
  show.arena.hear = (e: any, ...rest: unknown[]) => { seen.add(e.magic ?? e.type); heard(e, ...rest); };
  let blocks = 0, clean = true;
  sparks.ice = (...args: unknown[]) => { blocks++; ice(...args); };
  await page.play(60, () => {
    for (const { text } of page.scope.HadesDraw.state.floaters) words.add(text);
    // Once he has let one go, somebody hits him in the next.
    const [he] = show.duel.fighters;
    if (seen.has('bolt') && he.action?.magic === 'storm' && he.action.t < 1) he.lastHurt = show.duel.time + .001;
    for (const p of show.duel.projectiles) if (p.frost) clean &&= p.cast === undefined && p.weapon === 'wizard:frost';
  });
  for (const one of ['frost', 'storm', 'bolt', 'freeze', 'broken']) assert.ok(seen.has(one), `${one} of ${[...seen]}`);
  assert.ok(words.has('INTERRUPTED') && words.has('FROZEN'), [...words].join());
  assert.ok(blocks > 20 && clean, `${blocks}`);
});

test('GIVEN Isidor against Varro WHEN the new spells play THEN the golden ring expands and green light flows back to Isidor', async () => {
  const page = await open({ search: '?bout=wizard-sword&view=3d', gl: chip().gl }), { show } = page;
  await fetchedAll(page);
  const heard = show.arena.hear, seen = new Set<string>();
  show.arena.hear = (e: any, ...rest: unknown[]) => {
    if (e.type === 'heal') seen.add(e.name);
    if (e.magic) seen.add(e.magic);
    heard(e, ...rest);
  };
  const first = show.duel;
  await page.play(32, () => {
    if (show.duel !== first) return;
    for (const p of first.projectiles) if (p.siphon) {
      assert.equal(p.weapon, 'wizard:siphon');
      assert.equal(p.cast, undefined);
      assert.ok(p.homing > 0);
      seen.add('seeking');
    }
  });
  assert.ok(['sunburst', 'siphon', 'seeking', 'Soul Siphon'].every(name => seen.has(name)), [...seen].join());
  assert.equal(first.winner, 0);
});

test('GIVEN a Sunburst reaches a target WHEN hit-stop holds the picture THEN the ring is at the hit and fades after the wave', () => {
  const { duel, men: [he] } = make(), magic = Magic.conjure({ spit() {}, puff() {}, chip() {}, flash() {}, particles: () => [] });
  const radius = () => {
    const arcs: number[] = [], { ctx } = canvas();
    ctx.arc = (_x: number, _y: number, r: number) => arcs.push(r);
    magic.low(ctx, Number, Number, 1);
    return arcs[0];
  };
  magic.hear({ type: 'swing', shape: 'nova', who: he.index, reach: .2 }, duel);
  duel.time += .15;
  magic.step(duel, 0);
  assert.ok(Math.abs(radius()! - 2.05) < .001);
  duel.time += .17;
  magic.step(duel, .17);
  assert.equal(radius(), 3.85);
  duel.time += .35;
  magic.step(duel, .35);
  assert.equal(radius(), undefined);
});

test('GIVEN a crossbow and a wizard WHEN the showcase draws their shots THEN only the bolt goes to the ordinary projectile painter', async () => {
  const page = await open({ search: '?bout=wizard-crossbow&view=3d', gl: chip().gl }), { show } = page;
  await fetchedAll(page);
  const render = page.scope.HadesRender, draw = render.draw;
  let bolts = 0, spells = 0;
  render.draw = (picture: any, ...rest: unknown[]) => {
    for (const shot of picture.projectiles) {
      const actual = show.duel.projectiles.find((p: any) => p.id === shot.id);
      assert.equal(shot.weapon, 'heavycrossbow');
      assert.equal(shot.y, actual.y + .5);
      assert.match(actual.weapon, /^arbalest:(shoot|snap)$/);
      bolts++;
    }
    if (show.duel.projectiles.some((p: any) => p.siphon)) spells++;
    draw(picture, ...rest);
  };
  await page.play(6);
  assert.ok(bolts > 0 && spells > 0);
});
