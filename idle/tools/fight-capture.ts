// Saves pictures of a Fight Sim bout: single frames and strips of frames, at a fixed seed, anchored on
// a fight event such as "first heavy hit". Run with --help for the options; docs/architecture.md says
// how it stays repeatable. The parts are in tools/capture/.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openChrome } from './capture/chrome.ts';
import { captureFight } from './capture/fight.ts';
import { readOptions, USAGE } from './capture/options.ts';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg'
};

/** Serves one folder to this computer only, on any free port. */
export async function serve(folder: string) {
  const root = resolve(folder);
  const server = createServer(async (request, response) => {
    try {
      const file = join(root, decodeURIComponent(new URL(request.url!, 'http://localhost').pathname));
      if (!file.startsWith(root + sep)) throw new Error('outside the folder');
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close() { server.close(); server.closeAllConnections(); }
  };
}

async function main(args: string[]) {
  if (!args.length || args.includes('--help')) return console.log(USAGE);
  const options = readOptions(args);
  const site = await serve(options.publicDir ?? PUBLIC);
  const browser = await openChrome({ gpu: options.gpu });
  const stop = async () => { await browser.close(); site.close(); };
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void stop().then(() => process.exit(1)); });
  try {
    const { errors } = await captureFight(options, browser, site.url, line => console.log(line));
    if (errors.length) throw new Error(`The page logged ${errors.length} errors:\n${[...new Set(errors)].join('\n')}`);
  } finally {
    await stop();
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
