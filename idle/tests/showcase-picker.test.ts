// The team picker of the showcase: who stands where, how a fighter is dragged or tapped into a team, and what the page
// does with the teams. The places and cards lie 100 pixels apart (showcase-harness.ts): red from 0, blue from 300, cards at y 300.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browser, fetchedAll, open, plain, settle } from './showcase-harness.ts';

type Page = ReturnType<typeof browser>;
const CASSIUS = 0, DRUSUS = 1, BRUTUS = 2, VARRO = 3, ASTRID = 4, KALYPSO = 5, ISIDOR = 7;
// Where each stands on the sheet of faces, as the page writes it.
const across = (i: number, team = 0) => `${i * 100 / 7}% ${team * 100}%`;
const choosing = (options = {}) => { const at = browser({ choose: true, ...options }); at.run('showcase'); return at; };
const slot = (at: Page, team: 'red' | 'blue', i = 0) => at.ids[team]!.children[i]!;
const card = (at: Page, i: number) => at.ids['pool']!.children[i]!;
const press = (at: Page, id: string) => at.ids[id]!.click();
const seen = (at: Page) => (['red', 'blue'] as const).map(team => at.ids[team]!.children.filter(node => !node.hidden).map(node => node.disabled ? '' : node.children[1]!.textContent));
const middle = ({ box }: { box: { left: number; top: number } }) => ({ clientX: box.left + 45, clientY: box.top + 45 });
const HALFWAY = { clientX: 200, clientY: 200 };

/** One finger, from the middle of `node` by way of the empty floor to a spot, where it is lifted. */
function drag(node: ReturnType<typeof card>, to: { clientX: number; clientY: number }, end = 'pointerup') {
  node.fire('pointerdown', middle(node));
  node.fire('pointermove', HALFWAY);
  node.fire('pointermove', to);
  node.fire(end, to);
}

test('GIVEN two teams WHEN fighters are put, swapped and moved THEN nobody ever stands twice in one team', () => {
  const chosen = browser().scope.HadesShowcasePicker.teams(), sides = () => plain(chosen.sides);
  assert.ok(chosen.put('axe', [0, 0]) && chosen.put('flail', [0, 1]) && !chosen.full);
  assert.ok(chosen.put('axe', [0, 1]), 'in his own team he changes places');
  assert.deepEqual(sides(), [['flail', 'axe'], [null, null]]);
  assert.ok(chosen.put('axe', [1, 0]), 'but he may meet his own like');
  assert.equal(chosen.put('axe', [1, 1], [0, 1]), false);
  assert.ok(chosen.put('sword', [1, 1]) && chosen.full);
  assert.ok(chosen.put('flail', [1, 1], [0, 0]));
  assert.deepEqual(sides(), [['sword', 'axe'], ['axe', 'flail']], 'whoever stood there goes where he came from');
  assert.equal(chosen.put('flail', [0, 0], [1, 1]) && chosen.put('axe', [0, 0], [1, 0]), false);
  assert.equal(chosen.freeFor('hammer'), undefined);
  chosen.take([0, 1]);
  chosen.take([1, 0]);
  assert.deepEqual([plain(chosen.freeFor('flail')), plain(chosen.freeFor('sword'))], [[1, 0], [0, 1]], 'only in a team he is not in');
  chosen.resize(1);
  assert.deepEqual([sides(), chosen.size, chosen.at([0, 0])], [[['flail'], [null]], 1, 'flail']);
  chosen.resize(2);
  assert.deepEqual(sides(), [['flail', null], [null, null]]);
});

test('GIVEN the plain page WHEN it opens THEN it asks for the fighters, fetches none of them and cannot start yet', async () => {
  const at = choosing(), { picker, page, back, fight, hint } = at.ids as Record<string, any>;
  await fetchedAll({ show: { busy: false } });
  assert.deepEqual([picker.hidden, page.inert, back.hidden, fight.disabled, hint.textContent], [false, true, true, true, 'Drag a fighter into a team, or tap one.']);
  assert.ok(at.fetched.length && at.fetched.every(name => name.startsWith('arena/')), 'only the arena is on its way');
  assert.deepEqual(at.ids['pool']!.children.map(one => one.children[1]!.textContent), ['Cassius', 'Drusus', 'Brutus', 'Varro', 'Astrid', 'Kalypso', 'Corvin', 'Isidor']);
  assert.deepEqual([KALYPSO, ISIDOR].map(i => card(at, i).children[0]!.style['backgroundPosition']), [across(KALYPSO), '100% 0%']);
  assert.deepEqual(seen(at), [['', ''], ['', '']]);
  assert.equal(slot(at, 'blue').attributes.get('aria-label'), 'Free place in the blue team');
});

test('GIVEN a fighter under a finger WHEN it is dragged into a team THEN he follows it in the color of that team and stands there', () => {
  const at = choosing(), { ghost, picker, hint } = at.ids as Record<string, any>, astrid = card(at, ASTRID), place = slot(at, 'blue', 1);
  astrid.fire('pointerdown', middle(astrid));
  astrid.fire('pointermove', HALFWAY);
  assert.deepEqual([ghost.hidden, ghost.style.backgroundPosition, ghost.style.transform, picker.dataset.dragging, astrid.dataset['held']], [false, across(ASTRID), 'translate(200px, 200px)', 'true', 'true']);
  astrid.fire('pointermove', { clientX: 445, clientY: 110 });
  assert.deepEqual([ghost.style.backgroundPosition, place.dataset['over'], slot(at, 'blue').dataset['over']], [across(ASTRID, 1), 'true', 'false'], 'a near miss will do');
  astrid.fire('pointermove', { ...HALFWAY, pointerId: 2 });
  astrid.fire('pointerup', { ...HALFWAY, pointerId: 2 });
  assert.equal(ghost.hidden, false, 'a second finger changes nothing');
  astrid.fire('pointerup', { clientX: 445, clientY: 110 });
  astrid.click();
  assert.deepEqual([seen(at), ghost.hidden, picker.dataset.dragging, astrid.dataset['held'], place.dataset['over'], astrid.dataset['blue'], astrid.dataset['red']],
    [[['', ''], ['', 'Astrid']], true, 'false', 'false', 'false', 'true', 'false'], 'and the click that ends it is no tap');
  assert.equal(place.dataset['landed'], 'odd');

  drag(card(at, DRUSUS), HALFWAY);
  drag(card(at, DRUSUS), middle(slot(at, 'red')), 'pointercancel');
  card(at, DRUSUS).fire('pointerdown', { ...middle(card(at, DRUSUS)), button: 2 });
  slot(at, 'red').fire('pointerdown', middle(slot(at, 'red')));
  slot(at, 'red').fire('pointermove', middle(place));
  assert.deepEqual([seen(at), ghost.hidden], [[['', ''], ['', 'Astrid']], true], 'let go beside the teams, broken off, or with nobody there, nothing happens');

  drag(astrid, middle(slot(at, 'red')));
  assert.deepEqual(seen(at), [['Astrid', ''], ['', 'Sigrun']], 'her own like has another name');
  drag(slot(at, 'red'), middle(slot(at, 'blue')));
  assert.deepEqual([seen(at), hint.textContent], [[['Astrid', ''], ['', 'Sigrun']], "Astrid can't stand twice in one team."]);
  assert.ok(hint.dataset.shake);
  place.fire('pointerdown', middle(place));
  place.fire('pointermove', HALFWAY);
  assert.equal(ghost.style.backgroundPosition, across(ASTRID, 1), 'out of a team the color stays');
  place.fire('pointerup', HALFWAY);
  assert.deepEqual(seen(at), [['Astrid', ''], ['', '']], 'dragged out of the team, she is out of it');
  drag(slot(at, 'red'), HALFWAY, 'pointercancel');
  assert.deepEqual(seen(at), [['Astrid', ''], ['', '']]);
});

test('GIVEN no wish to drag WHEN cards and places are tapped or keys pressed THEN fighters come and go, first red, then blue', () => {
  const at = choosing(), { fight, hint, picker } = at.ids as Record<string, any>;
  const tap = (node: ReturnType<typeof card>) => {
    node.fire('pointerdown', middle(node));
    node.fire('pointermove', { clientX: middle(node).clientX + 3, clientY: middle(node).clientY });
    node.fire('pointerup', middle(node));
    node.click();
  };
  tap(card(at, VARRO));
  drag(card(at, CASSIUS), HALFWAY);
  card(at, CASSIUS).fire('click', { detail: 0 });
  tap(card(at, VARRO));
  assert.deepEqual([seen(at), fight.disabled], [[['Varro', 'Cassius'], ['Crixus', '']], true]);
  tap(card(at, VARRO));
  assert.equal(hint.textContent, 'Varro is already in that team.');
  tap(card(at, KALYPSO));
  assert.deepEqual([seen(at)[1], fight.disabled, picker.dataset.full, hint.textContent], [['Crixus', 'Kalypso'], false, 'true', 'Ready. Let them fight!']);
  tap(card(at, BRUTUS));
  assert.equal(hint.textContent, 'Both teams are full. Drag onto a fighter to swap.');
  tap(slot(at, 'red'));
  assert.deepEqual([seen(at), fight.disabled], [[['', 'Cassius'], ['Varro', 'Kalypso']], true]);
  press(at, 'size1');
  assert.deepEqual([seen(at), picker.dataset.size, at.ids['size1']!.attributes.get('aria-pressed'), at.ids['size2']!.attributes.get('aria-pressed')], [[[''], ['Varro']], 1, 'true', 'false']);
  drag(card(at, DRUSUS), { clientX: 105, clientY: 45 });
  assert.deepEqual(seen(at), [['Drusus'], ['Varro']], 'the hidden place takes nobody: the one beside it does');
});

test('GIVEN two chosen fighters WHEN they are sent to fight THEN only they are fetched, meet again and again, and others can be chosen after', async () => {
  const at = choosing({ width: 390 }), at$ = at.ids as Record<string, any>;
  press(at, 'size1');
  card(at, KALYPSO).click();
  card(at, CASSIUS).click();
  await fetchedAll({ show: { busy: false } });
  assert.ok(at.fetched.some(name => name.startsWith('blades/')), 'they come while they are still looked at');
  press(at, 'fight');
  const show = at.scope.HadesShowcase, fighters = () => plain(show.duel.fighters.map((f: any) => `${f.team} ${f.name}`));
  assert.deepEqual([at$['picker'].hidden, at$['page'].inert, at$['gate'].hidden, at$['teams'].disabled], [true, false, false, true]);
  await show.ready;
  assert.deepEqual([fighters(), at$['gate'].hidden, at$['teams'].disabled], [['0 Kalypso', '1 Cassius'], true, false]);
  await fetchedAll({ show });
  assert.deepEqual([...new Set(at.fetched.map(name => name.split('/')[0]))].sort(), ['arbalest', 'arena', 'blades', 'cast.json']);
  for (let i = 0; i < 60 && show.duel.winner === null; i++) await at.play(2);
  const first = show.duel;
  assert.match(at$['score'].textContent, /^(1 : 0|0 : 1)$/);
  await at.play(6);
  assert.ok(show.duel !== first);
  assert.deepEqual(fighters(), ['0 Kalypso', '1 Cassius']);

  const { time } = show.duel, rematch = show.duel;
  press(at, 'teams');
  assert.deepEqual([at$['picker'].hidden, at$['back'].hidden, seen(at)], [false, false, [['Kalypso'], ['Cassius']]]);
  await at.play(1);
  assert.equal(show.duel.time, time, 'the bout waits meanwhile');
  press(at, 'back');
  await at.play(1);
  assert.ok(show.duel === rematch && show.duel.time > time);

  press(at, 'teams');
  drag(card(at, ASTRID), middle(slot(at, 'red')));
  press(at, 'fight');
  await at.play(.2);
  assert.ok(show.duel === rematch, 'nothing moves while the new ones arm');
  await show.ready;
  assert.deepEqual([fighters(), at$['score'].textContent, plain(show.line.map((one: any) => one.name))], [['0 Astrid', '1 Cassius'], '0 : 0', ['Astrid', 'Cassius']]);
  const held = show.hall.held;
  await at.play(3);
  await fetchedAll({ show });
  assert.ok(show.hall.held >= held && at.fetched.filter(name => name === 'blades/index.json').length === 1, 'whoever has left is not fetched again');
});

test('GIVEN a surprise WHEN it is one against one THEN two new ones meet each time, and the first are a blade and a bow', async () => {
  const { roster } = browser().scope.HadesShowcaseLineup, first = [['blades'], ['crossbow']];
  const all = Object.fromEntries(['arbalest', 'axe', 'blades', 'flail', 'gladius', 'maul'].map(name => [name, ['red', 'blue']])), turns = roster(all, undefined, 1), met = new Set<string>();
  assert.equal(turns.pairings.length, 30);
  for (let i = 0; i < 15; i++) {
    const sides = plain(turns.next()) as string[][];
    if (!i) assert.deepEqual(sides, first);
    met.add(sides.flat().sort().join());
  }
  assert.equal(met.size, 15, 'every two meet once before any two meet again');
  const at = choosing();
  press(at, 'size1');
  press(at, 'surprise');
  const { HadesShowcase: show } = at.scope;
  await show.ready;
  assert.deepEqual(plain(show.duel.fighters.map((f: any) => f.name)), ['Kalypso', 'Cassius']);
  await fetchedAll({ show });
  assert.equal(show.coming.line.length, 2);
  press(at, 'teams');
  press(at, 'surprise');
  await show.ready;
  assert.ok(!plain(show.line.map((one: any) => one.man)).every((man: string) => first.flat().includes(man)), 'asked again, others come');
});

test('GIVEN a bad connection WHEN the chosen ones cannot be fetched THEN one can try again or choose others', async () => {
  const at = choosing({ broken: 'arena/' }), at$ = at.ids as Record<string, any>;
  await fetchedAll({ show: { busy: false } });
  press(at, 'size1');
  card(at, ASTRID).click();
  card(at, BRUTUS).click();
  at.on.broken = 'axe/';
  press(at, 'fight');
  const { HadesShowcase: show } = at.scope;
  await show.ready;
  assert.deepEqual([at$['retry'].hidden, at$['teams'].disabled, show.duel], [false, false, undefined]);
  press(at, 'teams');
  assert.equal(at$['back'].hidden, true, 'there is no bout to go back to');
  drag(card(at, VARRO), middle(slot(at, 'red')));
  press(at, 'fight');
  await show.ready;
  assert.deepEqual([at$['retry'].hidden, plain(show.duel.fighters.map((f: any) => f.name))], [true, ['Varro', 'Brutus']]);
});

test('GIVEN downloads for a bout that is over WHEN others are chosen meanwhile THEN neither the old ones nor their successors come back', async () => {
  const at = await open(), { show } = at;
  // The next line-up is still under way, and somebody asks for a new bout just before choosing.
  for (let i = 0; i < 4000 && !at.fetched.some(name => name.startsWith('axe/')); i++) await settle();
  at.scope.HadesShowcase.cast.forEach((clips: any) => clips.leave());
  press(at, 'again');
  press(at, 'teams');
  press(at, 'size1');
  card(at, DRUSUS).click();
  card(at, DRUSUS).click();
  press(at, 'fight');
  await show.ready;
  await fetchedAll(at);
  assert.deepEqual(plain(show.duel.fighters.map((f: any) => f.name)), ['Drusus', 'Cato']);
  assert.equal(show.coming, undefined);
  const { length } = at.fetched;
  await at.play(1);
  assert.equal(at.fetched.length, length);
});
