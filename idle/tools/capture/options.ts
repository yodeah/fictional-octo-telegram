// The capture tool's command line, and how a fight event is asked for in words.
import { parseArgs } from 'node:util';
import type { View } from './fight.ts';
import type { Gear, Heard } from './stage.ts';

export const USAGE = `Saves pictures of a Fight Sim bout, anchored on a fight event. Same command, same pictures.

  node tools/fight-capture.ts --event "first heavy hit" --seed 7 --out <folder>
  node tools/fight-capture.ts --list --seed 7            lists every event of the bout, saves nothing

Which bout
  --seed 7               loadouts, bout and effects (default 7)
  --map temple           temple, forge, garden or a catacomb room (default temple)
  --mode 1v1             1v1 or 2v2 (default 1v1)
  --red main=maul,armor=scale
  --blue, --red2, --blue2 set gear by its key: champion, main, backup, offhand, finish, armor.
                         What you leave out stays as the seed dealt it.
  --query "preset=pack"  more address options for fight.html
  --public <folder>      the files to show (default public/), for example another checkout's idle/public

Which moment
  --event "<words>"      [first|second|third|4th|last] [detail ...] <event>. A detail is one the event
                         carries: heavy, critical, rear, kick, perfect, or key=value such as weapon=maul,
                         who=1 (struck), by=0 (striker), style=magic. Events: hit, block, parry, swing,
                         shoot, stagger, shieldbreak, dodge, blink, roll, dashstrike, wallslam, death ...
  --at 12.5              a time of the bout in seconds instead of an event

What is saved, for each view: <name>-<view>.jpg (the whole page) and <name>-<view>-strip.jpg
  --out <folder>         required unless --list
  --name <text>          default: the event's words
  --view 1280x900,375x812@2   sizes, with @ for pixels per point (default as shown);
                         under 768 wide acts as a touch phone
  --offset 0             frames after the event for the single picture; --offset=-9 is before it
  --frames 12            frames in the strip, 0 for none
  --before 4             how many of them come before the event
  --every 1              1 is every 60th of a second; 2 is every other
  --columns 4            pictures in a row of the strip
  --gpu                  about three times faster, for looking around; repeats the bout but not every pixel
  --crop action          action (round the fighters), arena or page
  --format jpg           jpg or png, and --quality 80 for jpg

Needs Google Chrome, or CHROME_PATH set to a Chromium. Exits 1 if the event never happens, the bout does
not repeat itself, or the page logs an error.`;

export interface Moment { words: string; nth: number; type: string; details: [key: string, value: string | null][] }
export interface Options {
  list: boolean; gpu: boolean; seed: number; map: string; mode: string; query: string; publicDir: string | null;
  gear: { row: number; choices: Gear }[];
  moment: Moment | { at: number };
  out: string; name: string; views: View[];
  offset: number; frames: number; before: number; every: number; columns: number;
  crop: 'action' | 'arena' | 'page'; format: 'jpeg' | 'png'; quality: number;
}

const ORDER = ['first', 'second', 'third', 'fourth', 'fifth'];

/** Reads "second heavy hit"; `nth` counts from 1, and -1 is the last. */
export function readMoment(words: string): Moment {
  const parts = words.trim().toLowerCase().split(/\s+/);
  const lead = parts[0]!, number = /^(\d+)(st|nd|rd|th)$/.exec(lead);
  const nth = lead === 'last' ? -1 : number ? Number(number[1]) : ORDER.indexOf(lead) + 1;
  if (nth) parts.shift();
  const type = parts.pop();
  if (!type) throw new Error(`"${words}" names no event.`);
  return { words, nth: nth || 1, type, details: parts.map(part => {
    const [key, value] = part.split('=');
    return [key!, value ?? null];
  }) };
}

export const matches = ({ type, details }: Moment, e: Heard) =>
  e.type === type && details.every(([key, value]) => value === null ? !!e[key] : String(e[key]) === value);

/** The event a moment names, or undefined while it has not happened. The last is known once the bout is over. */
export function findMoment(moment: Moment, heard: Heard[], over: boolean): Heard | undefined {
  const found = heard.filter(e => matches(moment, e));
  return moment.nth > 0 ? found[moment.nth - 1] : over ? found.at(-1) : undefined;
}

function choice<T extends string>(name: string, value: string, allowed: readonly T[]): T {
  const found = allowed.find(a => a === value);
  if (!found) throw new Error(`--${name} must be one of ${allowed.join(', ')}.`);
  return found;
}

export function readOptions(args: string[]): Options {
  const text = (value: string) => ({ type: 'string', default: value }) as const;
  const { values: v } = parseArgs({ args, options: {
    list: { type: 'boolean', default: false }, gpu: { type: 'boolean', default: false }, seed: text('7'), map: text('temple'), mode: text('1v1'), query: text(''),
    public: { type: 'string' }, red: text(''), blue: text(''), red2: text(''), blue2: text(''),
    event: text('first heavy hit'), at: { type: 'string' }, out: text(''), name: { type: 'string' },
    view: text('1280x900,375x812@2'), offset: text('0'), frames: text('12'), before: text('4'), every: text('1'),
    columns: text('4'), crop: text('action'), format: text('jpg'), quality: text('80')
  } });
  const whole = (name: 'seed' | 'offset' | 'frames' | 'before' | 'every' | 'columns' | 'quality', least = 0) => {
    const n = Number(v[name]);
    if (!Number.isInteger(n) || n < least) throw new Error(`--${name} must be a whole number${least < 0 ? '' : ` of at least ${least}`}.`);
    return n;
  };
  const mode = choice('mode', v.mode, ['1v1', '2v2']);
  const rows = mode === '2v2' ? { red: 0, red2: 1, blue: 2, blue2: 3 } : { red: 0, blue: 1, red2: 2, blue2: 3 };
  const gear = (['red', 'red2', 'blue', 'blue2'] as const).filter(side => v[side]).map(side => ({
    row: rows[side],
    choices: Object.fromEntries(v[side].split(',').map(pair => {
      const [key, value] = pair.split('=');
      if (!key || !value) throw new Error(`--${side} takes key=value pairs, not "${pair}".`);
      return [key, value];
    }))
  }));
  const at = v.at === undefined ? null : Number(v.at);
  if (at !== null && !(at >= 0)) throw new Error('--at must be a time in seconds.');
  const moment = at === null ? readMoment(v.event) : { at };
  if (!v.list && !v.out) throw new Error('--out <folder> is missing.');
  const views = v.view.split(',').map(size => {
    const [, width, height, dpr] = /^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(size) ?? [];
    if (!width || !height) throw new Error(`--view takes sizes such as 375x812@2, not "${size}".`);
    return { width: Number(width), height: Number(height), dpr: Number(dpr ?? 1), phone: Number(width) < 768 };
  });
  return {
    list: v.list, gpu: v.gpu, seed: whole('seed'), map: v.map, mode, query: v.query, publicDir: v.public ?? null, gear, moment, out: v.out,
    name: v.name ?? (at === null ? v.event : `at ${at} s`).trim().toLowerCase().replace(/[^a-z0-9.]+/g, '-'), views,
    offset: whole('offset', -Infinity), frames: whole('frames'), before: whole('before'), every: whole('every', 1), columns: whole('columns', 1),
    crop: choice('crop', v.crop, ['action', 'arena', 'page']),
    format: choice('format', v.format, ['jpg', 'png']) === 'png' ? 'png' : 'jpeg', quality: whole('quality', 1)
  };
}
