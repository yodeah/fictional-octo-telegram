// The frames the renderer is held to. Each scenario is deterministic: its digest is the hash of every
// canvas call it makes, pinned in fixtures/render-traces.json from the renderer before it was split.
import { fuzz } from './render-fuzz.ts';
import { play, renderPage, type Duel, type Page, type PageOptions } from './render-harness.ts';

type Scenario = (page: Page) => void;

const SIZES: Record<string, PageOptions> = {
  desktop: { width: 1180, height: 620 },
  phone: { width: 390, height: 700, ratio: 3 },
  still: { width: 900, height: 500, ratio: 1, reducedMotion: true },
  'still phone': { width: 360, height: 640, reducedMotion: true }
};

/** Real bouts, then stirred ones, on every arena. */
const arenas = (seed: number): Scenario => page => {
  const f = fuzz(page, seed);
  for (const [i, map] of ['temple', 'forge', 'garden'].entries()) {
    page.render.reset();
    play(page, f.duel(map, 'champions'), 240);
    f.run(f.duel(map, 'champions'), 80);
    page.render.reset();
    f.run(f.duel(map, 'champions'), 40 + i, frame => ({ debug: frame % 9 === 0, fade: frame % 11 === 0 ? .4 : 0 }));
  }
};

/** Catacomb rooms: packs with traps and waves, then each boss. */
const rooms = (seed: number): Scenario => page => {
  const f = fuzz(page, seed);
  // Every fourth room, so the four sizes between them draw them all.
  const all = Object.getOwnPropertyNames(page.data.maps).filter(m => m.includes('-'));
  for (const map of all.filter((_, i) => i % 4 === (seed - 31) % 4)) {
    page.render.reset();
    const duel = f.duel(map, map.endsWith('-gate') ? 'boss' : 'pack', true);
    if (f.chance(.5)) duel.dress = { kind: f.pick(['fight', 'elite', 'font', 'hoard', 'boss']), seed: Math.floor(f.r() * 1e9) };
    play(page, duel, 90, frame => ({ bare: frame % 7 === 0 }));
    f.run(duel, 25);
  }
};

const bosses = (seed: number): Scenario => page => {
  const f = fuzz(page, seed);
  for (let i = 0; i < 6; i++) {
    const map = f.pick(['temple-gate', 'forge-gate', 'garden-gate']);
    page.render.reset();
    const duel = f.duel(map, 'boss', i % 2 === 0);
    for (let frame = 0; frame <= 40; frame++) {
      page.render.draw(duel, 1 / 20, { intro: frame / 40 });
      duel.time += .05;
    }
    play(page, duel, 150);
    f.run(duel, 120, () => ({}), 6);
    for (const fighter of duel.fighters.slice(1)) {
      fighter.dead = true;
      page.render.onEvent({ type: 'death', who: fighter.index, by: 0, dirX: 1, dirY: 0, style: 'melee' }, duel);
    }
    duel.winner = 0;
    for (let frame = 0; frame < 60; frame++) page.render.draw(duel, 1 / 15);
  }
};

/** Walking in, the doors and the stair, posed lineups, the preview's sprites and the unseen camera. */
const views = (seed: number): Scenario => page => {
  const f = fuzz(page, seed);
  for (const map of ['temple-open', 'forge-hall', 'garden-ring', 'temple', 'forge']) {
    page.render.reset();
    const duel = f.duel(map, map.includes('-') ? 'pack' : 'champions');
    for (let frame = 0; frame < 20; frame++) page.render.draw(duel, 1 / 30, { walk: { dx: -6 + frame * .3, stride: frame * .2, speed: 3 } });
    for (const count of [0, 1, 2, 3]) {
      const kinds = ['fight', 'elite', 'font', 'hoard', 'boss'].sort(() => f.r() - .5).slice(0, count);
      for (let frame = 0; frame < 8; frame++) {
        page.render.draw(duel, 1 / 30, { doors: { kinds, open: frame / 6, chosen: frame % 4, rest: frame < 4 || count === 2, boss: f.pick(['gate-hound', 'bellows-keeper', 'pale-warden']) } });
      }
    }
    for (const anim of ['idle', 'run', 'windup', 'active', 'recover', 'dead']) {
      page.render.draw(duel, 0, { pose: { anim, progress: .5, zoom: anim === 'idle' ? 1.4 : undefined, shapes: anim === 'run' ? [null, 'arc'] : undefined, shape: anim === 'active' ? 'spin' : undefined } });
    }
    page.render.draw(duel, 0, { pose: { anim: 'idle', progress: 0 }, rigs: ['new', 'original'], previewSprite: { index: 0, frame: page.scope.HadesSprites.get('preview') } });
    page.render.draw(duel, 0, { pose: { anim: 'idle', progress: 0 }, previewSprite: { index: 1 } });
    f.run(duel, 10, frame => ({ fighterSprite: () => frame % 2 ? page.scope.HadesSprites.get('own', frame) : null, rigs: ['new'] }));
    f.run(duel, 30, () => ({ unseen: true }));
    for (const to of [{ x: 6, y: 3 }, { x: -7, y: -2 }, { x: 0, y: 0 }]) {
      page.trace.add(JSON.stringify([page.render.places(2), page.render.route({ x: 0, y: 5 }, to), page.render.screen(to.x, to.y, 1), page.render.screen(to.x, to.y), page.render.camera]));
    }
  }
};

/** A canvas with no size yet, then a size, a resize, a new device and a bout on another map. */
const handoff = (seed: number): Scenario => page => {
  const f = fuzz(page, seed);
  const duel = f.duel('temple', 'champions');
  page.resize(0, 0);
  page.fire();
  // Blood before the canvas has ever had a size: there is no layer to take it yet.
  for (const type of ['death', 'hit', 'dot']) {
    page.render.onEvent({ ...f.event(duel, type), type, who: 1, by: 0, style: 'melee', damage: 12, kind: 'bleed' }, duel);
  }
  play(page, duel, 3);
  for (const [width, height] of [[1280, 640], [1280, 600], [640, 1100], [640, 1000], [1280, 640], [0, 400], [800, 400]]) {
    page.resize(width!, height!);
    page.fire();
    f.run(duel, 3);
    page.resize(width! && width! + 4, height!);
    f.run(duel, 3);
  }
  const room = f.duel('forge-pit' in page.data.maps ? 'forge-pit' : 'forge-gate', 'boss', true);
  f.run(room, 10);
  page.render.reset();
  f.run(duel, 3);
  duel.map = 'nowhere';
  f.run(duel, 3);
};

/** The name panels lying over the arena, as the pages lay them out: bars have to make way. */
const panels = (seed: number): Scenario => page => {
  const f = fuzz(page, seed);
  const box = (left: number, top: number, right: number, bottom: number) => ({ getBoundingClientRect: () => ({ left, top, right, bottom }) });
  let cards: object[] = [];
  Object.assign(page.canvas, { closest: () => ({ querySelectorAll: () => cards }), getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  for (let round = 0; round < 40; round++) {
    const width = page.canvas.clientWidth, height = page.canvas.clientHeight;
    const low = height * f.num(.15, .8), wide = width * f.num(.1, .55);
    cards = round % 9 === 8 ? [] : [box(0, 0, wide, low), box(width - wide, 0, width, low * f.num(.4, 1.2))];
    page.render.reset();
    const duel = f.duel(f.pick(['temple', 'forge', 'garden']), 'champions');
    play(page, duel, 20);
    for (const fighter of duel.fighters) Object.assign(fighter, { x: f.num(-9, 9), y: f.num(-6, 1) });
    for (let frame = 0; frame < 10; frame++) page.render.draw(duel, 1 / 30);
    f.run(duel, 10);
  }
  Object.assign(page.canvas, { closest: () => null });
  f.run(f.duel('temple', 'champions'), 3);
};

/** Single states the stirred bouts seldom land on. */
const edges = (seed: number): Scenario => page => {
  const f = fuzz(page, seed);
  const { render, data } = page;
  const draw = (duel: Duel, options = {}, times = 1) => { for (let i = 0; i < times; i++) render.draw(duel, 1 / 10, options); };
  const event = (duel: Duel, type: string, more: object) => render.onEvent({ ...f.event(duel, type), type, ...more }, duel);

  // A pack: heals, a reap from where the reaper stands, ember feet, a creature in front and one that bleeds.
  render.reset();
  const pack = f.duel('temple-open', 'pack');
  const [hero, first] = pack.fighters;
  Object.assign(hero!, { x: 0, y: 0 });
  Object.assign(first!, { x: .2, y: .6, size: undefined });
  first!.hp -= 5;
  draw(pack, {}, 3);
  event(pack, 'trapHit', { who: 0, trap: 7 });
  event(pack, 'heal', { who: 0, amount: 4, name: undefined });
  event(pack, 'signature', { who: 0, target: 1, kind: 'reap', name: 'Reap', fromX: hero!.x, fromY: hero!.y });
  event(pack, 'signature', { who: 0, target: 1, kind: 'arc', name: 'Chain', fromX: first!.x, fromY: first!.y });
  Object.assign(hero!, { blessings: { ember: { color: '#f80' } }, emberUntil: 99 });
  draw(pack, {}, 12);
  first!.dead = true;
  event(pack, 'death', { who: 1, by: 0, style: 'melee' });
  draw(pack, {}, 12);
  event(pack, 'trap', { trap: 7, state: 'striking' });
  draw(pack);

  // Two champions in a pack: the other one wears a label in the second team's color.
  render.reset();
  const rivals = page.sim.createBattle([{ entry: 'murmillo', team: 0, name: 'A' }, { entry: 'duelist', team: 1, name: 'B' }, { entry: 'ash-hound', team: 1, name: 'C' }], seed, 'temple');
  rivals.fighters[2]!.hp -= 5;
  draw(rivals, {}, 3);

  // Seventy thrusts, more than the renderer remembers, and each shield held with each kind of weapon.
  render.reset();
  const duel = f.duel('garden', 'champions');
  const [a] = duel.fighters;
  for (let id = 0; id < 70; id++) {
    a!.action = { id: 1000 + id, kind: 'attack', shape: 'thrust', weapon: 'spear', windup: .1, active: .1, recover: .2, t: .15, reach: 2.6 };
    a!.weapon = 'spear';
    draw(duel);
  }
  a!.action = null;
  for (const shield of ['codex', 'scutum']) for (const weapon of ['staff', 'sword', 'bow']) {
    Object.assign(a!, { weapon, shieldHits: 1 });
    a!.kit = { ...a!.kit, shield };
    draw(duel);
  }

  // Bosses: phases that have and haven't happened, none at all, and a name too long for a phone.
  for (const [map, boss] of [['forge-gate', 'bellows-keeper'], ['garden-gate', 'pale-warden'], ['temple-gate', 'gate-hound']]) {
    render.reset();
    const room = page.sim.createBattle([{ entry: 'murmillo', team: 0, name: 'Hero' }, { entry: boss, team: 1, name: 'The Unbroken Warden Of Every Gate Below' }], seed, map);
    const big = room.fighters[1]!;
    draw(room, {}, 2);
    draw(room, { intro: .5 }, 2);
    big.kit = { ...big.kit, title: undefined, phases: [{ below: .5, name: 'Stoked' }] };
    big.phased = new Set([0]);
    draw(room, {}, 2);
    draw(room, { intro: .5 }, 2);
    big.kit = { ...big.kit, phases: undefined };
    draw(room, {}, 2);
  }

  // Doors seen through: someone stands just behind one.
  render.reset();
  const room = f.duel('temple-open', 'pack');
  const spot = render.places(1).doors[0] ?? { x: 0, y: -5 };
  Object.assign(room.fighters[0]!, { x: spot.x + .2, y: spot.y - 1 });
  draw(room, { doors: { kinds: ['fight'], open: 1, chosen: 0, rest: false } }, 3);

  // A room without door spots, in a setting nobody has painted, with a balustrade walled the other way.
  render.reset();
  data.maps.temple.doorSpots = undefined;
  const bare = f.duel('temple', 'champions');
  draw(bare, {}, 3);
  page.trace.add(JSON.stringify(render.places(2)));
  // Once the floor is down, a setting with no look of its own wears the temple's.
  data.maps.temple.theme = 'nowhere';
  draw(bare, {}, 3);
  data.maps.temple.theme = undefined;
  draw(bare, {}, 3);
  data.maps.garden.obstacles = data.maps.garden.obstacles.map((o: any) => o.kind === 'balustrade' ? { ...o, x: o.x2, y: o.y2, x2: o.x, y2: o.y } : o);
  data.maps.garden.obstacles.push({ kind: 'balustrade', x: 3, y: 2, x2: 1, y2: 0, r: .3, low: true });
  render.reset();
  draw(f.duel('garden', 'champions'), {}, 3);
};

export const SCENARIOS: { name: string; options: PageOptions; run: Scenario }[] = [
  ...Object.entries(SIZES).flatMap(([size, options], i) => [
    { name: `arenas ${size}`, options, run: arenas(11 + i) },
    { name: `rooms ${size}`, options, run: rooms(31 + i) },
    { name: `bosses ${size}`, options, run: bosses(51 + i) },
    { name: `views ${size}`, options, run: views(71 + i) }
  ]),
  { name: 'canvas handoff', options: { width: 0, height: 0 }, run: handoff(91) },
  { name: 'name panels desktop', options: SIZES['desktop']!, run: panels(101) },
  { name: 'name panels phone', options: SIZES['phone']!, run: panels(103) },
  { name: 'edges', options: { width: 360, height: 640, ratio: 0 }, run: edges(107) }
];

export function digest(scenario: (typeof SCENARIOS)[number], scripts?: string[]) {
  const page = renderPage({ ...scenario.options, ...(scripts ? { scripts } : {}) });
  scenario.run(page);
  return { digest: page.trace.digest(), ops: page.trace.ops };
}
export type { Duel };
