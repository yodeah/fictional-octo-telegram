// Renders the Encyclopedia in Node: React's state, the page and the paintings stood in for.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseSync, transformSync, Visitor } from 'rolldown/utils';

// Only the JSX is rewritten, on the same number of lines, and the runtime import goes last, so
// coverage counts the source's own lines.
function withoutJsx(file: string, source: string) {
  const elements: { start: number; end: number }[] = [];
  const found = (node: { start: number; end: number }) => {
    if (!elements.some(outer => node.start >= outer.start && node.end <= outer.end)) elements.push(node);
  };
  new Visitor({ JSXElement: found, JSXFragment: found }).visit(parseSync(file, source).program);
  if (!elements.length) return source;
  let code = source;
  for (const { start, end } of elements.reverse()) {
    const part = source.slice(start, end);
    const built = transformSync('part.tsx', `(${part});`, { sourceType: 'module', jsx: { runtime: 'automatic' } }).code;
    const call = built.replace(/^import .*$/gm, '').trim().replace(/;$/, '').replace(/\s*\n\s*/g, ' ');
    code = code.slice(0, start) + call + '\n'.repeat(part.split('\n').length - 1) + code.slice(end);
  }
  return code + "\nimport { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from 'react/jsx-runtime';\n";
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react' && context.parentURL?.includes('/src/')) return { url: 'stand-in:react', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    const stand = (source: string) => ({ format: 'module' as const, shortCircuit: true, source });
    if (url === 'stand-in:react') return stand(`
      export const useState = start => [typeof start === 'function' ? start() : start, () => {}];
      export const useRef = current => ({ current });
      export const useEffect = () => {};
      export const useMemo = make => make();
      export const useLayoutEffect = () => {};
      export const useCallback = run => run;
      export const useReducer = (_, start) => [start, () => {}];
      export const memo = component => component;`);
    const art = url.split('?')[0]!.match(/\/src\/(.*\.(?:jpg|svg))$/);
    if (art) return stand(`export default ${JSON.stringify(art[1])};`);
    const file = url.match(/\/src\/.*\.tsx?$/) ? fileURLToPath(url) : null;
    if (!file) return next(url, context);
    // Vite's eager picture lookups answer with the path asked for.
    const source = readFileSync(file, 'utf8').replace(/import\.meta\.glob(<[^>]*>)?\([^)]*\)/g,
      'new Proxy({}, { get: (_, path) => path })');
    return { format: 'module-typescript', shortCircuit: true, source: file.endsWith('.tsx') ? withoutJsx(file, source) : source };
  }
});

export type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] };

/** The element tree as plain data. Child components are named, not run. */
function plain(value: unknown): (Node | string)[] {
  if (value === null || value === undefined || typeof value === 'boolean') return [];
  if (Array.isArray(value)) return value.flatMap(plain);
  if (typeof value !== 'object') return [String(value)];
  const { type, props } = value as { type: string | symbol | { name: string }; props: Record<string, unknown> };
  const { children, ...rest } = props;
  for (const [key, prop] of Object.entries(rest)) if (typeof prop === 'function') delete rest[key];
  const name = typeof type === 'string' ? type : typeof type === 'symbol' ? 'fragment' : type.name;
  return [{ type: name, props: rest, children: plain(children) }];
}

export const all = (node: Node | string, match: (n: Node) => boolean): Node[] => typeof node === 'string' ? [] :
  [...(match(node) ? [node] : []), ...node.children.flatMap(child => all(child, match))];
export const textOf = (node: Node | string): string => typeof node === 'string' ? node : node.children.map(textOf).join('');

export async function encyclopedia(hash = '#encyclopedia', save: string | null = null) {
  Object.assign(globalThis, {
    location: { hash }, addEventListener: () => {}, history: { state: null },
    localStorage: { getItem: (key: string) => key.endsWith('shade.v1') ? save : null, setItem: () => {} }
  });
  const { Encyclopedia, lessons } = await import('../src/ui/Encyclopedia.tsx');
  return { page: plain(Encyclopedia())[0] as Node, lessons };
}
