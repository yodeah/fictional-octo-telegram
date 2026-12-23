import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changelogEntries } from '../src/rules/changelog.ts';

test('every timestamped entry has a title, a summary and how to check it, newest first', () => {
  const markdown = readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8');
  const entries = changelogEntries(markdown);
  // A heading the parser can't read would drop its entry from the start screen without a sound.
  assert.equal(entries.length, markdown.match(/^### /gm)?.length);
  assert.ok(entries.length >= 2);
  const times = entries.map(e => Date.parse(e.time.replace(' ', 'T').replace(' ', '')));
  assert.ok(times.every(Number.isFinite));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
  for (const e of entries) {
    assert.ok(e.paragraphs.length >= 2, e.title);
    assert.ok(e.paragraphs.at(-1)!.startsWith('**Check:** '), e.title);
  }
});

test('the older dated bullet lists are left out', () => {
  assert.deepEqual(changelogEntries('# Log\n\n## 2026-12-22\n\n- Something old.\n'), []);
});
