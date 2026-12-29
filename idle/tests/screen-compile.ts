// One compile of the screens for every harness. Node merges a file's coverage from all test processes
// by offset, so they must load the same code, and its source map puts the counts on the source's lines.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'rolldown/utils';

/** A source file with Vite's eager picture lookups answering with the path asked for. Every harness reads
 * through this, plain modules too: the same file rewritten two ways miscounts when coverage is merged. */
export const readSource = (file: string) => readFileSync(file, 'utf8').replace(/import\.meta\.glob(<[^>]*>)?\([^)]*\)/g,
  'new Proxy({}, { get: (_, path) => path })');

export function compileScreen(url: string) {
  const file = fileURLToPath(url);
  const source = readSource(file);
  const built = transformSync(file, source, { sourcemap: true, jsx: { runtime: 'automatic' } });
  const map = Buffer.from(JSON.stringify({ ...built.map, sources: [url] })).toString('base64');
  return `${built.code}\n//# sourceMappingURL=data:application/json;base64,${map}`;
}
