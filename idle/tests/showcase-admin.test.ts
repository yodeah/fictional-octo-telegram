// The showcase lab: which numbers can be changed (showcase-tune.js), how a fight takes them on, and the page that changes them
// (showcase-admin.js), on the shipped models and a graphics chip that draws nothing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { browser, chip, open, plain, settle } from './showcase-harness.ts';

/** A tab's storage, which may refuse. */
function store(first: string | null = null) {
  const kept = { value: first, full: false };
  return {
    kept,
    getItem: () => kept.value,
    setItem: (_: string, value: string) => { if (kept.full) throw new Error('full'); kept.value = value; },
    removeItem: () => { kept.value = null; }
  };
}

test('GIVEN the fighters as they are WHEN the lab asks what can be changed THEN each has health, speeds and the numbers of every move', () => {
  const { scope } = browser(), tune = scope.HadesShowcaseTune, { men } = scope.HadesShowcaseLineup;
  const keysOf = (group: string) => plain(tune.groups.get(group).map((field: { key: string }) => field.key));
  assert.deepEqual(keysOf('sword'), ['sword/alone', 'sword/hp', 'sword/pace', 'sword/tempo']);
  assert.deepEqual(keysOf('demon').slice(0, 4), [0, 1, 2, 3].map(i => `demon/against.${i}`));
  assert.deepEqual(keysOf('gladius/slash'), ['gladius/slash/damage', 'gladius/slash/stance']);
  assert.deepEqual(keysOf('blades/lunge'), ['blades/lunge/damage', 'blades/lunge/stance', 'blades/lunge/then.damage']);
  assert.ok(keysOf('wizard/frost').includes('wizard/frost/freezes') && keysOf('wizard/sunburst').includes('wizard/sunburst/around'));
  assert.deepEqual(['sword', 'skeleton', 'goblin', 'hammer'].map(tune.listOf), ['gladius', 'skeleton', 'skeleton', 'maul']);
  // Every usual number is one the lab accepts.
  for (const { key, usual, min, max } of tune.fields.values()) assert.ok(usual >= min && usual <= max, key);
  for (const man of Object.keys(men)) assert.ok(tune.groups.has(man), man);
});

test('GIVEN what a tab kept WHEN it is read or written THEN only numbers there are, within bounds and not the usual ones, get through', () => {
  const { scope } = browser(), tune = scope.HadesShowcaseTune;
  const all = { 'sword/pace': 5, 'sword/hp': 620, 'sword/alone': -1, 'gladius/slash/damage': 'much', 'nobody/hp': 9 };
  assert.deepEqual(plain(tune.read(() => store(JSON.stringify(all)))), { 'sword/pace': 5 });
  for (const bad of ['{', 'null', null]) assert.deepEqual(plain(tune.read(() => store(bad))), {});
  const refused = () => { throw new Error('private'); };
  assert.deepEqual(plain(tune.read(refused)), {});
  assert.equal(tune.write(refused, all), false);
  const tab = store();
  assert.equal(tune.write(() => tab, all), true);
  assert.equal(tab.kept.value, '{"sword/pace":5}');
  assert.equal(tune.write(() => tab, {}), true);
  assert.equal(tab.kept.value, null);
  tab.kept.full = true;
  assert.equal(tune.write(() => tab, { 'sword/pace': 5 }), false);
});

test('GIVEN a changed attack speed WHEN the game steps THEN that man’s blow runs on a faster clock and still lands once', () => {
  const { scope } = browser(), tune = scope.HadesShowcaseTune, stepped: number[] = [];
  const Sim = { step: (duel: any, dt: number) => { for (const f of duel.fighters) if (f.action) f.action.t += dt; stepped.push(dt); } };
  assert.equal(tune.apply({ 'sword/tempo': 3, 'axe/tempo': .5, 'sword/pace': 6, 'gladius/slash/damage': 99, 'blades/lunge/then.damage': 1 }, Sim), 5);
  assert.equal(scope.HadesShowcaseLineup.men.sword.pace, 6);
  assert.deepEqual([scope.HadesShowcaseAttacks.lists.gladius.slash.damage, scope.HadesShowcaseAttacks.lists.blades.lunge.then.damage], [99, 1]);
  const man = (name: string, t: number, more = {}) => ({ name, stunnedUntil: 0, frozenUntil: 0, dead: false, action: { t, windup: 1 }, ...more });
  const fighters = [man('Varro', 0), man('Crixus', .95), man('Astrid', 1.01), man('Astrid', .5), man('Varro', 1), man('Cato', 0),
    man('Varro', 0, { stunnedUntil: 9 }), man('Varro', 0, { frozenUntil: 9 }), man('Varro', 0, { dead: true }), { name: 'Varro', action: null }];
  Sim.step({ time: 1, fighters }, .1);
  const times = fighters.map(f => f.action && Math.round(f.action.t * 1000) / 1000);
  // Three times as fast; held just short of the touch, which the game then crosses; half as fast, never back over it.
  assert.deepEqual(times, [.3, 1.1, 1.1, .55, 1.3, .1, .1, .1, .1, null]);
  assert.deepEqual(stepped, [.1]);
});

test('GIVEN nothing to change WHEN it is applied THEN the game’s own step stays as it is', () => {
  const { scope } = browser(), tune = scope.HadesShowcaseTune, step = () => {}, Sim = { step };
  assert.equal(tune.apply({ 'sword/tempo': 1 }, Sim), 0);
  assert.equal(tune.apply({ 'sword/pace': 6 }), 1);
  assert.equal(Sim.step, step);
});

test('GIVEN numbers changed in the lab WHEN the showcase opens THEN its bout is fought with them and says so', async () => {
  const { show, ids, scope } = await open({ search: '?bout=sword-crossbow', tuned: { 'sword/alone': 1234, 'sword/pace': 6, 'gladius/slash/damage': 77 } });
  assert.equal(ids['tuned']!.hidden, false);
  const [varro] = show.duel.fighters;
  assert.deepEqual([varro.maxHP, show.line[0].pace], [1234, 6]);
  assert.equal(scope.HadesData.weapons['gladius:slash'].alt.damage, 77);
});

test('GIVEN a showcase nobody has tuned WHEN it opens THEN it says nothing of the lab', () => {
  assert.equal(browser().ids['tuned']!.hidden, true);
});

/** How many bolts Cassius looses in so many seconds of one and the same bout. */
async function bolts(tuned: Record<string, number> | undefined) {
  const { show, scope } = await open({ search: '?bout=crossbow-sword', drawn: false, tuned: { 'sword/alone': 100000, 'crossbow/alone': 100000, ...tuned } });
  const bout = scope.HadesShowcaseBout.start(show.line, show.cast, 5);
  let loosed = 0;
  for (let i = 0; i < 40 * 60; i++) bout.step((e: { type: string }) => { if (e.type === 'shoot') loosed++; });
  return loosed;
}

test('GIVEN the real engine WHEN a shooter’s attack speed is raised or lowered THEN he shoots more or less often and never stops', async () => {
  const [slow, usual, fast] = await Promise.all([bolts({ 'crossbow/tempo': .5 }), bolts(undefined), bolts({ 'crossbow/tempo': 3 })]);
  assert.ok(slow > 0 && slow < usual && usual < fast, `${slow} ${usual} ${fast}`);
});

/** Something on the lab page. */
function node() {
  const listeners: Record<string, (e: any) => void> = {}, drawn: string[] = [];
  const brush = new Proxy({} as Record<string, unknown>, { get: (held, key: string) => held[key] ?? ((...__: unknown[]) => { drawn.push(key); }), set: (held, key: string, value) => { held[key] = value; return true; } });
  return {
    innerHTML: '', textContent: '', value: '', href: '', hidden: false, disabled: false, width: 0, height: 0, clientWidth: 400, clientHeight: 600, captured: 0, drawn,
    addEventListener(type: string, listener: (e: any) => void) { listeners[type] = listener; },
    fire(type: string, e: object = {}) { listeners[type]!(e); },
    getContext: () => brush,
    setPointerCapture(id: number) { this.captured = id; }
  };
}

type Lab = { gl?: object | null; hash?: string; tab?: ReturnType<typeof store> | 'shut'; broken?: string };
async function lab({ gl = chip().gl, hash = '', tab = store(), broken = '' }: Lab = {}) {
  const at = browser({ gl, broken }), scope = at.scope, nodes = new Map<string, ReturnType<typeof node>>();
  const $ = (id: string) => nodes.get(id) ?? nodes.set(id, node()).get(id)!;
  $('zoom').value = '1';
  scope.document.getElementById = $;
  scope.location.hash = hash;
  const addresses: string[] = [];
  scope.history = { replaceState: (_: null, __: string, address: string) => { addresses.push(address); } };
  Object.defineProperty(scope, 'sessionStorage', { configurable: true, get() { if (tab === 'shut') throw new Error('private'); return tab; } });
  at.run('showcase-admin');
  const admin = scope.HadesShowcaseAdmin;
  await admin.ready;
  /** A number is typed into a box. */
  const type = (key: string, value: string) => {
    const box = { dataset: { key }, value, parentElement: { dataset: {} as Record<string, string> }, attributes: {} as Record<string, string>, setAttribute(name: string, to: string) { this.attributes[name] = to; } };
    $('stats').fire('input', { target: box });
    return box;
  };
  const click = (id: string, dataset: Record<string, string> = {}) => $(id).fire('click', { target: { dataset } });
  return { ...at, admin, $, type, click, tab, addresses };
}

test('GIVEN the lab just opened WHEN it has read the tab THEN it shows the asked for fighter, his numbers and the bout to watch', async () => {
  const at = await lab({ hash: '#wizard', tab: store('{"wizard/pace":5}') }), { $, admin } = at;
  assert.equal(admin.man, 'wizard');
  assert.equal($('name').textContent, 'Isidor · Staff & magic');
  assert.match($('fighters').innerHTML, /data-man="wizard" aria-pressed="true" data-changed="true">Isidor</);
  assert.match($('stats').innerHTML, /data-key="wizard\/pace" value="5"/);
  assert.match($('stats').innerHTML, /<legend>Frost<\/legend>.*Freezes for, s/);
  assert.match($('stats').innerHTML, /<h2>Moves<\/h2>/);
  assert.equal($('bout').href, './showcase.html?bout=wizard-sword&view=3d');
  assert.equal($('count').textContent, '1 number changed in this tab.');
  assert.equal($('status').textContent, 'Drag to turn him.');
  assert.deepEqual(at.addresses, ['#wizard']);
});

test('GIVEN a fighter with a shared list WHEN he is chosen THEN the lab says who else fights with it, and his foe can be picked', async () => {
  const at = await lab({ hash: '#nobody' }), { $, admin, click } = at;
  assert.equal(admin.man, 'sword');
  assert.equal($('foe').value, 'hammer');
  click('fighters');
  click('fighters', { man: 'goblin' });
  await settle();
  assert.equal(admin.man, 'goblin');
  assert.match($('stats').innerHTML, /shared with Skeleton and Lesser demon/);
  $('foe').value = 'axe';
  $('foe').fire('change');
  assert.equal($('bout').href, './showcase.html?bout=goblin-axe&view=3d');
  const astrid = await lab({ hash: '#axe' });
  assert.equal(astrid.$('foe').value, 'sword');
});

test('GIVEN a number box WHEN numbers are typed THEN good ones are kept for the tab, bad ones marked and the usual ones forgotten', async () => {
  const at = await lab({ hash: '#sword' }), { $, admin, type, tab } = at, kept = () => (tab as ReturnType<typeof store>).kept.value;
  assert.equal($('all').disabled, true);
  const box = type('gladius/slash/damage', '50');
  assert.deepEqual([box.attributes['aria-invalid'], box.parentElement.dataset['changed']], ['false', 'true']);
  type('sword/pace', '6');
  assert.equal(kept(), '{"gladius/slash/damage":50,"sword/pace":6}');
  assert.equal($('count').textContent, '2 numbers changed in this tab.');
  assert.equal($('unsaved').hidden, true);
  assert.equal(type('sword/pace', '99').attributes['aria-invalid'], 'true');
  assert.equal(admin.changes['sword/pace'], 6);
  type('sword/pace', '');
  type('gladius/slash/damage', '13');
  assert.equal(kept(), null);
  assert.equal($('count').textContent, 'Everything is as usual.');
});

test('GIVEN changes to two fighters WHEN one is reset and then all THEN first his numbers return and then everyone’s', async () => {
  const at = await lab({ hash: '#sword' }), { $, admin, type, click } = at;
  type('gladius/slash/damage', '50');
  type('axe/pace', '7');
  click('reset');
  assert.deepEqual(plain(admin.changes), { 'axe/pace': 7 });
  assert.match($('stats').innerHTML, /data-key="gladius\/slash\/damage" value="13"/);
  assert.equal($('reset').disabled, true);
  click('all');
  assert.deepEqual(plain(admin.changes), {});
  assert.equal($('all').disabled, true);
});

test('GIVEN a browser that keeps nothing WHEN a number is changed THEN the lab says that fights will not have it', async () => {
  const at = await lab({ tab: 'shut' });
  at.type('crossbow/pace', '6');
  assert.equal(at.$('unsaved').hidden, false);
});

test('GIVEN a fighter before the eye WHEN frames pass THEN he is drawn in 3D, plays his moves and stands again', async () => {
  const at = await lab({ hash: '#blades' }), { $, admin, click, type } = at, canvas = $('model');
  await at.play(.2);
  assert.deepEqual([canvas.width, canvas.height], [800, 1200]);
  assert.ok(canvas.drawn.includes('drawImage') && canvas.drawn.includes('ellipse'));
  type('blades/tempo', '2');
  click('stats', { play: 'lunge' });
  click('stats');
  assert.equal(admin.clip, 'lunge');
  await at.play(.2);
  assert.equal(admin.clip, 'lunge');
  await at.play(1.5);
  assert.equal(admin.clip, 'idle', 'and at twice the speed he stands again soon');
  click('run');
  await at.play(.2);
  assert.equal(admin.clip, 'run');
  click('stand');
  assert.equal(admin.clip, 'idle');
  // A move the model has not got leaves him standing.
  click('stats', { play: 'nothing' });
  await at.play(.2);
  // The size follows its slider, and a picture the chip cannot make is left out.
  $('zoom').value = '1.5';
  canvas.drawn.length = 0;
  at.lost['webglcontextlost']!({ preventDefault() {} });
  await at.play(.1);
  assert.ok(!canvas.drawn.includes('drawImage'));
});

test('GIVEN the model WHEN it is dragged or an arrow key is pressed THEN it turns', async () => {
  const at = await lab(), { $, admin } = at, canvas = $('model'), first = admin.turn;
  canvas.fire('pointermove', { pointerId: 1, clientX: 50 });
  canvas.fire('pointerdown', { pointerId: 1, clientX: 100 });
  canvas.fire('pointermove', { pointerId: 2, clientX: 300 });
  canvas.fire('pointermove', { pointerId: 1, clientX: 200 });
  assert.equal(admin.turn, first - 1.2);
  canvas.fire('pointerup');
  canvas.fire('pointermove', { pointerId: 1, clientX: 300 });
  assert.equal(admin.turn, first - 1.2);
  let stopped = 0;
  canvas.fire('keydown', { key: 'ArrowLeft', preventDefault: () => stopped++ });
  canvas.fire('keydown', { key: 'a', preventDefault: () => stopped++ });
  assert.equal(stopped, 1);
  assert.ok(Math.abs(admin.turn - (first - 1)) < 1e-9);
});

test('GIVEN a browser without 3D graphics or one whose chip fails WHEN the lab opens THEN it says so and still changes numbers', async () => {
  for (const gl of [null, chip({ links: false }).gl]) {
    const at = await lab({ gl });
    assert.match(at.$('status').textContent, /No 3D here/);
    at.type('crossbow/pace', '6');
    assert.equal(at.admin.changes['crossbow/pace'], 6);
  }
});

test('GIVEN a model that cannot be fetched or is overtaken WHEN fighters are chosen THEN only the last one asked for is told of', async () => {
  const at = await lab({ broken: 'models/axe' }), { $, admin } = at;
  await admin.pick('axe');
  assert.match($('status').textContent, /could not be loaded/);
  await at.play(.1);
  assert.ok(!$('model').drawn.includes('drawImage'));
  const overtaken = admin.pick('wizard'), last = admin.pick('demon');
  await Promise.all([overtaken, last]);
  assert.equal(admin.man, 'demon');
  const lost = admin.pick('axe');
  await Promise.all([lost, admin.pick('flail')]);
  assert.equal($('status').textContent, 'Drag to turn him.');
});

test('GIVEN a list with moves his model cannot make WHEN the model has come THEN the lab offers only those he can', async () => {
  const at = await lab({ hash: '#flail' }), offered = [...at.$('stats').innerHTML.matchAll(/data-play="(\w+)"/g)].map(found => found[1]!);
  assert.ok(offered.includes('strike') && !offered.includes('whirl'), offered.join());
  const model = await at.scope.HadesLiveModel.load('flail');
  assert.ok(offered.every(name => name in model.clips));
  // Without 3D there is no model to ask, so the whole list stays.
  assert.match((await lab({ hash: '#flail', gl: null })).$('stats').innerHTML, /data-play="whirl"/);
});

test('GIVEN the showcase’s scripts load in an order that works WHEN the lab loads its share of them THEN it keeps that order', () => {
  const scripts = (page: string) => [...readFileSync(new URL(`../public/${page}`, import.meta.url), 'utf8').matchAll(/<script src="\.\/engine\/([\w-]+)\.js"/g)].map(found => found[1]!);
  const lab = scripts('showcase-admin.html'), show = scripts('showcase.html');
  assert.equal(lab.pop(), 'showcase-admin');
  assert.deepEqual(lab, show.filter(name => lab.includes(name)));
});

test('GIVEN the attribute lab WHEN a fighter is tuned and reset THEN all ten fields are independent and the tab stores only valid changes', async () => {
  const { $, type, admin, click, scope, tab } = await lab({ hash: '#goblin' });
  const stats = Object.keys(scope.HadesShowcaseAttributes.fields);
  assert.equal(stats.length, 10);
  for (const stat of stats) assert.match($('stats').innerHTML, new RegExp(`data-key="goblin/attributes\\.${stat}" value="50" min="1" max="99"`));
  assert.equal(type('goblin/attributes.strength', '0').attributes['aria-invalid'], 'true');
  type('goblin/attributes.strength', '90');
  type('goblin/attributes.endurance', '80');
  click('fighters', { man: 'skeleton' });
  await settle();
  assert.match($('stats').innerHTML, /data-key="skeleton\/attributes\.strength" value="50"/);
  type('skeleton/attributes.strength', '10');
  click('reset');
  assert.deepEqual(plain(admin.changes), { 'goblin/attributes.strength': 90, 'goblin/attributes.endurance': 80 });
  assert.equal((tab as ReturnType<typeof store>).kept.value, JSON.stringify(admin.changes));
  click('all');
  assert.deepEqual(plain(admin.changes), {});
});

test('GIVEN the showcase WHEN teams are chosen or a bout is on THEN the lab can be opened, and leads back', () => {
  const page = (name: string) => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8'), show = page('showcase.html');
  const [deck, picker] = [show.match(/<div class="deck">[^]*?<\/div>/)![0], show.match(/<section id="picker"[^]*?<\/section>/)![0]];
  for (const part of [deck, picker]) assert.match(part, /<a class="lab" href="\.\/showcase-admin\.html">Showcase lab<\/a>/);
  assert.match(page('showcase-admin.html'), /<a href="\.\/showcase\.html[^"]*"[^>]*>Back to the showcase<\/a>/);
});
