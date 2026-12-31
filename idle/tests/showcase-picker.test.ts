// The team picker of the showcase: who stands where, how a fighter is dragged or tapped into a team, and what the page
// does with the teams. The places and cards lie 100 pixels apart (showcase-harness.ts): red from 0, blue from 600, cards at y 300.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browser, fetchedAll, open, plain, settle } from './showcase-harness.ts';

type Page = ReturnType<typeof browser>;
const CASSIUS = 8, DRUSUS = 9, BRUTUS = 3, VARRO = 4, ASTRID = 6, KALYPSO = 5, CORVIN = 7, ISIDOR = 10;
// Where each stands on the sheet of faces, as the page writes it.
const across = (i: number, team = 0) => `${i * 100 / 8}% ${team * 100}%`;
const choosing = (options = {}) => { const at = browser({ choose: true, ...options }); at.run('showcase'); return at; };
const slot = (at: Page, team: 'red' | 'blue', i = 0) => at.ids[team]!.children[i]!;
const card = (at: Page, i: number) => at.ids['pool']!.children[i]!;
const press = (at: Page, id: string) => at.ids[id]!.click();
const seen = (at: Page) => (['red', 'blue'] as const).map(team => at.ids[team]!.children.filter(node => !node.hidden).map(node => node.children[1]!.textContent));
const middle = ({ box }: { box: { left: number; top: number } }) => ({ clientX: box.left + 45, clientY: box.top + 45 });
const HALFWAY = { clientX: 200, clientY: 200 }, FREE = 'Drop here';

/** One finger, from the middle of `node` by way of the empty floor to a spot, where it is lifted. */
function drag(node: ReturnType<typeof card>, to: { clientX: number; clientY: number }, end = 'pointerup') {
  node.fire('pointerdown', middle(node));
  node.fire('pointermove', HALFWAY);
  node.fire('pointermove', to);
  node.fire(end, to);
}

test('GIVEN two empty teams WHEN fighters are put, swapped, moved and taken out THEN the teams grow and close up, and nobody ever stands twice in one', () => {
  const chosen = browser().scope.HadesShowcasePicker.teams(), sides = () => plain(chosen.sides);
  assert.ok(chosen.put('axe', [0, 0]) && chosen.put('flail', [0, 1]) && !chosen.ready);
  assert.ok(chosen.put('axe', [0, 1]), 'in his own team he changes places');
  assert.deepEqual(sides(), [['flail', 'axe'], []]);
  assert.ok(chosen.put('axe', [1, 0]) && chosen.ready, 'but he may meet his own like, and two against one is a bout');
  assert.equal(chosen.put('axe', [1, 1], [0, 1]), false);
  assert.ok(chosen.put('sword', [1, 1]));
  assert.ok(chosen.put('flail', [1, 1], [0, 0]));
  assert.deepEqual(sides(), [['sword', 'axe'], ['axe', 'flail']], 'whoever stood there goes where he came from');
  assert.equal(chosen.put('flail', [0, 0], [1, 1]) && chosen.put('axe', [0, 0], [1, 0]), false);
  assert.ok(chosen.put('flail', [1, 2], [0, 0]));
  assert.deepEqual([sides(), chosen.at([1, 2]), chosen.at([0, 1])], [[['axe'], ['axe', 'sword', 'flail']], 'flail', undefined], 'on a free place he leaves none behind');
  assert.deepEqual([plain(chosen.freeFor('hammer')), plain(chosen.freeFor('hammer', 1)), chosen.freeFor('axe') ?? null, plain(chosen.freeFor('flail'))], [[0, 1], [1, 3], null, [0, 1]], 'the smaller team first, unless one is named');
  assert.ok(chosen.put('hammer', [1, 3]) && !chosen.full);
  assert.equal(chosen.freeFor('knight', 1), undefined, 'four are enough');
  chosen.take([1, 0]);
  assert.deepEqual(sides(), [['axe'], ['sword', 'flail', 'hammer']]);
});

test('GIVEN the plain page WHEN it opens THEN it asks for the fighters, fetches none of them and cannot start yet', async () => {
  const at = choosing(), { picker, page, back, fight, hint } = at.ids as Record<string, any>;
  await fetchedAll({ show: { busy: false } });
  assert.deepEqual([picker.hidden, page.inert, back.hidden, fight.disabled, hint.textContent], [false, true, true, true, 'Drag a fighter into a team, or tap one.']);
  assert.ok(at.fetched.length && at.fetched.every(name => name.startsWith('arena/')), 'only the arena is on its way');
  assert.deepEqual(at.ids['pool']!.children.map(one => one.children[1]!.textContent), ['Skeleton', 'Goblin', 'Lesser demon', 'Brutus', 'Varro', 'Kalypso', 'Astrid', 'Corvin', 'Cassius', 'Drusus', 'Isidor', 'Azramel']);
  assert.deepEqual([KALYPSO, ISIDOR].map(i => card(at, i).children[0]!.style['backgroundPosition']), [across(5), '87.5% 0%']);
  assert.deepEqual(seen(at), [[FREE], [FREE]]);
  assert.equal(slot(at, 'blue').attributes.get('aria-label'), 'Add a fighter to the blue team');
});

test('GIVEN a fighter under a finger WHEN it is dragged into a team THEN he follows it in the color of that team, stands there, and a small plus waits beside him', () => {
  const at = choosing(), { ghost, picker, hint, blue } = at.ids as Record<string, any>, astrid = card(at, ASTRID), place = slot(at, 'blue');
  astrid.fire('pointerdown', middle(astrid));
  astrid.fire('pointermove', HALFWAY);
  assert.deepEqual([ghost.hidden, ghost.style.backgroundPosition, ghost.style.transform, picker.dataset.dragging, astrid.dataset['held']], [false, across(4), 'translate(200px, 200px)', 'true', 'true']);
  astrid.fire('pointermove', { clientX: 580, clientY: 80 });
  assert.deepEqual([ghost.style.backgroundPosition, place.dataset['over'], slot(at, 'red').dataset['over']], [across(4, 1), 'true', 'false'], 'a near miss will do');
  astrid.fire('pointermove', { ...HALFWAY, pointerId: 2 });
  astrid.fire('pointerup', { ...HALFWAY, pointerId: 2 });
  assert.equal(ghost.hidden, false, 'a second finger changes nothing');
  astrid.fire('pointerup', { clientX: 580, clientY: 80 });
  astrid.click();
  assert.deepEqual([seen(at), ghost.hidden, picker.dataset.dragging, astrid.dataset['held'], place.dataset['over'], astrid.dataset['blue'], astrid.dataset['red']],
    [[[FREE], ['Astrid', '+']], true, 'false', 'false', 'false', 'true', 'false'], 'and the click that ends it is no tap');
  assert.deepEqual([place.dataset['landed'], place.dataset['free'], slot(at, 'blue', 1).dataset['free'], slot(at, 'red').dataset['free'], blue.dataset.count], ['odd', '', 'plus', 'first', 1]);

  drag(card(at, DRUSUS), HALFWAY);
  drag(card(at, DRUSUS), middle(slot(at, 'red')), 'pointercancel');
  card(at, DRUSUS).fire('pointerdown', { ...middle(card(at, DRUSUS)), button: 2 });
  slot(at, 'red').fire('pointerdown', middle(slot(at, 'red')));
  slot(at, 'red').fire('pointermove', middle(place));
  assert.deepEqual([seen(at), ghost.hidden], [[[FREE], ['Astrid', '+']], true], 'let go beside the teams, broken off, or with nobody there, nothing happens');

  drag(card(at, DRUSUS), middle(slot(at, 'blue', 1)));
  drag(card(at, BRUTUS), { clientX: 700, clientY: 150 });
  assert.deepEqual(seen(at)[1], ['Astrid', 'Drusus', 'Brutus', '+'], 'on the plus or anywhere else in the team he joins them');
  drag(card(at, VARRO), middle(slot(at, 'blue', 3)));
  drag(card(at, CASSIUS), { clientX: 700, clientY: 150 });
  assert.deepEqual(seen(at)[1], ['Astrid', 'Drusus', 'Brutus', 'Varro'], 'four fill it');

  drag(astrid, middle(slot(at, 'red')));
  assert.deepEqual(seen(at), [['Astrid', '+'], ['Sigrun', 'Drusus', 'Brutus', 'Varro']], 'her own like has another name');
  drag(slot(at, 'red'), middle(slot(at, 'blue', 1)));
  assert.deepEqual([seen(at)[0], hint.textContent], [['Astrid', '+'], "Astrid can't stand twice in one team."]);
  assert.ok(hint.dataset.shake);
  place.fire('pointerdown', middle(place));
  place.fire('pointermove', HALFWAY);
  assert.equal(ghost.style.backgroundPosition, across(4, 1), 'out of a team the color stays');
  place.fire('pointerup', HALFWAY);
  assert.deepEqual(seen(at), [['Astrid', '+'], ['Drusus', 'Brutus', 'Varro', '+']], 'dragged out of the team, she is out of it and the others close up');
  drag(slot(at, 'blue', 2), middle(slot(at, 'red', 1)));
  assert.deepEqual(seen(at), [['Astrid', 'Varro', '+'], ['Drusus', 'Brutus', '+']], 'from team to team');
  drag(slot(at, 'red'), HALFWAY, 'pointercancel');
  assert.deepEqual(seen(at)[0], ['Astrid', 'Varro', '+']);
});

test('GIVEN no wish to drag WHEN cards, the plus and places are tapped or keys pressed THEN fighters come and go, by turns or into the team of the plus', () => {
  const at = choosing(), { fight, hint, picker, surprise } = at.ids as Record<string, any>;
  const tap = (node: ReturnType<typeof card>) => {
    node.fire('pointerdown', middle(node));
    node.fire('pointermove', { clientX: middle(node).clientX + 3, clientY: middle(node).clientY });
    node.fire('pointerup', middle(node));
    node.click();
  };
  assert.equal(surprise.textContent, 'Surprise 2 v 2');
  tap(card(at, VARRO));
  assert.deepEqual([hint.textContent, fight.disabled, surprise.textContent], ['The blue team still needs a fighter.', true, 'Surprise 1 v 1']);
  drag(card(at, CASSIUS), HALFWAY);
  card(at, CASSIUS).fire('click', { detail: 0 });
  assert.deepEqual([seen(at), fight.disabled, picker.dataset.ready, hint.textContent], [[['Varro', '+'], ['Cassius', '+']], false, 'true', '1 against 1. Fight, or add more with +']);

  // One against three: the plus of the blue team, then two more.
  drag(card(at, DRUSUS), HALFWAY);
  tap(slot(at, 'blue', 1));
  assert.deepEqual([hint.textContent, slot(at, 'blue', 1).dataset['aimed'], slot(at, 'red', 1).dataset['aimed']], ['Tap who joins the blue team.', 'true', 'false'], 'also right after a drag');
  tap(card(at, DRUSUS));
  tap(card(at, DRUSUS));
  assert.equal(hint.textContent, 'Drusus is already in that team.');
  tap(card(at, BRUTUS));
  assert.deepEqual([seen(at), surprise.textContent, slot(at, 'blue', 3).dataset['aimed']], [[['Varro', '+'], ['Cassius', 'Drusus', 'Brutus', '+']], 'Surprise 1 v 3', 'true']);
  tap(slot(at, 'blue', 3));
  assert.equal(hint.textContent, '1 against 3. Fight, or add more with +', 'tapped again, the plus lets go');
  tap(slot(at, 'blue', 3));
  tap(card(at, ISIDOR));
  tap(card(at, KALYPSO));
  assert.deepEqual(seen(at), [['Varro', 'Kalypso', '+'], ['Cassius', 'Drusus', 'Brutus', 'Isidor']], 'a full team wants nobody any more');
  tap(slot(at, 'blue', 3));
  tap(card(at, VARRO));
  tap(card(at, VARRO));
  assert.deepEqual([seen(at)[1], hint.textContent], [['Cassius', 'Drusus', 'Brutus', 'Crixus'], 'Varro is already in both teams.']);
  tap(slot(at, 'blue', 0));
  for (const i of [ASTRID, CORVIN, ISIDOR]) tap(card(at, i));
  assert.deepEqual([seen(at), hint.textContent], [[['Varro', 'Kalypso', 'Astrid', 'Corvin'], ['Drusus', 'Brutus', 'Crixus', 'Isidor']], '4 against 4. Let them fight!']);
  tap(card(at, CASSIUS));
  assert.equal(hint.textContent, 'Both teams are full. Drag onto a fighter to swap.');
  for (let i = 0; i < 4; i++) tap(slot(at, 'red'));
  assert.deepEqual([seen(at)[0], hint.textContent, fight.disabled], [[FREE], 'The red team still needs a fighter.', true]);
});

test('GIVEN one against three WHEN they are sent to fight THEN all four are there with a card each and the winners are named together', async () => {
  const at = choosing(), at$ = at.ids as Record<string, any>;
  card(at, VARRO).click();
  slot(at, 'blue').click();
  for (const i of [CASSIUS, DRUSUS, BRUTUS]) card(at, i).click();
  press(at, 'fight');
  const { HadesShowcase: show } = at.scope;
  await show.ready;
  assert.deepEqual(plain(show.duel.fighters.map((f: any) => `${f.team} ${f.name}`)), ['0 Varro', '1 Cassius', '1 Drusus', '1 Brutus']);
  assert.deepEqual(at$['cards'].children.map((one: any) => one.hidden), [false, false, false, false, true, true, true, true]);
  assert.equal(at.scope.document.title, 'Varro against Cassius, Drusus & Brutus · Ash & Obol');
  assert.equal(at$['about'].content, 'Over the lava of the underworld: sword & tall shield against heavy crossbow, flail & round shield and war hammer.');
  await fetchedAll({ show });
  for (let i = 0; i < 60 && show.duel.winner === null; i++) await at.play(2);
  assert.equal(at$['winner'].textContent, show.duel.winner ? 'Cassius, Drusus & Brutus' : 'Varro');

  press(at, 'teams');
  press(at, 'surprise');
  await show.ready;
  assert.deepEqual(plain(show.line.map((one: any) => one.team)), [0, 1, 1, 1], 'a surprise keeps the numbers');
});

test('GIVEN two chosen fighters WHEN they are sent to fight THEN only they are fetched, meet again and again, and others can be chosen after', async () => {
  const at = choosing({ width: 390 }), at$ = at.ids as Record<string, any>;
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
  assert.deepEqual([at$['picker'].hidden, at$['back'].hidden, seen(at)], [false, false, [['Kalypso', '+'], ['Cassius', '+']]]);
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
  const all = Object.fromEntries(['arbalest', 'axe', 'blades', 'flail', 'gladius', 'maul'].map(name => [name, ['red', 'blue']])), turns = roster(all, undefined, [1, 1]), met = new Set<string>();
  assert.equal(turns.pairings.length, 30);
  for (let i = 0; i < 15; i++) {
    const sides = plain(turns.next()) as string[][];
    if (!i) assert.deepEqual(sides, first);
    met.add(sides.flat().sort().join());
  }
  assert.equal(met.size, 15, 'every two meet once before any two meet again');
  const at = choosing();
  for (const i of [VARRO, ASTRID]) card(at, i).click();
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
