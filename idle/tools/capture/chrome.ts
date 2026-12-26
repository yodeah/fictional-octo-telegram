// Headless Chrome over its DevTools protocol. The protocol runs through a pipe (file descriptors 3
// and 4), so there is no port to clash with another Chrome, and Chrome quits by itself if this
// process dies. The browser gets a profile of its own and only that one process is ever stopped.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import type { Browser, Clip, Page, View } from './fight.ts';

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** The browser to start: CHROME_PATH, or Google Chrome where a Mac keeps it. */
export const chromeProgram = (env: NodeJS.ProcessEnv) => env.CHROME_PATH ?? MAC;
/** How long Chrome may take over one request, in ms. */
const PATIENCE = 60_000;

interface Message {
  id?: number; method?: string; sessionId?: string; error?: { message: string };
  params?: Record<string, unknown>; result?: Record<string, unknown>;
}
interface Waiting { resolve: (result: Record<string, unknown>) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }

/** What went wrong on the page, if this message reports it. */
function complaint({ method, params = {} }: Message): string | undefined {
  if (method === 'Runtime.exceptionThrown') {
    const { text, exception } = params.exceptionDetails as { text: string; exception?: { description?: string } };
    return exception?.description ?? text;
  }
  if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
    return (params.args as { value?: unknown; description?: string }[]).map(a => a.description ?? String(a.value)).join(' ');
  }
  if (method === 'Log.entryAdded') {
    const { level, text, url } = params.entry as { level: string; text: string; url?: string };
    if (level === 'error') return `${text} ${url ?? ''}`.trim();
  }
  return undefined;
}

/**
 * Starts a browser of our own. With `gpu` the graphics card paints: about three times faster, but the
 * same frame can then differ by a few pixels from one run to the next.
 */
export async function openChrome({ gpu = false, command = chromeProgram(process.env), patience = PATIENCE } = {}): Promise<Browser> {
  const profile = mkdtempSync(join(tmpdir(), 'ash-capture-'));
  const child = spawn(command, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-default-browser-check', ...(gpu ? [] : ['--disable-gpu']), '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const input = child.stdio[3] as Writable, output = child.stdio[4] as Readable;
  const waiting = new Map<number, Waiting>();
  const listeners = new Set<(message: Message) => void>();
  let last = 0, gone: Error | undefined;

  const exited = new Promise<void>(resolve => {
    const stop = (error: Error) => {
      gone = error;
      for (const { reject, timer } of waiting.values()) { clearTimeout(timer); reject(error); }
      waiting.clear();
      resolve();
    };
    child.once('error', error => stop(new Error(`Could not start Chrome (${error.message}). Set CHROME_PATH to its program.`)));
    child.once('exit', code => stop(new Error(`Chrome stopped (exit ${code}).`)));
  });
  // Writing to a Chrome that just quit; the exit above already says so.
  input.on('error', () => {});

  let buffer = '';
  output.setEncoding('utf8').on('data', (chunk: string) => {
    const parts = (buffer + chunk).split('\0');
    buffer = parts.pop()!;
    for (const part of parts) {
      const message = JSON.parse(part) as Message;
      const call = waiting.get(message.id ?? -1);
      if (!call) { for (const listener of listeners) listener(message); continue; }
      waiting.delete(message.id!);
      clearTimeout(call.timer);
      if (message.error) call.reject(new Error(message.error.message));
      else call.resolve(message.result ?? {});
    }
  });

  function send(method: string, params: object = {}, sessionId?: string) {
    return new Promise<Record<string, unknown>>((resolve, reject) => {
      if (gone) return reject(gone);
      const id = ++last;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`Chrome did not answer ${method} in ${patience / 1000} s.`));
      }, patience);
      waiting.set(id, { resolve, reject, timer });
      input.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }

  async function page(view: View): Promise<Page> {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId as string;
    const ask = (method: string, params?: object) => send(method, params, sessionId);
    const errors: string[] = [];
    let loaded: (() => void) | undefined;
    const listen = (message: Message) => {
      if (message.sessionId !== sessionId) return;
      const problem = complaint(message);
      if (problem) errors.push(problem);
      if (message.method === 'Page.loadEventFired') loaded?.();
    };
    listeners.add(listen);
    const size = async ({ width, height, dpr, phone }: View) => {
      await ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: phone });
      await ask('Emulation.setTouchEmulationEnabled', { enabled: phone });
    };
    const source = (fn: (...args: never[]) => unknown, args: unknown[]) => `(${fn})(${args.map(a => JSON.stringify(a)).join(',')})`;
    for (const domain of ['Page', 'Runtime', 'Log']) await ask(`${domain}.enable`);
    await size(view);
    return {
      errors,
      size,
      first: async (fn, ...args) => { await ask('Page.addScriptToEvaluateOnNewDocument', { source: source(fn, args) }); },
      async open(url) {
        const load = new Promise<void>(resolve => { loaded = resolve; });
        const { errorText } = await ask('Page.navigate', { url });
        if (errorText) throw new Error(`${url}: ${errorText}`);
        await load;
      },
      async call<T, A extends unknown[]>(fn: (...args: A) => T, ...args: A): Promise<Awaited<T>> {
        const answer = await ask('Runtime.evaluate', { expression: source(fn, args), awaitPromise: true, returnByValue: true });
        // Its message without the stack, which only points into the sent text.
        if (answer.exceptionDetails) throw new Error(complaint({ method: 'Runtime.exceptionThrown', params: answer })!.split('\n')[0]!.replace(/^Error: /, ''));
        return (answer.result as { value: Awaited<T> }).value;
      },
      async shoot(format: 'jpeg' | 'png', quality: number, clip?: Clip) {
        const { data } = await ask('Page.captureScreenshot', {
          format, ...(format === 'jpeg' ? { quality } : {}), ...(clip ? { clip: { ...clip, scale: 1 } } : {})
        });
        return Buffer.from(data as string, 'base64');
      },
      async close() {
        listeners.delete(listen);
        await send('Target.closeTarget', { targetId });
      }
    };
  }

  return {
    page,
    async close() {
      if (!gone) {
        send('Browser.close').catch(() => {});
        const timer = setTimeout(() => child.kill('SIGKILL'), Math.min(patience, 5000));
        await exited;
        clearTimeout(timer);
      }
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  };
}
