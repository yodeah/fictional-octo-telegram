import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import test from 'node:test';

const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as
  { scripts: Record<string, string> };

test('GIVEN the test commands WHEN they run THEN they yield the processor and leave cores free', () => {
  for (const name of ['test', 'test:coverage']) {
    const script = scripts[name] ?? '';
    assert.match(script, /^nice -n 10 node /, name);
    const cap = /--test-concurrency=(\$\(\(.+?\)\))(?= )/.exec(script)?.[1];
    assert.ok(cap, name);
    const files = Number(execFileSync('sh', ['-c', `echo ${cap}`], { encoding: 'utf8' }));
    assert.ok(files >= 1 && files < availableParallelism(), `${name} runs ${files} files at once`);
  }
});
