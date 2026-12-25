// The doors on the fight map: the frame loop of a room at rest (doors grinding open, the walk to one),
// a real button over each door and the stair, and the strip that says what is behind the chosen one.

import { useEffect, useRef, useState } from 'react';
import { loadHades, type Duel, type Point, type Renderer } from '../../fight/arena.ts';
import {
  BOON_CHANCE, BOONS, CREATURES, DRY_STEP, DUNGEONS, FONT_HEAL, HEAL, boonValue, doorsFor,
  type CreatureId, type Door, type RoomKind, type Run, type Trait
} from '../../rules/catacombs.ts';
import { CreaturePortrait } from './bits.tsx';

export const roomTitle = (run: Run, kind: RoomKind) => kind === 'boss' ? `The ${CREATURES[DUNGEONS[run.dungeon].boss].name}`
  : { fight: 'Fight', elite: 'Elite', font: 'Font', hoard: 'Hoard' }[kind];
const traits: Record<Trait, string> = { burning: 'its blows set you burning', shielded: 'it opens with a ward', frenzied: 'it is 20% faster' };
const pct = (x: number) => Math.round(x * 100);
/** Seconds the grates take to rise. */
const OPENING = .6;
/** The slowest a champion walks to a door, and the longest the walk lasts. */
const WALK = 9, LONGEST = 1.2;

function gives(run: Run, door: Door): string {
  const heal = pct(HEAL + boonValue(run, 'mending'));
  switch (door.kind) {
    case 'fight': return `Heals ${heal}% after. ${Math.min(100, pct(BOON_CHANCE + DRY_STEP * run.dry))}% chance of a boon.`;
    case 'elite': return `Heals ${heal}% after. Always a boon, with better odds of a rare one.`;
    case 'font': return `No fight. Heals ${pct(FONT_HEAL)}% of your life.`;
    case 'hoard': return `One hard wave. Heals ${heal}% after. ${run.practice ? 'Its double obols are only paid in Lanternfall.' : 'Pays double obols.'}`;
    case 'boss': return 'Beat it to clear the dungeon.';
  }
}

/** Each kind of creature behind a door once, with how many there are; an elite stands apart. */
function crowd(door: Door) {
  const counts = new Map<CreatureId, number>();
  for (const id of door.creatures) counts.set(id, (counts.get(id) ?? 0) + 1);
  if (door.elite) counts.set(door.elite.creature, counts.get(door.elite.creature)! - 1);
  return [
    ...(door.elite ? [{ id: door.elite.creature, elite: true, n: 1 }] : []),
    ...[...counts].filter(([, n]) => n > 0).map(([id, n]) => ({ id, elite: false, n }))
  ];
}

const named = (door: Door, c: ReturnType<typeof crowd>[number]) =>
  `${c.elite ? `${door.elite!.trait[0]!.toUpperCase()}${door.elite!.trait.slice(1)} ` : ''}${CREATURES[c.id].name}${c.n > 1 ? ` ×${c.n}` : ''}`;

export function Path({ run }: { run: Run }) {
  return (
    <ol className="run-path" aria-label={`${run.path.length} of ${run.length} rooms entered`}>
      {Array.from({ length: run.length }, (_, i) => {
        const kind = run.path[i] ?? (i === run.length - 1 ? 'boss' : undefined);
        return <li key={i} className={`${kind ? `at-${kind}` : ''} ${i < run.path.length ? 'done' : ''}`} title={kind ? roomTitle(run, kind) : 'Unknown'} />;
      })}
    </ol>
  );
}

/** The doors onward from the room you are in. They are settled before its fight ends. */
function doorsOnward(run: Run): Door[] {
  return run.phase === 'over' || run.room >= run.length ? [] : doorsFor({ ...run, phase: 'doors' });
}

interface Walk { path: Point[]; length: number; done: number; speed: number; then?: (() => void) | undefined }

function walkAlong(path: Point[], then?: () => void): Walk {
  const length = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y), 0);
  return { path, length, done: 0, speed: Math.max(then ? WALK : WALK / 2, length / LONGEST), then };
}

type Walker = Duel['fighters'][number] & Point & {
  vx: number; vy: number; gait: number; stride: number; facing: number;
  action: unknown; dash: unknown; leap: unknown; fearUntil: number; stunnedUntil: number; frozenUntil: number;
};

/** Moves the champion along their walk; true once they are there. */
function stepWalk(hero: Walker, walk: Walk, seconds: number): boolean {
  walk.done = Math.min(walk.length, walk.done + walk.speed * seconds);
  let left = walk.done, i = 1;
  const span = () => Math.hypot(walk.path[i]!.x - walk.path[i - 1]!.x, walk.path[i]!.y - walk.path[i - 1]!.y);
  while (i < walk.path.length - 1 && left > span()) left -= span(), i++;
  const a = walk.path[i - 1]!, b = walk.path[i]!, share = span() ? Math.min(1, left / span()) : 1;
  hero.x = a.x + (b.x - a.x) * share;
  hero.y = a.y + (b.y - a.y) * share;
  if (span()) hero.facing = Math.atan2(b.y - a.y, b.x - a.x);
  const there = walk.done >= walk.length;
  hero.vx = there ? 0 : Math.cos(hero.facing) * walk.speed;
  hero.vy = there ? 0 : Math.sin(hero.facing) * walk.speed;
  hero.gait = there ? 0 : 1;
  hero.stride = walk.done / 2.1 % 1;
  return there;
}

/** The champion stands easy: whatever the fight left them doing is over. */
function stand(duel: Duel) {
  Object.assign(duel.fighters[0]!, { vx: 0, vy: 0, gait: 0, action: null, dash: null, leap: null, fearUntil: 0, stunnedUntil: 0, frozenUntil: 0 });
  Object.assign(duel, { projectiles: [], warnings: [] });
}

interface Props {
  run: Run;
  /** The room was opened at rest (the first stair or a font), so the champion walks into it. */
  arrives: boolean;
  onEnter: (i: number) => void;
  onLeave: () => void;
}

/** still() goes to useBout(); buttons go over the arena and strip under it. */
export function useDoors({ run, arrives, onEnter, onLeave }: Props) {
  const doors = doorsOnward(run);
  const kinds = doors.map(d => d.kind);
  const stair = doors.length;
  const [chosen, setChosen] = useState<number | null>(null);
  /** The grates are up and nobody is on the way through, so the buttons work. */
  const [ready, setReady] = useState(false);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const now = useRef({ run, kinds, chosen });
  now.current = { run, kinds, chosen };
  const room = useRef<{ t: number; frames: number; openAt: number; walk: Walk | null; leaving: boolean; duel?: Duel; render?: Renderer }>(
    { t: 0, frames: 0, openAt: .15, walk: null, leaving: false });

  // Bake the creatures behind these doors while the player chooses, a few each frame.
  const behind = run.phase === 'fight' ? '' : [...new Set(doors.flatMap(d => [
    ...d.creatures.map(id => `${id}:`), ...(d.elite ? [`${d.elite.creature}:elite`] : [])
  ]))].join();
  useEffect(() => {
    let alive = true, frame = 0;
    loadHades().then(({ Sprites }) => {
      if (!alive || !behind) return;
      const work = Sprites.warm(behind.split(',').map(key => ({ monster: key.split(':')[0]!, elite: key.endsWith(':elite') })));
      const tick = () => { if (work(6)) frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    }).catch(() => {});
    return () => { alive = false; cancelAnimationFrame(frame); };
  }, [behind]);

  function still(duel: Duel, seconds: number, render: Renderer): object | null {
    const { run, kinds, chosen } = now.current;
    if (run.phase === 'fight') return null;
    const r = room.current, hero = duel.fighters[0] as Walker;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const way = { kinds, boss: DUNGEONS[run.dungeon].boss, open: 0, chosen, rest: true };
    if (!r.duel) stand(duel);
    r.duel = duel;
    r.render = render;
    if (run.phase !== 'doors') return { doors: way, bare: true };
    r.frames++;
    // The renderer only knows this room once it has drawn it.
    if (arrives && r.frames === 1) return { doors: way, bare: true, fade: reduced ? 0 : 1 };
    if (arrives && r.frames === 2) {
      // Down the stair to the middle of the landing, or in from the side to the font's basin.
      const font = run.door?.kind === 'font';
      const to = font ? { x: -2.4, y: -1.8 } : { x: 0, y: 1 };
      const from = font ? { x: hero.x, y: hero.y } : render.places(kinds.length).stair;
      if (reduced) Object.assign(hero, to, { facing: -Math.PI / 2 });
      else {
        Object.assign(hero, from);
        r.walk = walkAlong(render.route(from, to));
        r.openAt = r.walk.length / r.walk.speed;
      }
    }
    r.t += seconds;
    duel.time += seconds;
    let fade = arrives && !reduced ? Math.max(0, 1 - r.t * 3) : 0;
    if (r.walk) {
      const walk = r.walk, there = stepWalk(hero, walk, seconds);
      if (r.leaving) fade = Math.max(0, 1 - (walk.length - walk.done) / (walk.speed * .3));
      if (there) {
        r.walk = null;
        if (walk.then) {
          walk.then();
          return { doors: { ...way, open: 1 }, bare: true, fade: 1 };
        }
        hero.facing = -Math.PI / 2;
      }
    } else if (r.leaving) fade = 1;
    way.open = reduced ? 1 : Math.max(0, Math.min(1, (r.t - r.openAt) / OPENING));

    // Lay a button over each door and the stair, where the last frame drew them.
    const places = render.places(kinds.length);
    [...places.doors, places.stair].forEach((at, i) => {
      const button = buttons.current[i];
      if (!button) return;
      // Opposite corners: a door from its foot to the top of its sign, the stair as it lies.
      const [a, b] = i < places.doors.length
        ? [render.screen(at.x - 1.15, at.y, 4.1), render.screen(at.x + 1.15, at.y)]
        : [render.screen(at.x - 1.4, at.y - 1), render.screen(at.x + 1.4, at.y + 1)];
      const width = Math.max(44, b.x - a.x), height = Math.max(44, b.y - a.y);
      Object.assign(button.style, {
        left: `${(a.x + b.x - width) / 2}px`, top: `${(a.y + b.y - height) / 2}px`, width: `${width}px`, height: `${height}px`
      });
    });
    // React must know, or it swallows the clicks of a button it believes disabled.
    setReady(way.open >= 1 && !r.leaving);
    return { doors: way, bare: true, fade };
  }

  function take(i: number) {
    if (i < stair) onEnter(i);
    else onLeave();
  }

  /** The first tap or focus shows what is there; the next one goes. */
  function press(i: number) {
    const r = room.current;
    if (r.leaving) return;
    if (chosen !== i) return setChosen(i);
    if (!r.duel || !r.render || matchMedia('(prefers-reduced-motion: reduce)').matches) return take(i);
    const places = r.render.places(stair), hero = r.duel.fighters[0] as Walker;
    const at = i < stair ? places.doors[i]! : places.stair;
    r.leaving = true;
    r.walk = walkAlong([
      ...r.render.route({ x: hero.x, y: hero.y }, at),
      // On through the arch, or down the steps.
      { x: at.x, y: at.y + (i < stair ? -.9 : .9) }
    ], () => take(i));
  }

  const label = (i: number) => {
    if (i === stair) return 'Stair up: walk out and keep everything';
    const door = doors[i]!, who = crowd(door).map(c => named(door, c)).join(', ');
    return `Door ${i + 1} of ${stair}: ${roomTitle(run, door.kind)}.${who ? ` ${who}.` : ''}${door.elite ? ` Elite: ${traits[door.elite.trait]}.` : ''} ${gives(run, door)}`;
  };

  const overlay = run.phase === 'doors' && (
    <div className="door-buttons">
      {Array.from({ length: stair + 1 }, (_, i) => (
        <button key={i} type="button" disabled={!ready} ref={el => { buttons.current[i] = el; }} className={i < stair ? 'door-button' : 'door-button stair'}
          aria-label={label(i)} aria-pressed={chosen === i} onClick={() => press(i)}
          onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setChosen(i); }} />
      ))}
    </div>
  );

  const door = chosen !== null && chosen < stair ? doors[chosen] : null;
  const strip = run.phase === 'doors' && (
    <div className={`door-strip ${door?.kind ?? ''}`} role="status">
      {door ? <>
        <strong>{roomTitle(run, door.kind)}</strong>
        {door.creatures.length > 0 ? (
          <span className="door-creatures">
            {crowd(door).map(c => (
              <span key={`${c.id}${c.elite}`}>
                <CreaturePortrait id={c.id} elite={c.elite} />
                <small>{named(door, c)}</small>
              </span>
            ))}
          </span>
        ) : <span className="door-font" style={{ color: BOONS.mending.color }} aria-hidden="true">♨</span>}
        {/* A phone has no room for a name under each portrait, so they are listed with the text. */}
        {door.creatures.length > 0 && <small className="door-names">{crowd(door).map(c => named(door, c)).join(', ')}</small>}
        {door.elite && <small className="warn">Elite: {traits[door.elite.trait]}.</small>}
        <small>{gives(run, door)}</small>
        <small className="muted">Tap again to enter.</small>
      </> : chosen === stair ? <>
        <strong>Walk out</strong>
        <small>End the run here and keep everything.</small>
        <small className="muted">Tap the stair again to leave.</small>
      </> : <small className="muted">Tap a door to see what is behind it, or the stair to walk out.</small>}
    </div>
  );

  return { kinds, still, overlay, strip };
}
