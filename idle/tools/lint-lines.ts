// Run from the repository root, against the Git index. Ignore binary numstat
// records and treat renames as additions so they can't evade the limits.
import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';
import { type Changes, changedLines, checkTests } from './checks/changes.ts';

export function lintIndex(cwd: string, env = process.env) {
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const diff = ['diff', '--cached', '--no-renames', '--no-color', '--no-ext-diff', '--diff-filter=AMT'];
  const changes: Changes = {};
  const errors: string[] = [];
  for (const record of git(...diff, '--numstat', '-z').split('\0')) {
    if (!record || record.startsWith('-\t')) continue;
    const path = record.replace(/^\d+\t\d+\t/, '');
    const test = /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[^/]+$/.test(path);
    const limit = test ? 2000 : 1000;
    const text = git('cat-file', 'blob', ':' + path);
    const lines = text.split(/\r\n?|\n/);
    const size = lines.length - Number(lines.at(-1) === '');
    if (size > limit) {
      errors.push(`${path} has ${size} lines (limit ${limit}). Split it before committing.`);
      continue;
    }
    if (!/\.[cm]?[jt]sx?$/.test(path) || path.endsWith('.d.ts')) continue;
    const changed = changedLines(git(...diff, '-U0', '--', ':(literal)' + path));
    if (test) errors.push(...checkTests(path, text, changed));
    else {
      const added = changed.filter(n => Number.isInteger(n) && !/^\s*(?:$|\/\/)/.test(lines[n - 1]!));
      if (added.length) changes[posix.relative('idle', path)] = added;
    }
  }
  if (errors.length) throw Error(errors.join('\n'));
  return changes;
}
