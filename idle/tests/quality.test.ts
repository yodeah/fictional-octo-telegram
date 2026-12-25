import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkArchitecture, checkSource } from '../tools/checks/architecture.ts';
import { changedLines, checkCoverage, checkTests } from '../tools/checks/changes.ts';
import { checkMigration, strictPass } from '../tools/checks/migration.ts';
import { skillLevel, nextSkillXp } from '../src/rules/skillRanks.ts';
import { MAX_TIER } from '../src/rules/gear.ts';

test('GIVEN a trade rank WHEN XP reaches its threshold THEN the next rank opens up to the cap', () => {
  assert.equal(skillLevel(), 1);
  assert.equal(skillLevel(nextSkillXp(1) - 1), 1);
  assert.equal(skillLevel(nextSkillXp(1)), 2);
  assert.equal(skillLevel(nextSkillXp(MAX_TIER)), MAX_TIER);
});

test('GIVEN the application graph WHEN checked before building THEN every runtime path is acyclic', () => {
  checkSource();
  const files = new Map([
    ['rules/a.ts', "import { b } from './b.ts'; export const a = b;"],
    ['rules/b.ts', "export type { A } from './a.ts'; export const b = 1;"]
  ]);
  assert.deepEqual(checkArchitecture(files), []);
  files.set('rules/b.ts', "export * from './a.ts'");
  assert.match(checkArchitecture(files).join(), /Runtime cycle: rules\/a.ts → rules\/b.ts → rules\/a.ts/);
  files.set('rules/b.ts', "void import('./a.ts')");
  assert.match(checkArchitecture(files).join(), /Runtime cycle/);
});

test('GIVEN an invalid dependency WHEN the build checks source THEN it reports the offending module', t => {
  const root = mkdtempSync(join(tmpdir(), 'architecture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'a.ts'), "import '/outside.ts'");
  assert.throws(() => checkSource(root), /Forbidden import: a.ts/);
  const files = new Map([
    ['rules/a.ts', "import 'react'; import type { View } from '../ui/View.tsx'; import '../../public/engine/sim.js'"],
    ['ui/View.tsx', "import '../rules/pit/internal.ts'; require('x'); import(path)"],
    ['rules/pit/internal.ts', '']
  ]);
  const errors = checkArchitecture(files);
  assert.equal(errors.filter(e => e.includes('Forbidden import')).length, 3);
  assert.match(errors.join(), /Private module/);
  assert.match(errors.join(), /Use ESM/);
  assert.match(errors.join(), /literal path/);
  files.set('ui/View.tsx', "import '../rules/pit/index.ts'");
  files.set('rules/a.ts', '');
  files.set('rules/pit/index.ts', "export * from './internal.ts'");
  assert.deepEqual(checkArchitecture(files), []);
  files.set('rules/a.ts', 'const =');
  assert.throws(() => checkArchitecture(files), /Cannot parse/);
});

test('GIVEN a mixed file WHEN one scenario changes THEN only its title needs all three BDD clauses', () => {
  const code = [
    "import { it as scenario } from 'node:test';",
    "import assert from 'node:assert';",
    "test('legacy', () => {});",
    "scenario('old title', () => {",
    '  assert.ok(true);',
    '});',
    "test.skip('GIVEN empty THEN wrong WHEN late', () => {});",
    "t.test(`GIVEN a ${kind} WHEN used THEN it works`, () => {});",
    'it(title, () => {});'
  ].join('\n');
  const lint = (...lines: number[]) => checkTests('x.test.ts', code, lines);
  assert.deepEqual(lint(8), []);
  assert.deepEqual(checkTests('x.ts', "import * as cases from 'node:test'; cases.it('GIVEN a WHEN b THEN c', () => /x/.test('y'))", [1]), []);
  assert.equal(lint(5, 7, 9).length, 3);
  assert.equal(lint(4.5).length, 1);
  assert.throws(() => checkTests('x.test.ts', 'test(', [1]), /Cannot parse/);
  assert.deepEqual(changedLines('@@ -2 +2 @@\n@@ -4,2 +3,0 @@\n@@ -5 +5,2 @@'), [2, 3.5, 5, 6]);
});

test('GIVEN a staged patch WHEN coverage omits a line or an entire module THEN the commit fails', () => {
  const patch = { 'src/logic.ts': [1, 3] };
  const report = 'SF:src/logic.ts\nDA:1,2\nDA:3,0\nend_of_record\n';
  assert.throws(() => checkCoverage(patch, ''), /logic.ts: 1, 3/);
  assert.throws(() => checkCoverage(patch, report), /logic.ts: 3/);
  const partial = report + 'FN:1,foo\nFN:3,foo\nFNDA:0,foo\nFNDA:2,foo\nDA:3,1\nBRDA:3,0,1,0';
  assert.throws(() => checkCoverage(patch, partial), /logic.ts: 1, 3/);
  assert.equal(checkCoverage(patch, report + 'SF:./src/logic.ts\nDA:3,1'), 2);
});

test('GIVEN legacy compiler errors WHEN their count changes THEN new debt fails and fixes lower the allowance', () => {
  const budget = { 'a.ts': { TS2532: 1 } };
  const known = 'a.ts(2,1): error TS2532: missing';
  checkMigration(known, budget);
  assert.throws(() => checkMigration(known + '\n' + known, budget), /TS2532/);
  assert.throws(() => checkMigration('error TS9999: config', budget), /TS9999/);
  assert.throws(() => checkMigration('', budget), /Reduce a.ts/);
  assert.throws(() => strictPass('missing-compiler.js'), /missing-compiler/);
  strictPass();
});
