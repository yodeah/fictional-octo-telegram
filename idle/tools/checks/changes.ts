import { parseSync, Visitor } from 'rolldown/utils';

export type Changes = Record<string, number[]>;

// Zero-context hunks contain line numbers in the new file. Half-lines represent
// deletions inside tests without charging coverage for a neighbouring line.
export function changedLines(patch: string) {
  const lines: number[] = [];
  for (const match of patch.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(match[1]), count = Number(match[2] ?? 1);
    if (!count) lines.push(start + .5);
    for (let i = 0; i < count; i++) lines.push(start + i);
  }
  return lines;
}

export function checkTests(file: string, text: string, changed: number[]) {
  const errors: string[] = [];
  const parsed = parseSync(file, text);
  if (parsed.errors.length) throw Error(`Cannot parse ${file}`);
  const names = new Set(['test', 'it']);
  const contexts = new Set(['t', 'ctx', 'context']);
  for (const imp of parsed.module.staticImports) {
    if (imp.moduleRequest.value !== 'node:test') continue;
    for (const binding of imp.entries) {
      if (binding.importName.kind === 'NamespaceObject') contexts.add(binding.localName.value);
      else if (binding.importName.kind === 'Default' || names.has(String(binding.importName.name))) {
        names.add(binding.localName.value);
      }
    }
  }
  const line = (offset: number) => text.slice(0, offset).split('\n').length;
  new Visitor({
    CallExpression(call) {
      let callee = call.callee;
      while (callee.type === 'MemberExpression' && callee.property.type === 'Identifier') {
        if (names.has(callee.property.name) && callee.object.type === 'Identifier' && contexts.has(callee.object.name)) {
          callee = callee.property;
          break;
        }
        callee = callee.object;
      }
      if (callee.type !== 'Identifier' || !names.has(callee.name)) return;
      const start = line(call.start), end = line(call.end);
      if (!changed.some(n => n >= start && n <= end)) return;
      const title = call.arguments[0];
      const name = title?.type === 'Literal' ? title.value :
        title?.type === 'TemplateLiteral' ? title.quasis.map(q => q.value.raw).join('…') : '';
      if (typeof name !== 'string' || !/^GIVEN\s+\S.*?\s+WHEN\s+\S.*?\s+THEN\s+\S.*$/s.test(name)) {
        errors.push(`${file}:${start} use a test title of the form "GIVEN <context> WHEN <action> THEN <result>"`);
      }
    }
  }).visit(parsed.program);
  return errors;
}

export function checkCoverage(changes: Changes, lcov: string) {
  const hits = new Map<string, Set<number>>();
  const missed = new Map<string, Set<number>>();
  let lines = new Set<number>(), missedStarts = new Set<number>();
  const functions = new Map<string, number[]>();
  for (const row of lcov.split(/\r?\n/)) {
    if (row.startsWith('SF:')) {
      const file = row.slice(3).replaceAll('\\', '/').replace(/^\.\//, '');
      lines = hits.get(file) ?? new Set<number>();
      hits.set(file, lines);
      missedStarts = new Set<number>();
      missed.set(file, missedStarts);
      functions.clear();
    }
    const branch = row.match(/^BRDA:(\d+),[^,]+,[^,]+,(?:0|-)$/);
    if (branch) missedStarts.add(Number(branch[1]));
    const fn = row.match(/^FN:(\d+),(.+)$/);
    if (fn) {
      const starts = functions.get(fn[2]!) ?? [];
      starts.push(Number(fn[1]));
      functions.set(fn[2]!, starts);
    }
    const calls = row.match(/^FNDA:(\d+),(.+)$/);
    if (calls) {
      const start = functions.get(calls[2]!)?.shift();
      if (start && calls[1] === '0') missedStarts.add(start);
    }
    const match = row.match(/^DA:(\d+),(\d+)/);
    if (match && Number(match[2]) > 0) lines.add(Number(match[1]));
  }
  let total = 0;
  const missing: string[] = [];
  for (const [file, changed] of Object.entries(changes)) {
    total += changed.length;
    const gaps = changed.filter(n => !hits.get(file)?.has(n) || missed.get(file)!.has(n));
    if (gaps.length) missing.push(`${file}: ${gaps.join(', ')}`);
  }
  if (missing.length) throw Error('100% changed-line coverage required. Uncovered lines:\n' + missing.join('\n'));
  return total;
}
