// Check complete staged files, even for partial commits. Git marks binaries with "-"
// and --no-renames gives each new path its own record, including pure renames.
import { execFileSync } from 'node:child_process';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const changes = git('diff', '--cached', '--numstat', '-z', '--no-renames', '--diff-filter=AMT');
for (const record of changes.split('\0')) {
  if (!record || record.startsWith('-\t')) continue;
  const path = record.replace(/^\d+\t\d+\t/, '');
  const test = /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[^/]+$/.test(path);
  const limit = test ? 2000 : 1000;
  const text = git('cat-file', 'blob', ':' + path);
  const lines = !text ? 0 : text.replace(/(\r\n?|\n)$/, '').split(/\r\n?|\n/).length;
  if (lines > limit) {
    console.error(`${path} has ${lines} lines (limit ${limit}). Split it before committing.`);
    process.exitCode = 1;
  }
}
