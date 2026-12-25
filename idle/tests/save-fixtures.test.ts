import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importCode } from '../src/rules/saveCode.ts';
import { readBackup, readShade, saveState } from '../src/rules/saveSafe.ts';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/saves/v1-${name}.json`, import.meta.url), 'utf8');

// Original fields from 19027f5. The legacy case adds an open wager and old training.
// The current shade has a frozen champion, a live hunt and an unfinished room.
for (const name of ['original', 'legacy', 'current']) {
  test(`GIVEN the ${name} v1 fixture WHEN restored from each source THEN two reloads preserve the expected state`, () => {
    const raw = fixture(name);
    const expected: unknown = JSON.parse(name === 'current' ? raw : fixture(name + '.restored'));
    const backup = `{"at":1767225660000,"save":${raw}}`;
    const code = 'AO1.' + Buffer.from(raw).toString('base64url');
    const state = saveState(raw, backup);
    assert.ok(state.state === 'ok');
    for (const restored of [state.shade, readBackup(backup)?.shade, importCode(code)]) {
      assert.deepEqual(restored, expected);
      const again = readShade(JSON.stringify(restored));
      assert.deepEqual(again, expected);
      assert.deepEqual(readShade(JSON.stringify(again)), expected);
    }
  });
}
