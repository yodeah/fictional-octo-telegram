// One compile of the screens for every harness. Node merges a file's coverage from all test processes
// by offset, so they must load the same code, and its source map puts the counts on the source's lines.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'rolldown/utils';

export function compileScreen(url: string) {
  const file = fileURLToPath(url);
  // Vite's eager picture lookups answer with the path asked for.
  const source = readFileSync(file, 'utf8').replace(/import\.meta\.glob(<[^>]*>)?\([^)]*\)/g,
    'new Proxy({}, { get: (_, path) => path })');
  const built = transformSync(file, source, { sourcemap: true, jsx: { runtime: 'automatic' } });
  const map = Buffer.from(JSON.stringify({ ...built.map, sources: [url] })).toString('base64');
  return `${built.code}\n//# sourceMappingURL=data:application/json;base64,${map}`;
}
