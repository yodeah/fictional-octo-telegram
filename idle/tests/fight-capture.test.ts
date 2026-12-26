// The Fight Sim capture tool. A stand-in page plays a scripted bout through the real page functions, and
// a stand-in Chrome (a small script) speaks the real protocol, so nothing here needs a browser.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromeProgram, openChrome } from '../tools/capture/chrome.ts';
import { captureFight, type Browser, type Page, type View } from '../tools/capture/fight.ts';
import { findMoment, readMoment, readOptions } from '../tools/capture/options.ts';
import { beginBout, findBoxes, freezeClock, playFrames, type FightWindow, type Heard } from '../tools/capture/stage.ts';
import { serve } from '../tools/fight-capture.ts';

const tool = fileURLToPath(new URL('../tools/fight-capture.ts', import.meta.url));
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
function scratch(t: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), 'fight-capture-test-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

// ---- A stand-in for fight.html ----

/** What happens in the scripted bout, by the frame it happens in; it ends at frame 90. */
const SCRIPT: Record<number, { type: string; who?: number; by?: number; heavy?: boolean; weapon?: string; dirX?: number }[]> = {
  5: [{ type: 'swing', who: 1 }, { type: 'hit', who: 0, by: 1, dirX: .456 }],
  20: [{ type: 'hit', who: 1, by: 0, heavy: true }],
  40: [{ type: 'hit', who: 0, by: 1, heavy: true }, { type: 'swap', who: 0, weapon: 'sica' }],
  80: [{ type: 'hit', who: 0, by: 1 }, { type: 'trap' }, { type: 'death', who: 0, by: 1, heavy: true }]
};
const END = 90;

function select(name: string, options: string[], changed: (name: string) => void) {
  const element = { options: options.map(value => ({ value })), value: options[0]!, dispatchEvent: () => changed(name) };
  return { element, label: { firstChild: { textContent: `${name} ` }, querySelector: () => element } };
}

function fakeWindow() {
  const changes: string[] = [], painted: number[] = [], heard: string[] = [];
  const motion = { paused: 0, currentTime: 0, pause() { this.paused++; } };
  const menus = [select('Champion', ['sagittarius', 'murmillo'], name => changes.push(name)), select('Main', ['sword', 'maul'], name => changes.push(name))];
  const body = { style: {} as Record<string, string>, shown: [] as unknown[], replaceChildren(...children: unknown[]) { this.shown = children; } };
  const fighters = [{ index: 0, x: 0, y: 0, dead: false, weapon: 'spear' }, { index: 1, x: 4, y: 0, dead: false, weapon: 'maul' }, { index: 2, x: 50, y: 0, dead: true, weapon: 'bow' }];
  const duel = { time: 0, fighters };
  let state = 'ready', frame = 0;
  const fake = {
    Math: { random: () => 0 }, Date: { now: () => 0 }, performance: { now: () => 0 },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {},
    HadesRender: { draw() { painted.push(frame); }, onEvent(e: { type: string }) { heard.push(e.type); }, screen: (x: number, y: number, high = 0) => ({ x: 50 + x * 10, y: 50 + y * 10 - high * 10 }) },
    hadesTest: { duel, get state() { return state; } },
    document: {
      body, getAnimations: () => [motion],
      querySelectorAll: () => [{ querySelectorAll: () => menus.map(m => m.label) }],
      getElementById: (id: string) => id === 'play' ? { click() { state = 'running'; } }
        : { getBoundingClientRect: () => ({ x: 10.5, y: 20, width: 100, height: 80 }) },
      createElement: () => ({ style: {}, children: [] as unknown[], append(...c: unknown[]) { this.children.push(...c); }, decode: async () => {}, offsetWidth: 640, offsetHeight: 300 })
    }
  };
  const window = fake as unknown as FightWindow;
  /** The page's own loop, as main.js runs it. */
  const load = () => {
    const loop = () => {
      if (state !== 'ready') {
        frame++;
        duel.time += 1 / 60;
        for (const e of SCRIPT[frame] ?? []) window.HadesRender.onEvent(e, duel);
        if (frame >= END) state = 'finished';
      }
      window.HadesRender.draw();
      window.requestAnimationFrame(loop);
    };
    window.requestAnimationFrame(loop);
  };
  return { window, load, menus, changes, painted, heard, motion, body, fighters };
}

function fakeBrowser(change: (page: ReturnType<typeof fakeWindow>, nth: number) => void = () => {}, errors: string[] = []) {
  const opened: { view: View; url?: string; shots: string[]; sizes: View[]; closed: boolean; fake: ReturnType<typeof fakeWindow> }[] = [];
  const browser: Browser = {
    async page(view) {
      const fake = fakeWindow(), record: (typeof opened)[number] = { view, shots: [], sizes: [], closed: false, fake };
      opened.push(record);
      change(fake, opened.length);
      const run = <T, A extends unknown[]>(fn: (...args: A) => T, args: A) => {
        Object.assign(globalThis, { window: fake.window });
        return fn(...args);
      };
      let before = () => {};
      return {
        errors,
        size: async v => { record.sizes.push(v); },
        first: async (fn, ...args) => { before = () => run(fn, args); },
        async open(url) { record.url = url; before(); fake.load(); },
        async call<T, A extends unknown[]>(fn: (...args: A) => T, ...args: A): Promise<Awaited<T>> { return await run(fn, args); },
        async shoot(format, _quality, clip) { record.shots.push(`${format} ${clip ? Object.values(clip).join(',') : 'all'}`); return Buffer.from('picture'); },
        async close() { record.closed = true; }
      } satisfies Page;
    },
    async close() {}
  };
  return { browser, opened };
}

// ---- Asking for a moment ----

test('GIVEN words for a moment WHEN they are read THEN order, details and event are told apart', () => {
  const plain = (words: string) => { const { nth, type, details } = readMoment(words); return { nth, type, details }; };
  assert.deepEqual(plain('first heavy hit'), { nth: 1, type: 'hit', details: [['heavy', null]] });
  assert.deepEqual(plain(' Third weapon=maul who=1 HIT '), { nth: 3, type: 'hit', details: [['weapon', 'maul'], ['who', '1']] });
  assert.deepEqual([plain('12th block').nth, plain('last death').nth, plain('parry').nth], [12, -1, 1]);
  assert.throws(() => readMoment('second'), /"second" names no event/);
});

test('GIVEN the events of a bout WHEN a moment is looked up THEN flags and values pick it and the last waits for the end', () => {
  const heard: Heard[] = [
    { type: 'hit', frame: 5, time: 1, who: 0 }, { type: 'hit', frame: 9, time: 2, who: 1, heavy: true, weapon: 'maul' }, { type: 'hit', frame: 12, time: 3, who: 1, heavy: true }
  ];
  const at = (words: string, over = false) => findMoment(readMoment(words), heard, over)?.frame;
  assert.deepEqual([at('hit'), at('heavy hit'), at('second heavy hit'), at('who=1 weapon=maul hit')], [5, 9, 12, 9]);
  assert.deepEqual([at('block'), at('4th hit'), at('last hit'), at('last hit', true)], [undefined, undefined, undefined, 12]);
});

test('GIVEN only a folder WHEN the options are read THEN both screen sizes, the seed and the strip have defaults', () => {
  const o = readOptions(['--out', 'x']);
  assert.deepEqual(o.views, [{ width: 1280, height: 900, dpr: 1, phone: false }, { width: 375, height: 812, dpr: 2, phone: true }]);
  assert.deepEqual([o.seed, o.mode, o.map, o.name, o.frames, o.format, o.gpu, o.publicDir], [7, '1v1', 'temple', 'first-heavy-hit', 12, 'jpeg', false, null]);
});

test('GIVEN gear for both sides WHEN the options are read THEN each side points at its row of the loadouts', () => {
  const rows = (...args: string[]) => readOptions(['--out', 'x', ...args]).gear;
  assert.deepEqual(rows('--red', 'main=maul,armor=scale', '--blue', 'main=bow'), [{ row: 0, choices: { main: 'maul', armor: 'scale' } }, { row: 1, choices: { main: 'bow' } }]);
  assert.deepEqual(rows('--mode', '2v2', '--red2', 'main=bow', '--blue', 'main=axe', '--blue2', 'main=sica').map(g => g.row), [1, 2, 3]);
  const png = readOptions(['--at', '12.5', '--out', 'x', '--format', 'png', '--offset=-9', '--public', 'y']);
  assert.deepEqual([png.moment, png.name, png.format, png.offset, png.publicDir], [{ at: 12.5 }, 'at-12.5-s', 'png', -9, 'y']);
});

test('GIVEN options that make no sense WHEN they are read THEN each is refused with what is expected', () => {
  for (const [args, message] of [
    [[], /--out <folder> is missing/], [['--mode', '3v3'], /--mode must be one of 1v1, 2v2/], [['--red', 'maul'], /--red takes key=value pairs/],
    [['--seed', 'x'], /--seed must be a whole number of at least 0/], [['--offset', '1.5'], /--offset must be a whole number\./], [['--every', '0'], /--every .* at least 1/],
    [['--at', 'soon'], /--at must be a time/], [['--view', 'phone'], /--view takes sizes/], [['--sede', '7'], /sede/]
  ] as [string[], RegExp][]) assert.throws(() => readOptions(args.length ? ['--out', 'x', ...args] : args), message);
});

// ---- In the page ----

test('GIVEN a page with a frozen clock WHEN frames pass THEN time, chance, timers and CSS motion follow the frames alone', () => {
  const roll = () => {
    const { window, motion } = fakeWindow();
    Object.assign(globalThis, { window });
    freezeClock(7);
    const calls: string[] = [];
    window.setTimeout(() => calls.push(`timer at ${Math.round(window.performance.now())}`), 30);
    window.setTimeout(() => calls.push('soon'));
    window.clearTimeout(window.setTimeout(() => calls.push('cleared')));
    window.requestAnimationFrame(now => calls.push(`frame at ${Math.round(now)}`));
    window.cancelAnimationFrame(window.requestAnimationFrame(() => calls.push('cancelled')));
    assert.equal(window.Date.now(), 0);
    for (let i = 0; i < 3; i++) window.capture.tick();
    return { calls, chance: [window.Math.random(), window.Math.random()], motion };
  };
  const once = roll(), twice = roll();
  assert.deepEqual(once.calls, ['soon', 'frame at 17', 'timer at 33']);
  assert.deepEqual(once.chance, twice.chance);
  assert.notEqual(once.chance[0], once.chance[1]);
  assert.equal(once.motion.paused, 1);
  assert.equal(Math.round(once.motion.currentTime), 33);
});

test('GIVEN a ready bout WHEN gear is set and it begins THEN the champion changes first and events are noted with their frame', () => {
  const page = fakeWindow();
  Object.assign(globalThis, { window: page.window });
  freezeClock(7);
  page.load();
  beginBout([{ row: 0, choices: { main: 'maul', champion: 'murmillo' } }], true);
  assert.deepEqual(page.changes, ['Champion', 'Main']);
  assert.deepEqual(page.menus.map(m => m.element.value), ['murmillo', 'maul']);
  const played = playFrames(5, null);
  assert.deepEqual([played.frame, played.over, played.heard.map(e => [e.type, e.frame, e.weapon])], [5, false, [['swing', 5, 'maul'], ['hit', 5, 'maul']]]);
  assert.deepEqual(page.heard, ['swing', 'hit'], 'the picture hears them too');
  assert.equal(playFrames(60, .249).frame, 15, 'stops at the first frame past the time');
  assert.deepEqual(playFrames(100, null).heard.filter(e => ['swap', 'trap'].includes(e.type)).map(e => e.weapon), ['sica', undefined]);
});

test('GIVEN gear the menus do not have WHEN the bout is set up THEN the choices are named', () => {
  Object.assign(globalThis, { window: fakeWindow().window });
  const set = (row: number, choices: Record<string, string>) => () => beginBout([{ row, choices }], true);
  assert.throws(set(0, { main: 'club' }), /Unknown main "club". Choose from: sword, maul/);
  assert.throws(set(0, { hat: 'crown' }), /Unknown gear "hat"/);
  assert.throws(set(1, { main: 'maul' }), /no such fighter/);
});

test('GIVEN fighters on the floor WHEN the action is framed THEN it holds the named ones, or all who stand, inside the arena', () => {
  Object.assign(globalThis, { window: fakeWindow().window });
  assert.deepEqual(findBoxes([]).arena, { x: 10, y: 20, width: 100, height: 80 });
  assert.deepEqual(findBoxes([0]).action, { x: 35, y: 25, width: 50, height: 58 });
  assert.deepEqual(findBoxes([]).action, { x: 35, y: 25, width: 75, height: 58 });
});

// ---- A whole capture ----

const capture = async (args: string[], { browser, opened }: ReturnType<typeof fakeBrowser>) => {
  const lines: string[] = [];
  const result = await captureFight(readOptions(args), browser, 'http://here', line => lines.push(line));
  return { ...result, lines, opened };
};

test('GIVEN a heavy hit at frame 20 WHEN it is captured THEN each view gets one picture and a strip that starts before it', async t => {
  const out = scratch(t);
  const { lines, opened, files, errors } = await capture(['--out', out, '--frames', '8', '--before', '3', '--every', '2', '--map', 'forge', '--query', 'debug&seed=9'], fakeBrowser(undefined, ['oops']));
  assert.equal(lines[0], 'Anchor: frame 20  0.33 s  hit  who=1 by=0 heavy weapon=spear');
  assert.deepEqual(files, ['1280x900', '1280x900-strip', '375x812', '375x812-strip'].map(n => join(out, `first-heavy-hit-${n}.jpg`)));
  assert.deepEqual(readdirSync(out).length, 4);
  const [scout, desk, deskSheet, phone] = opened;
  assert.equal(scout!.url, 'http://here/fight.html?debug=&seed=9&mode=1v1&map=forge');
  assert.deepEqual([scout!.fake.painted.length, scout!.shots], [0, []], 'the first run paints nothing');
  assert.deepEqual(desk!.shots.filter(s => s === 'jpeg all').length, 1);
  assert.deepEqual(desk!.shots.filter(s => s === 'png 10,20,100,80').length, 8);
  assert.equal(desk!.fake.painted.at(-1), 28, 'from 6 frames before to 8 after');
  assert.equal(phone!.view.phone, true);
  assert.deepEqual(deskSheet!.sizes, [{ width: 640, height: 300, dpr: 1, phone: false }]);
  const sheet = deskSheet!.fake.body.shown[0] as { children: [{ textContent: string }, { children: { children: unknown[]; style: { cssText: string } }[] }] };
  assert.match(sheet.children[0].textContent, /seed 7 · 1280x900 · every 2 frames/);
  const cells = sheet.children[1].children;
  assert.deepEqual(cells.map(c => c.children[1]), ['-6 · 0.23 s', '-4 · 0.27 s', '-2 · 0.30 s', '0 · 0.33 s · hit', '+2 · 0.37 s', '+4 · 0.40 s', '+6 · 0.43 s', '+8 · 0.47 s']);
  assert.deepEqual(cells.map(c => c.style.cssText !== ''), [false, false, false, true, false, false, false, false]);
  assert.ok(opened.every(page => page.closed));
  assert.equal(errors.length, 5, 'what every page logged');
});

test('GIVEN a time near the start WHEN only a picture is asked for THEN it is a PNG at that time and no strip', async t => {
  const out = scratch(t);
  const { lines, files } = await capture(['--out', out, '--at', '0.05', '--frames', '0', '--offset=-20', '--view', '800x600', '--format', 'png', '--crop', 'arena'], fakeBrowser());
  assert.match(lines[0]!, /^Anchor: frame 3 {2}0\.05 s {2}time$/);
  assert.deepEqual(files, [join(out, 'at-0.05-s-800x600.png')]);
});

test('GIVEN the whole page as the crop WHEN every frame is taken THEN the strip pictures the window from the first frame on', async t => {
  const { opened } = await capture(['--out', scratch(t), '--event', 'swing', '--before', '9', '--frames', '9', '--view', '800x600', '--crop', 'page'], fakeBrowser());
  assert.equal(opened[1]!.shots.filter(s => s === 'png 0,0,800,600').length, 9);
});

test('GIVEN a bout WHEN its events are listed THEN all are printed, the asked one is marked and nothing is saved', async () => {
  const { lines, files, opened } = await capture(['--list', '--event', 'death'], fakeBrowser());
  assert.equal(lines.length, 8);
  assert.equal(lines[1], 'frame 5  0.08 s  hit  who=0 by=1 dirX=0.46 weapon=maul');
  assert.deepEqual(lines.filter(l => l.endsWith('  <')).map(l => l.split('  ')[2]), ['death']);
  assert.deepEqual([files, opened.length], [[], 1]);
  assert.equal((await capture(['--list', '--at', '1'], fakeBrowser())).lines.filter(l => l.endsWith('<')).length, 0);
});

test('GIVEN a moment that never comes WHEN it is captured THEN the error says what the bout has instead', async () => {
  await assert.rejects(capture(['--out', 'unused', '--event', 'perfect block'], fakeBrowser()), /"perfect block" never happens in this bout. It has: swing 1, hit 4, swap 1, trap 1, death 1\./);
  const silent = fakeBrowser(fake => { fake.window.HadesRender.screen = () => ({ x: 0, y: 0 }); fake.load = () => {}; });
  await assert.rejects(capture(['--out', 'unused', '--at', '900'], silent), /900 s never happens in this bout. It has: no events\./);
});

test('GIVEN a second run that plays differently WHEN it is captured THEN the tool refuses the pictures', async t => {
  const differs = fakeBrowser((fake, nth) => { if (nth > 1) fake.fighters[0]!.weapon = 'net'; });
  await assert.rejects(capture(['--out', scratch(t)], differs), /did not repeat itself at 1280x900/);
});

test('GIVEN the Fight Sim page WHEN its source is read THEN it still offers everything the tool holds on to', () => {
  const main = read('../public/engine/main.js'), html = read('../public/fight.html');
  for (const id of ['play', 'arena', 'loadouts']) assert.match(html, new RegExp(`id="${id}"`));
  for (const used of ['window.hadesTest = {', 'get duel()', 'get state()', 'Render.onEvent(e, duel)', 'Render.draw(duel,', "row.className = 'slot'", "state = 'finished'"]) assert.ok(main.includes(used), used);
  for (const label of ['Champion', 'Main', 'Backup', 'Offhand', 'Weapon finish', 'Armor']) assert.ok(main.includes(`choice('${label}'`), label);
  assert.match(read('../public/engine/render.js'), /root\.HadesRender = \{[^}]*\bdraw, onEvent\b[^}]*\bscreen\b/);
});

// ---- Chrome ----

/** Answers the protocol on its pipe. FAKE picks how it misbehaves; FAKE_NOTES gets its process id. */
const CHROME = `#!${process.execPath}
const fs = require('node:fs');
const mode = process.env.FAKE;
const events = [{ type: 'hit', frame: 3, time: .05, heavy: true, who: 0, by: 1 }];
let frame = 0;
const send = m => fs.writeSync(4, JSON.stringify(m) + '\\0');
function answer({ id, method, params, sessionId }) {
  const reply = result => send({ id, result, sessionId });
  const tell = (method, params) => send({ method, params, sessionId });
  if (method === 'Browser.close') { if (mode !== 'stubborn') process.exit(0); return; }
  if (method === 'Target.createTarget') return reply({ targetId: 'T' });
  if (method === 'Target.attachToTarget') return reply({ sessionId: 'S' });
  if (method === 'Page.navigate') {
    if (mode === 'hang') return;
    if (mode === 'crash') process.exit(3);
    if (mode === 'offline') return reply({ errorText: 'net::ERR_FAILED' });
    if (mode === 'noisy') {
      tell('Runtime.exceptionThrown', { exceptionDetails: { text: 'Uncaught', exception: { description: 'TypeError: no floor' } } });
      tell('Runtime.exceptionThrown', { exceptionDetails: { text: 'Uncaught 7' } });
      tell('Runtime.consoleAPICalled', { type: 'error', args: [{ value: 'lost' }, { description: 'Object' }] });
      tell('Runtime.consoleAPICalled', { type: 'log', args: [{ value: 'fine' }] });
      tell('Log.entryAdded', { entry: { level: 'error', text: '404', url: 'http://x/y.png' } });
      tell('Log.entryAdded', { entry: { level: 'error', text: 'blocked' } });
      tell('Log.entryAdded', { entry: { level: 'info', text: 'fine' } });
      send({ method: 'Log.entryAdded', params: { entry: { level: 'error', text: 'another tab' } }, sessionId: 'other' });
    }
    frame = 0;
    reply({});
    return tell('Page.loadEventFired', {});
  }
  if (method === 'Page.captureScreenshot') return reply({ data: Buffer.from(JSON.stringify(params)).toString('base64') });
  if (method === 'Runtime.evaluate') {
    const code = params.expression, value = v => reply({ result: { value: v } });
    if (code.includes('function beginBout')) return value(undefined);
    if (code.includes('function playFrames')) {
      const from = frame;
      frame += Number(/\\((\\d+),null\\)$/.exec(code)[1]);
      return value({ frame, time: frame / 60, over: true, heard: events.filter(e => e.frame > from && e.frame <= frame) });
    }
    if (code.includes('function findBoxes')) return value({ arena: { x: 0, y: 0, width: 9, height: 9 }, action: { x: 1, y: 1, width: 5, height: 5 } });
    if (code.includes('function laySheet')) return value({ width: 50, height: 40 });
    try { return value(eval(code)); } catch (e) { return reply({ exceptionDetails: { text: 'Uncaught', exception: { description: e.stack } } }); }
  }
  if (method === 'Emulation.setTouchEmulationEnabled' && mode === 'old') return send({ id, error: { message: 'not known here' }, sessionId });
  reply();
}
let buffer = '';
fs.createReadStream(null, { fd: 3 }).on('data', chunk => {
  const parts = (buffer + chunk).split('\\0');
  buffer = parts.pop();
  parts.forEach(part => answer(JSON.parse(part)));
}).on('end', () => process.exit(0));
if (process.env.FAKE_NOTES) fs.writeFileSync(process.env.FAKE_NOTES, String(process.pid));
`;
const VIEW: View = { width: 375, height: 812, dpr: 2, phone: true };

function fakeChrome(t: TestContext) {
  const folder = scratch(t), command = join(folder, 'chrome.cjs');
  writeFileSync(command, CHROME, { mode: 0o755 });
  return { folder, command };
}
/** Starts the stand-in in one of its moods and closes it after the test. */
async function start(t: TestContext, mode: string, patience?: number) {
  const { command } = fakeChrome(t);
  process.env.FAKE = mode;
  const browser = await openChrome({ command, ...(patience ? { patience } : {}) });
  t.after(() => { delete process.env.FAKE; return browser.close(); });
  return browser;
}

test('GIVEN a CHROME_PATH or none WHEN the browser is looked up THEN that path wins over the usual place', () => {
  assert.equal(chromeProgram({ CHROME_PATH: '/my/chromium' }), '/my/chromium');
  assert.match(chromeProgram({}), /Google Chrome$/);
});

test('GIVEN a browser tab WHEN functions are sent to it THEN they run there and answer or fail with their own message', async t => {
  const page = await (await start(t, '')).page(VIEW);
  await page.first((a: number) => { void a; }, 1);
  assert.equal(await page.call((a: number, b: number) => a + b, 2, 3), 5);
  await assert.rejects(page.call(() => { throw new Error('no such gear'); }), { message: 'no such gear' });
  const shot = async (...args: Parameters<Page['shoot']>) => JSON.parse((await page.shoot(...args)).toString());
  assert.deepEqual(await shot('jpeg', 80), { format: 'jpeg', quality: 80 });
  assert.deepEqual(await shot('png', 80, { x: 1, y: 2, width: 3, height: 4 }), { format: 'png', clip: { x: 1, y: 2, width: 3, height: 4, scale: 1 } });
  await page.close();
});

test('GIVEN a page with problems WHEN it loads THEN its errors are kept and other messages are not', async t => {
  const page = await (await start(t, 'noisy')).page(VIEW);
  await page.open('http://x/');
  assert.deepEqual(page.errors, ['TypeError: no floor', 'Uncaught 7', 'lost Object', '404 http://x/y.png', 'blocked']);
});

test('GIVEN a page that cannot open or a Chrome that refuses a request WHEN it is used THEN the reason is passed on', async t => {
  await assert.rejects((await (await start(t, 'offline')).page(VIEW)).open('http://x/'), /http:\/\/x\/: net::ERR_FAILED/);
  await assert.rejects((await start(t, 'old')).page(VIEW), /not known here/);
});

test('GIVEN a Chrome that stops, stalls or is missing WHEN something is asked of it THEN the call fails instead of waiting forever', async t => {
  const crashed = await start(t, 'crash');
  await assert.rejects((await crashed.page(VIEW)).open('http://x/'), /Chrome stopped \(exit 3\)/);
  await assert.rejects(crashed.page(VIEW), /Chrome stopped/);
  await assert.rejects((await (await start(t, 'hang', 1500)).page(VIEW)).open('http://x/'), /did not answer Page\.navigate in 1\.5 s/);
  const missing = await openChrome({ command: '/no/such/chrome', gpu: true });
  await assert.rejects(missing.page(VIEW), /Could not start Chrome .* Set CHROME_PATH/);
  await missing.close();
});

test('GIVEN a Chrome that ignores the request to quit WHEN the browser is closed THEN that process is stopped', async t => {
  const { command, folder } = fakeChrome(t), notes = join(folder, 'pid');
  Object.assign(process.env, { FAKE: 'stubborn', FAKE_NOTES: notes });
  t.after(() => { delete process.env.FAKE; delete process.env.FAKE_NOTES; });
  const browser = await openChrome({ command, patience: 1500 });
  await browser.page(VIEW);
  await browser.close();
  assert.throws(() => process.kill(Number(readFileSync(notes, 'utf8')), 0), { code: 'ESRCH' });
});

// ---- The command ----

test('GIVEN the folder it shows WHEN files are asked for THEN only files inside it are served, with their type', async t => {
  const folder = scratch(t);
  writeFileSync(join(folder, 'a.js'), '1');
  writeFileSync(join(folder, 'a.bin'), '2');
  const site = await serve(folder);
  t.after(() => site.close());
  const type = async (path: string) => { const r = await fetch(site.url + path); return `${r.status} ${r.headers.get('content-type')}`; };
  assert.deepEqual([await type('/a.js'), await type('/a.bin')], ['200 text/javascript', '200 application/octet-stream']);
  assert.deepEqual([await type('/none.js'), await type('/..%2f..%2fetc%2fpasswd')], ['404 null', '404 null']);
});

test('GIVEN the command WHEN it runs, meets page errors or gets bad options THEN the exit code and output say so', t => {
  const { command, folder } = fakeChrome(t), out = join(folder, 'out');
  const run = (mode: string, ...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', env: { ...process.env, CHROME_PATH: command, FAKE: mode } });
    return { status, stdout, stderr };
  };
  const good = run('', '--out', out, '--frames', '3', '--before', '1');
  assert.deepEqual([good.status, good.stderr], [0, '']);
  assert.equal(readdirSync(out).length, 4);
  assert.match(good.stdout, /Anchor: frame 3 .*\n.*first-heavy-hit-1280x900\.jpg {2}0 KB/);
  const noisy = run('noisy', '--list');
  assert.equal(noisy.status, 1);
  assert.match(noisy.stderr, /The page logged 5 errors:\nTypeError: no floor/);
  assert.match(run('', '--help').stdout, /--event "<words>"/);
  assert.deepEqual(run('', '--seed', '7'), { status: 1, stdout: '', stderr: '--out <folder> is missing.\n' });
});

test('GIVEN a capture in progress WHEN it is told to stop THEN its Chrome is gone too', async t => {
  const { command, folder } = fakeChrome(t), notes = join(folder, 'pid');
  const child = spawn(process.execPath, [tool, '--list'], { stdio: 'ignore', env: { ...process.env, CHROME_PATH: command, FAKE: 'hang', FAKE_NOTES: notes } });
  const ended = new Promise(resolve => child.once('exit', resolve));
  while (!existsSync(notes) || !readFileSync(notes, 'utf8')) await wait(20);
  child.kill('SIGTERM');
  assert.equal(await ended, 1);
  assert.throws(() => process.kill(Number(readFileSync(notes, 'utf8')), 0), { code: 'ESRCH' });
});
