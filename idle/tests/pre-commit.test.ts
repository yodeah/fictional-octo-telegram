import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('pre-commit enforces staged line limits, interface checks and test failures', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'ash hook '));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  // A real commit exports its index path. Never let the fixture use the parent repository.
  const env = { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' };
  const git = (...args: string[]) => {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
    const output = result.stdout + result.stderr;
    assert.equal(result.status, 0, output);
    return output;
  };
  const blocked = (reason: RegExp) => {
    const result = spawnSync('git', ['hook', 'run', 'pre-commit'], { cwd, env, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout + result.stderr, reason);
  };
  const write = (path: string, value: string) => writeFileSync(join(cwd, path), value);

  git('init', '-q');
  for (const dir of ['.githooks', 'idle/tests', 'idle/tools', 'idle/node_modules']) {
    mkdirSync(join(cwd, dir), { recursive: true });
  }
  for (const file of ['.githooks/pre-commit', 'idle/tools/lint-lines.ts']) {
    copyFileSync(new URL('../../' + file, import.meta.url), join(cwd, file));
  }
  git('config', 'core.hooksPath', '.githooks');
  // Tiny stand-ins keep the fixture from recursively invoking this suite.
  write('idle/package.json', JSON.stringify({ type: 'module', scripts: {
    typecheck: 'node check.js', test: 'node --test tests/*.test.ts'
  } }));
  write('idle/check.js', "throw Error('interface mismatch')");
  write('idle/example file.ts', 'x\r\n'.repeat(1001));
  write('idle/tests/sample.test.ts', '// test\n'.repeat(2000) + 'throw Error("broken test")');
  git('add', '.');
  write('idle/example file.ts', 'shorter unstaged version');
  blocked(/example file.ts has 1001 lines .*1000/);
  blocked(/sample.test.ts has 2001 lines .*2000/);

  write('idle/example file.ts', 'x\r\n'.repeat(1000));
  write('idle/tests/sample.test.ts', '// test\n'.repeat(1999) + 'throw Error("broken test")');
  git('add', '.');
  blocked(/interface mismatch/);
  write('idle/check.js', "console.log('checked')");
  git('add', '.');
  write('idle/tests/sample.test.ts', "console.log('passed')");
  blocked(/broken test/);
  git('add', '.');
  write('idle/check.js', "throw Error('unstaged change')");
  assert.match(git('hook', 'run', 'pre-commit'), /passed/);
  git('rm', '--cached', 'idle/tests/sample.test.ts');
  blocked(/No test suite/);
});
