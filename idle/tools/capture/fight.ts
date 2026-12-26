// Plays one Fight Sim bout in a browser, finds the asked moment and saves its pictures.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { findMoment, matches, type Options } from './options.ts';
import { beginBout, findBoxes, freezeClock, laySheet, playFrames, type Cell, type Heard, type Playing } from './stage.ts';

/** A window size in CSS pixels, how many picture pixels each of them gets, and whether it acts as a touch phone. */
export interface View { width: number; height: number; dpr: number; phone: boolean }
export interface Clip { x: number; y: number; width: number; height: number }

/** One browser tab. Functions are sent as text and run in the page, so they must stand on their own. */
export interface Page {
  /** Everything the page logged as an error so far. */
  readonly errors: string[];
  size: (view: View) => Promise<void>;
  /** Runs a function before the scripts of every page opened from now on. */
  first: <A extends unknown[]>(fn: (...args: A) => void, ...args: A) => Promise<void>;
  /** Resolves once the page has loaded. */
  open: (url: string) => Promise<void>;
  call: <T, A extends unknown[]>(fn: (...args: A) => T, ...args: A) => Promise<Awaited<T>>;
  shoot: (format: 'jpeg' | 'png', quality: number, clip?: Clip) => Promise<Buffer>;
  close: () => Promise<void>;
}
export interface Browser { page: (view: View) => Promise<Page>; close: () => Promise<void> }

/** Frames played at most: four minutes. */
const LIMIT = 4 * 60 * 60;
/** Frames asked for at once. */
const CHUNK = 60;

/** An event in one line: its frame, the time in the bout, its type and what it carries. */
export function describe({ type, frame, time, ...details }: Heard) {
  const shown = Object.entries(details).filter(([, v]) => v !== undefined && v !== null && v !== false && typeof v !== 'object')
    .map(([k, v]) => v === true ? k : `${k}=${typeof v === 'number' ? Math.round(v * 100) / 100 : v}`);
  return `frame ${frame}  ${time.toFixed(2)} s  ${type}  ${shown.join(' ')}`.trimEnd();
}

export async function captureFight(options: Options, browser: Browser, site: string, say: (line: string) => void) {
  const { moment, views, before, every, seed, map, mode } = options;
  const query = new URLSearchParams(options.query);
  for (const [key, value] of Object.entries({ mode, map, seed })) if (!query.has(key)) query.set(key, String(value));
  const errors: string[] = [];

  async function begin(view: View, painted: boolean) {
    const page = await browser.page(view);
    await page.first(freezeClock, seed);
    await page.open(`${site}/fight.html?${query}`);
    await page.call(beginBout, options.gear, painted);
    return page;
  }
  async function finish(page: Page) {
    errors.push(...page.errors);
    await page.close();
  }

  // First a run to find the moment.
  const scout = await begin(views[0]!, false);
  const heard: Heard[] = [];
  let state: Playing, anchor: Heard | undefined;
  do {
    state = await scout.call(playFrames, CHUNK, !options.list && 'at' in moment ? moment.at : null);
    heard.push(...state.heard);
    if (!('at' in moment)) anchor = findMoment(moment, heard, state.over);
    else if (state.time >= moment.at) anchor = { type: 'time', frame: state.frame, time: state.time };
  } while (!state.over && state.frame < LIMIT && (options.list || !anchor));
  await finish(scout);

  if (options.list) {
    for (const e of heard) say(describe(e) + (!('at' in moment) && matches(moment, e) ? '  <' : ''));
    return { files: [], errors };
  }
  if (!anchor) {
    const counts = new Map<string, number>();
    for (const { type } of heard) counts.set(type, (counts.get(type) ?? 0) + 1);
    throw new Error(`${'at' in moment ? `${moment.at} s` : `"${moment.words}"`} never happens in this bout. It has: `
      + ([...counts].map(([type, n]) => `${type} ${n}`).join(', ') || 'no events') + '.');
  }
  say(`Anchor: ${describe(anchor)}`);

  // Then one run for each view, stopping at the frames to picture.
  const single = Math.max(0, anchor.frame + options.offset), start = Math.max(0, anchor.frame - before * every);
  const strip = Array.from({ length: options.frames }, (_, i) => start + i * every);
  const stops = [...new Set([single, anchor.frame, ...strip])].sort((a, b) => a - b);
  const files: string[] = [];
  const extension = options.format === 'png' ? 'png' : 'jpg';
  mkdirSync(options.out, { recursive: true });
  const save = (name: string, bytes: Buffer) => {
    const file = join(options.out, `${options.name}-${name}.${extension}`);
    writeFileSync(file, bytes);
    files.push(file);
    say(`${file}  ${Math.round(bytes.length / 1024)} KB`);
  };
  for (const view of views) {
    const page = await begin(view, true);
    const size = `${view.width}x${view.height}`, cells: Cell[] = [], again: Heard[] = [];
    let crop: Clip = { x: 0, y: 0, width: view.width, height: view.height }, frame = 0;
    const { arena } = await page.call(findBoxes, []);
    const area = options.crop === 'page' ? crop : arena;
    for (const stop of stops) {
      const played = await page.call(playFrames, stop - frame, null);
      again.push(...played.heard);
      frame = stop;
      if (stop === single) save(size, await page.shoot(options.format, options.quality));
      if (strip.includes(stop)) {
        const image = await page.shoot('png', 100, area), offset = stop - anchor.frame;
        cells.push({
          image: `data:image/png;base64,${image.toString('base64')}`, anchor: !offset,
          label: `${offset > 0 ? '+' : ''}${offset} · ${played.time.toFixed(2)} s${offset ? '' : ` · ${anchor.type}`}`
        });
      }
      if (stop !== anchor.frame) continue;
      const { who, by } = anchor;
      const { action } = await page.call(findBoxes, [who, by].filter(n => typeof n === 'number'));
      crop = options.crop === 'action' ? { ...action, x: action.x - arena.x, y: action.y - arena.y } : { ...area, x: 0, y: 0 };
      const upTo = (list: Heard[]) => JSON.stringify(list.filter(e => e.frame <= stop));
      if (upTo(again) !== upTo(heard)) throw new Error(`The bout did not repeat itself at ${size}: its events differ from the first run.`);
    }
    await finish(page);
    if (!cells.length) continue;
    const sheet = await browser.page({ width: 1280, height: 900, dpr: 1, phone: false });
    const pixels = { x: crop.x * view.dpr, y: crop.y * view.dpr, width: crop.width * view.dpr, height: crop.height * view.dpr };
    const title = `${options.name} · seed ${seed} · ${size} · ${every === 1 ? 'every frame' : `every ${every} frames`} at 60 a second`;
    // The tab takes the sheet's size: a picture larger than its window would make Chrome resize the page.
    await sheet.size({ ...await sheet.call(laySheet, title, cells, pixels, options.columns), dpr: 1, phone: false });
    save(`${size}-strip`, await sheet.shoot(options.format, options.quality));
    await finish(sheet);
  }
  return { files, errors };
}
