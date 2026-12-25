import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lintIndex } from '../tools/lint-lines.ts';

test('GIVEN a partial commit WHEN Git checks the staged snapshot THEN all quality gates must pass', t => {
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
  for (const dir of ['.githooks', 'idle/tests', 'idle/tools/checks']) {
    mkdirSync(join(cwd, dir), { recursive: true });
  }
  for (const file of ['.githooks/pre-commit', 'idle/tools/lint-lines.ts', 'idle/tools/checks/changes.ts']) {
    copyFileSync(new URL('../../' + file, import.meta.url), join(cwd, file));
  }
  // Tiny stand-ins keep the fixture from recursively invoking this suite.
  write('idle/package.json', JSON.stringify({ type: 'module', scripts: {
    architecture: 'node --version', typecheck: 'node check.js',
    'test:coverage': 'node --experimental-test-coverage --test-reporter=spec --test-reporter-destination=stdout ' +
      '--test-reporter=lcov --test-reporter-destination=coverage.lcov --test tests/*.test.ts'
  } }));
  write('idle/check.js', "import {existsSync} from 'node:fs'; if (existsSync('bad')) throw Error('interface mismatch')");
  write('idle/.gitignore', 'node_modules');
  write('idle/tsconfig.debt.json', '{"a.ts":{"TS2532":2}}');
  git('add', '.');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Fixture');
  git('config', 'core.hooksPath', '.githooks');
  symlinkSync(new URL('../node_modules', import.meta.url), join(cwd, 'idle/node_modules'), 'dir');
  const spec = 'idle/tests/sample.test.ts';
  const unit = 'idle/example file.ts';
  write('idle/tsconfig.debt.json', '{"a.ts":{"TS2532":3},"b.ts":{"TS2532":1}}');
  git('add', '.');
  assert.throws(() => lintIndex(cwd, env), /Do not increase/);
  write('idle/tsconfig.debt.json', '{"a.ts":{"TS2532":1}}');
  write(unit, 'x\r\n'.repeat(1001));
  write(spec, '// test\n'.repeat(2000) + 'throw Error("broken test")');
  git('add', '.');
  write(unit, 'shorter unstaged version');
  assert.throws(() => lintIndex(cwd, env), /example file.ts has 1001 lines .*1000/);
  blocked(/sample.test.ts has 2001 lines .*2000/);

  write(unit, '// line\r\n'.repeat(999) + 'export const value = 1;');
  write(spec, "import test from 'node:test'; test('no context', () => {})");
  write('idle/empty.ts', '');
  write('idle/image.bin', '\0\0binary');
  git('add', '.');
  blocked(/GIVEN <context>/);
  const example = (body: string) => '// test\n'.repeat(1999) +
    "import test from 'node:test'; test('GIVEN a fixture WHEN executed THEN it passes', async () => { " + body + " })";
  write(spec, example("throw Error('broken test')"));
  write('idle/bad', 'yes');
  git('add', '.');
  assert.deepEqual(lintIndex(cwd, env), { 'example file.ts': [1000] });
  blocked(/interface mismatch/);
  git('rm', '-f', 'idle/bad');
  write(spec, example("console.log('success')"));
  blocked(/broken test/);
  git('add', '.');
  blocked(/Uncovered lines/);
  write(spec, example("await import('../example file.ts')"));
  git('add', '.');
  write('idle/check.js', "throw Error('unstaged change')");
  assert.match(git('hook', 'run', 'pre-commit'), /Covered all 1 changed lines/);
  git('rm', '--cached', spec);
  blocked(/No test suite/);
});
