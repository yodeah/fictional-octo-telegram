// What the capture tool runs inside fight.html. Each function is sent to the page as text, so it may
// use only its arguments and the page's globals: no imports and no helpers from this file.

/** One fight event as the page heard it, with the picture (frame) that first shows it. */
export interface Heard { type: string; frame: number; time: number; [detail: string]: unknown }
export interface Playing { frame: number; time: number; over: boolean; heard: Heard[] }
export interface Box { x: number; y: number; width: number; height: number }
export type Gear = Record<string, string>;

interface Fighter { x: number; y: number; dead: boolean; weapon: string; index: number }
interface FightEvent { type: string; who?: number; by?: number; weapon?: string }
interface Duel { time: number; fighters: Fighter[] }
/** The Fight Sim page, as far as these functions use it. */
export interface FightWindow {
  Math: { random: () => number };
  Date: { now: () => number };
  performance: { now: () => number };
  requestAnimationFrame: (run: (now: number) => void) => number;
  cancelAnimationFrame: (id: number) => void;
  setTimeout: (run: () => void, ms?: number) => number;
  clearTimeout: (id: number) => void;
  document: Document;
  HadesRender: { draw: () => void; onEvent: (e: FightEvent, duel: Duel) => void; screen: (x: number, y: number, high?: number) => { x: number; y: number } };
  hadesTest: { readonly duel: Duel; readonly state: string };
  capture: { tick: () => void; frame: number; heard: Heard[] };
}
declare const window: FightWindow;

/**
 * Runs before the page's own scripts. Time stands still between frames and chance is seeded, so the
 * same bout paints the same pictures however fast or slow this computer is.
 */
export function freezeClock(seed: number) {
  // A hair over a 60th of a second: rounding can then never leave a frame without its step of the bout.
  const FRAME = 1000 / 60 + 1e-4;
  let now = 0, last = 0, chance = seed | 0;
  let frames = new Map<number, (now: number) => void>();
  const timers = new Map<number, { at: number; run: () => void }>();
  const seen = new Map<Animation, number>();
  window.Math.random = () => {
    chance = (chance + 0x6d2b79f5) | 0;
    let t = Math.imul(chance ^ (chance >>> 15), 1 | chance);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  window.performance.now = () => now;
  window.Date.now = () => now;
  window.requestAnimationFrame = run => { frames.set(++last, run); return last; };
  window.cancelAnimationFrame = id => { frames.delete(id); };
  window.setTimeout = (run, ms = 0) => { timers.set(++last, { at: now + ms, run }); return last; };
  window.clearTimeout = id => { timers.delete(id); };
  window.capture = {
    frame: 0, heard: [],
    tick() {
      now += FRAME;
      for (const [id, { at, run }] of [...timers]) if (at <= now) { timers.delete(id); run(); }
      const due = frames;
      frames = new Map();
      for (const run of due.values()) run(now);
      // Banners and other CSS motion follow the same clock.
      for (const motion of window.document.getAnimations()) {
        if (!seen.has(motion)) { seen.set(motion, now); motion.pause(); }
        motion.currentTime = now - seen.get(motion)!;
      }
    }
  };
}

/** Sets the loadout menus, listens to the fight's events and starts the bout. Unpainted, it only runs faster. */
export function beginBout(gear: { row: number; choices: Gear }[], painted: boolean) {
  const { document, HadesRender, capture } = window;
  for (const { row, choices } of gear) {
    // The champion comes first: changing it puts on that champion's own gear.
    for (const key of Object.keys(choices).sort((a, b) => Number(b === 'champion') - Number(a === 'champion'))) {
      const slot = document.querySelectorAll('#loadouts .slot')[row];
      if (!slot) throw new Error('This bout has no such fighter (red2 and blue2 need --mode 2v2).');
      const label = [...slot.querySelectorAll('label')].find(l => l.firstChild!.textContent!.trim().toLowerCase().endsWith(key));
      if (!label) throw new Error(`Unknown gear "${key}". Use champion, main, backup, offhand, finish or armor.`);
      const select = label.querySelector('select')!, keys = [...select.options].map(o => o.value);
      if (!keys.includes(choices[key]!)) throw new Error(`Unknown ${key} "${choices[key]}". Choose from: ${keys.join(', ')}.`);
      select.value = choices[key]!;
      select.dispatchEvent(new Event('change'));
    }
  }
  if (!painted) HadesRender.draw = () => {};
  const { onEvent } = HadesRender;
  HadesRender.onEvent = (e, duel) => {
    const actor = duel.fighters[e.by ?? e.who ?? -1];
    capture.heard.push({ ...e, weapon: e.weapon ?? actor?.weapon, frame: capture.frame, time: duel.time });
    onEvent(e, duel);
  };
  document.getElementById('play')!.click();
}

/** Plays up to `count` frames, stopping at the bout time `until`, and returns what was heard in them. */
export function playFrames(count: number, until: number | null): Playing {
  const { capture, hadesTest } = window;
  capture.heard = [];
  for (let i = 0; i < count && !(until !== null && hadesTest.duel.time >= until); i++) { capture.frame++; capture.tick(); }
  return { frame: capture.frame, time: hadesTest.duel.time, over: hadesTest.state === 'finished', heard: capture.heard };
}

/** The arena on the page, and the part of it round the given fighters (all who stand, if none). */
export function findBoxes(who: number[]): { arena: Box; action: Box } {
  const { x, y, width, height } = window.document.getElementById('arena')!.getBoundingClientRect();
  const all = window.hadesTest.duel.fighters;
  const named = all.filter(f => who.includes(f.index));
  const spots = (named.length ? named : all.filter(f => !f.dead)).flatMap(f => [
    // From over the crest to the floor in front of the feet, with room for a weapon on either side.
    window.HadesRender.screen(f.x - 2.5, f.y, 4.5), window.HadesRender.screen(f.x + 2.5, f.y + 1.3)
  ]);
  const left = Math.max(0, Math.min(...spots.map(p => p.x))), right = Math.min(width, Math.max(...spots.map(p => p.x)));
  const top = Math.max(0, Math.min(...spots.map(p => p.y))), bottom = Math.min(height, Math.max(...spots.map(p => p.y)));
  const round = (box: Box) => ({ x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) });
  return { arena: round({ x, y, width, height }), action: round({ x: x + left, y: y + top, width: right - left, height: bottom - top }) };
}

export interface Cell { image: string; label: string; anchor: boolean }

/** Lays the frames of a strip out as one sheet and returns its size. `crop` is in the frames' pixels. */
export async function laySheet(title: string, cells: Cell[], crop: Box, columns: number) {
  const { document } = window;
  document.body.style.margin = '0';
  const sheet = document.createElement('div');
  sheet.style.cssText = `width:${columns * (crop.width + 8) + 8}px;padding:8px;box-sizing:border-box;background:#17131c;color:#f8eadd;font:15px/20px sans-serif`;
  const heading = document.createElement('div');
  heading.textContent = title;
  const grid = document.createElement('div');
  grid.style.cssText = `display:grid;gap:8px;margin-top:6px;grid-template-columns:repeat(${columns},${crop.width}px)`;
  for (const { image, label, anchor } of cells) {
    const cell = document.createElement('div'), picture = document.createElement('div'), img = document.createElement('img');
    img.src = image;
    await img.decode();
    img.style.cssText = `display:block;margin:${-crop.y}px 0 0 ${-crop.x}px`;
    picture.style.cssText = `overflow:hidden;width:${crop.width}px;height:${crop.height}px`;
    picture.append(img);
    cell.style.cssText = anchor ? 'color:#ffce86;font-weight:700;outline:3px solid #ffce86' : '';
    cell.append(picture, label);
    grid.append(cell);
  }
  sheet.append(heading, grid);
  document.body.replaceChildren(sheet);
  return { width: sheet.offsetWidth, height: sheet.offsetHeight };
}
