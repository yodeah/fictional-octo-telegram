import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { parseSync, Visitor } from 'rolldown/utils';

// Paths are relative to src/. An edge within one layer still has to respect feature exports.
const layers: Record<string, string[]> = {
  rules: [], application: ['rules'], adapters: ['rules', 'application'],
  fight: ['rules', 'adapters'], state: ['rules', 'application', 'adapters', 'fight'],
  ui: ['rules', 'application', 'state', 'fight']
};
const entries = new Set(['ui/catacombs/Practice.tsx', 'ui/catacombs/Lanternfall.tsx']);

export function checkArchitecture(files: Map<string, string>) {
  const edges = new Map<string, Set<string>>();
  const errors: string[] = [];
  for (const [file, text] of files) {
    const layer = file.split('/')[0]!;
    const domain = layer === 'rules' || layer === 'application';
    const dependencies = new Set<string>();
    edges.set(file, dependencies);
    const parsed = parseSync(file, text);
    if (parsed.errors.length) throw Error(`Cannot parse ${file}: ${parsed.errors[0]!.message}`);
    function dependency(id: string, typeOnly = false) {
      const bad = () => errors.push(`Forbidden import: ${file} → ${id}`);
      if (!id.startsWith('.')) {
        if (domain || id.startsWith('/')) bad();
        return;
      }
      const path = posix.join(posix.dirname(file), id.split('?')[0]!);
      const target = [path, path + '.ts', path + '.tsx', path + '/index.ts', path + '/index.tsx']
        .find(p => files.has(p));
      if (!target) {
        if (domain || path.startsWith('../') || /\.[jt]sx?$/.test(path)) bad();
        return;
      }
      const [to, feature, internal] = target.split('/');
      if (layer !== to && layers[layer] && !layers[layer].includes(to!)) bad();
      if (internal && !file.startsWith(`${to}/${feature}/`) &&
          !entries.has(target) && !/^[^/]+\/[^/]+\/index\.tsx?$/.test(target)) {
        errors.push(`Private module: ${file} → ${target}. Import the feature index.`);
      }
      if (!typeOnly) dependencies.add(target);
    }
    for (const entry of parsed.module.staticImports) {
      dependency(entry.moduleRequest.value, entry.entries.length > 0 && entry.entries.every(e => e.isType));
    }
    for (const group of parsed.module.staticExports) {
      for (const e of group.entries) if (e.moduleRequest) dependency(e.moduleRequest.value, e.isType);
    }
    new Visitor({
      ImportExpression(node) {
        if (node.source.type === 'Literal' && typeof node.source.value === 'string') dependency(node.source.value);
        else errors.push(`Dynamic import needs a literal path: ${file}`);
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'require') errors.push(`Use ESM imports: ${file}`);
      }
    }).visit(parsed.program);
  }

  const done = new Set<string>(), stack: string[] = [];
  function visit(file: string) {
    if (done.has(file)) return;
    const at = stack.indexOf(file);
    if (at >= 0) {
      errors.push('Runtime cycle: ' + [...stack.slice(at), file].join(' → '));
      return;
    }
    stack.push(file);
    for (const next of edges.get(file)!) visit(next);
    stack.pop();
    done.add(file);
  }
  for (const file of files.keys()) visit(file);
  return errors;
}

export function checkSource(root = 'src') {
  const paths = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(p => /\.[jt]sx?$/.test(p) && !p.endsWith('.d.ts'));
  const errors = checkArchitecture(new Map(paths.map(p => [p.replaceAll('\\', '/'), readFileSync(root + '/' + p, 'utf8')])));
  if (errors.length) throw Error(errors.join('\n'));
}
